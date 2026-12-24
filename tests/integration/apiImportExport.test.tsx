import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import {
  chooseFile,
  clickButton,
  clickRow,
  dialog,
  linkTo,
  openApp,
  toastShown,
  treeRow,
} from '../helpers/app';
import { answer, calls, callsTo, configure } from '../helpers/server';

const open = () => openApp(linkTo('/import-export'));

describe('Import/Export against the servlet', () => {
  test('list, children and actions are requested with the original contract', async () => {
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickRow(user, 'Orders');
    await screen.findByRole('button', { name: 'Export WorkflowType' });
    expect(screen.queryByRole('button', { name: 'App log level' })).not.toBeInTheDocument();
    expect(calls.map(({ ws, method, json }) => [ws, method, json]).slice(1)).toEqual([
      ['getAllApplicationsName', 'POST', {}],
      ['getItemDetails', 'POST', { nodeName: 'Shop', nodeType: 'APPLICATION' }],
      ['explodeApplication', 'POST', { applicationName: 'Shop' }],
      ['getItemDetails', 'POST', { nodeName: 'Orders', nodeType: 'WORKFLOWTYPE' }],
    ]);
    expect(calls[1].contentType).toContain('application/x-www-form-urlencoded');
  });

  test('a failing server is an error, never demo data; Refresh tries again', async () => {
    answer({ getAllApplicationsName: () => HttpResponse.json({}, { status: 503 }) });
    const { user } = await open();
    expect(
      await screen.findByText('Unable to load applications. Click Refresh to try again.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Help Desk')).not.toBeInTheDocument();
    answer({ getAllApplicationsName: [{ nodeName: 'Back again', type: 'APPLICATION' }] });
    await clickButton(user, 'Refresh');
    expect(await treeRow('Back again')).toBeInTheDocument();
  });

  test('an application that fails to open can be clicked again', async () => {
    answer({ explodeApplication: { error: 'busy' } });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await toastShown(/Unable to load "Shop"\. Click it again to retry/);
    answer({ explodeApplication: [{ nodeName: 'Orders', type: 'WORKFLOWTYPE' }] });
    await clickRow(user, 'Shop');
    expect(await treeRow('Orders')).toBeInTheDocument();
  });

  test.each([
    ['POST', 'httpRequestType=POST'],
    ['GET', ''],
  ])('export with %s, then the download starts once the file is ready', async (method, config) => {
    configure(config);
    answer({ export: { status: 'SUCCESS', exportUrl: '/exports/orders.zip' } });
    const opened: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      opened.push(this.href);
    });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickRow(user, 'Orders');
    await clickButton(user, 'Export WorkflowType');
    expect(await screen.findByText(/"Orders" exported successfully/)).toBeInTheDocument();
    expect(opened).toEqual([`${window.location.origin}/exports/orders.zip`]);
    expect(callsTo('export')).toMatchObject([
      { method, json: { exportType: 'Workflow Type', applicationName: 'Shop', workflowTypeName: 'Orders' } },
    ]);
  });

  test('a failed export shows the reason of the server', async () => {
    answer({ export: { status: 'FAILURE', message: 'Disk full' } });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickButton(user, 'Export WorkflowType');
    await toastShown('Export failed: Disk full');
  });

  test('upload is multipart; import repeats with overrideData after the question', async () => {
    answer({
      upload: { status: 'SUCCESS', fileId: 'F1', uploadedfilename: 'folder.zip' },
      import: (json) =>
        json.override
          ? { status: 'SUCCESS', message: 'Replaced' }
          : { status: 'ALREADY_EXISTS', message: 'Folder exists', overrideData: { keys: [1] } },
    });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickButton(user, 'Import Folder');
    const form = await dialog(/Import Folder/);
    await chooseFile(user, new File(['x'], 'folder.zip'));
    await user.click(form.getByRole('button', { name: 'Upload' }));
    await user.click(await form.findByRole('button', { name: 'Import' }));
    const question = await dialog('Item Already Exists');
    expect(question.getByText('Folder exists')).toBeInTheDocument();
    await user.click(question.getByRole('button', { name: 'Override' }));
    await toastShown('Replaced');

    const [upload] = callsTo('upload');
    expect(upload.contentType).toContain('multipart/form-data');
    expect(upload.json).toEqual({ userName: 'test.user', importType: 'viewerinstanceset' });
    const request = { fileId: 'F1', importType: 'FOLDER', applicationName: 'Shop' };
    expect(callsTo('import').map((call) => call.json)).toEqual([
      request,
      { ...request, override: true, overrideData: { keys: [1] } },
    ]);
  });

  test.each([
    ['ALREADY_EXISTS status', { status: 'ALREADY_EXISTS', message: 'x' }],
    ['failure message', { status: 'FAILURE', message: 'Orders already exists' }],
  ])('replacing a workflow copy keeps the chosen target application (%s)', async (_name, taken) => {
    answer({ makeacopy: (json) => (json.override ? { status: 'SUCCESS', message: 'Replaced' } : taken) });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickRow(user, 'Orders');
    await clickButton(user, 'Make a Copy Workflow Type');
    const form = await dialog('Make a Copy Workflow Type');
    await user.click(form.getByRole('combobox', { name: 'Copy To Application' }));
    await user.click(await screen.findByRole('option', { name: 'Other' }));
    await user.click(form.getByRole('button', { name: 'Make a Copy' }));
    await user.click(await screen.findByRole('button', { name: 'Yes' }));
    await toastShown('Replaced');
    expect(callsTo('makeacopy').map(({ json }) => [json.copyToApplication, json.override])).toEqual([
      ['Other', undefined],
      ['Other', true],
    ]);
  });

  test('paste to all states: replace one, skip one, continue with the rest', async () => {
    answer({
      copy: { status: 'SUCCESS', data: ['copied'] },
      paste: (json) =>
        json.workflowStateName === 'Done' || json.override
          ? { status: 'SUCCESS' }
          : {
              status: 'ALREADY_EXISTS',
              message: `${String(json.workflowStateName)} has it`,
              overrideData: ['server'],
            },
    });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickRow(user, 'Orders');
    await clickRow(user, 'Draft');
    await clickButton(user, 'Copy all NodeTypes');
    await toastShown('"Draft" copied successfully.');
    await clickRow(user, 'Orders');
    await clickButton(user, 'Paste NodeType To AllWorkflow States');
    await screen.findByText('Draft has it');
    await clickButton(user, 'Replace');
    await screen.findByText('Review has it');
    await clickButton(user, 'Cancel');
    await toastShown('Pasted to all workflow states successfully.');
    expect(
      callsTo('paste').map(({ json }) => [json.workflowStateName, json.override, json.copiedData]),
    ).toEqual([
      ['Draft', false, ['copied']],
      ['Draft', true, ['server']],
      ['Review', false, ['copied']],
      ['Done', false, ['copied']],
    ]);
  });

  test('after a change the list reloads and open applications open again', async () => {
    answer({ delete: { status: 'SUCCESS', message: 'Deleted' } });
    const { user } = await open();
    await clickRow(user, 'Shop');
    await clickRow(user, 'Orders');
    await clickButton(user, 'Delete');
    await user.click((await dialog('Confirm Delete')).getByRole('button', { name: 'Delete' }));
    await toastShown('Deleted');
    await waitFor(() => expect(callsTo('explodeApplication')).toHaveLength(2));
    expect(callsTo('delete')[0].json).toEqual({
      deleteType: 'WORKFLOW_TYPE',
      applicationName: 'Shop',
      workflowTypeName: 'Orders',
    });
    expect(callsTo('getAllApplicationsName')).toHaveLength(2);
  });
});
