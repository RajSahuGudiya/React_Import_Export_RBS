import { screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { DEMO_QUERY } from '../helpers/demoMode';
import {
  chooseFile,
  clickButton,
  clickRow,
  dialog,
  openApp,
  ready,
  toastShown,
  treeRow,
} from '../helpers/app';
import { setMobile } from '../helpers/screen';
import { readArchive } from '@/mocks/demoArchive';
import { demoDatabase } from '@/mocks/demoDatabase';

const open = () => openApp(`/import-export?${DEMO_QUERY}`);
const names = (application: string) =>
  demoDatabase.findApplication(application)?.childsVector?.map((node) => node.nodeName);

/** Exports the selected item and returns the file the browser would save. */
async function exportedFile(user: Awaited<ReturnType<typeof open>>['user'], button: string) {
  const created = vi.spyOn(URL, 'createObjectURL');
  let name = '';
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    name = this.download;
  });
  await clickButton(user, button);
  await waitFor(() => expect(click).toHaveBeenCalled());
  const blob = created.mock.calls[0][0] as Blob;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { name, bytes, manifest: readArchive(bytes), file: new File([bytes], name) };
}

describe('Import/Export in demo mode', () => {
  test('start page leads to the screens', async () => {
    const { user } = await openApp('/');
    await user.click(await screen.findByRole('link', { name: /^Import\/Export/ }));
    expect(await treeRow('Help Desk')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Import/Export');
    expect(screen.getByText('Applications: 40 / 40')).toBeInTheDocument();
  });

  test('open an application, select an item and see the actions the server allows', async () => {
    const { user } = await open();
    expect(await screen.findByText('No item selected')).toBeInTheDocument();
    await clickRow(user, 'Help Desk');
    expect(await screen.findByRole('button', { name: 'Export Application' })).toBeEnabled();
    await clickRow(user, 'Incident');
    expect(await screen.findByRole('button', { name: 'Make a Copy Workflow Type' })).toBeInTheDocument();
    expect(await treeRow('In Progress')).toHaveAttribute('aria-level', '3');
    // A second click closes the row
    await clickRow(user, 'Incident');
    expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
  });

  test('search filters on Enter, with wildcards, and Clear restores the list', async () => {
    const { user } = await open();
    await treeRow('Help Desk');
    const search = screen.getByRole('textbox', { name: 'Search applications' });
    await user.type(search, 're%requests{Enter}');
    expect(screen.queryByText('Help Desk')).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'desk{Enter}');
    expect(screen.getByText('Applications: 1 / 40')).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'zzz{Enter}');
    expect(screen.getByText('No applications found')).toBeInTheDocument();
  });

  test('export creates a real .zip that can be imported into another application', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incidents by Priority');
    const exported = await exportedFile(user, 'Export QueryTemplate');
    expect(exported.name).toBe('Incidents by Priority.zip');
    expect([...exported.bytes.slice(0, 2)]).toEqual([0x50, 0x4b]);
    expect(exported.manifest).toMatchObject({ importType: 'QUERY_TEMPLATE', name: 'Incidents by Priority' });
    expect(
      await screen.findByText(/exported successfully\. The download will start shortly/),
    ).toBeInTheDocument();

    await clickRow(user, 'Finance Ledger');
    await clickButton(user, 'Import QueryTemplate');
    const importDialog = await dialog(/Import QueryTemplate/);
    expect(importDialog.getByText('Finance Ledger')).toBeInTheDocument();
    expect(importDialog.getByRole('button', { name: 'Upload' })).toBeDisabled();
    await chooseFile(user, exported.file);
    await user.click(importDialog.getByRole('button', { name: 'Upload' }));
    await user.click(await importDialog.findByRole('button', { name: 'Import' }));
    await toastShown('Query Template "Incidents by Priority" imported successfully');
    expect(names('Finance Ledger')).toContain('Incidents by Priority');
    // The tree reloads with the application still open
    expect(await treeRow('Incidents by Priority')).toBeInTheDocument();
  });

  test('importing an item that exists asks before overriding', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incidents by Priority');
    const { file } = await exportedFile(user, 'Export QueryTemplate');
    await clickRow(user, 'Help Desk');
    await clickButton(user, 'Import QueryTemplate');
    const importDialog = await dialog(/Import QueryTemplate/);
    await chooseFile(user, file);
    await user.click(importDialog.getByRole('button', { name: 'Upload' }));
    await user.click(await importDialog.findByRole('button', { name: 'Import' }));
    const question = await dialog('Item Already Exists');
    await user.click(question.getByRole('button', { name: 'Override' }));
    await toastShown(/imported successfully/);
  });

  test('a file that is not a .zip is reported and nothing is imported', async () => {
    const { user } = await open();
    await user.click(await screen.findByTitle('Click to Import Application'));
    const importDialog = await dialog(/Import Application/);
    await chooseFile(user, new File(['plain text'], 'broken.zip'));
    await user.click(importDialog.getByRole('button', { name: 'Upload' }));
    expect(await importDialog.findByText(/not a valid \.zip archive/)).toBeInTheDocument();
    expect(importDialog.getByText('Failed')).toBeInTheDocument();
    expect(importDialog.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
    expect(demoDatabase.applications).toHaveLength(40);
  });

  test('delete asks first, removes the item and survives a page refresh', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incident to Problem');
    await clickButton(user, 'Delete');
    let question = await dialog('Confirm Delete');
    await user.click(question.getByRole('button', { name: 'Cancel' }));
    expect(names('Help Desk')).toContain('Incident to Problem');

    await clickButton(user, 'Delete');
    question = await dialog('Confirm Delete');
    await user.click(question.getByRole('button', { name: 'Delete' }));
    await toastShown('Deleted successfully');
    // What the next page load reads
    const stored = JSON.parse(localStorage.getItem('tri2-demo-database') ?? '{}');
    const helpDesk = stored.applications.find(
      (entry: { nodeName: string }) => entry.nodeName === 'Help Desk',
    );
    expect(helpDesk.childsVector.map((node: { nodeName: string }) => node.nodeName)).not.toContain(
      'Incident to Problem',
    );
  });

  test('copy a node type into another workflow state; the wrong clipboard is refused', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incident');
    await clickRow(user, 'Resolved');
    await clickButton(user, 'Paste NodeTypes');
    await toastShown('Nothing to paste — please copy an item first.');
    await clickButton(user, 'Copy Workflow State');
    await toastShown('"Resolved" copied');
    await clickButton(user, 'Paste NodeTypes');
    await toastShown(/can't paste a workflow state/);

    await clickRow(user, 'Resolution');
    await clickButton(user, 'Copy NodeType');
    await toastShown('"Resolution" copied');
    await clickRow(user, 'New');
    await clickButton(user, 'Paste NodeTypes');
    await toastShown('Pasted into "New" successfully');
  });

  test('make a copy of a workflow type in another application', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incident');
    await clickButton(user, 'Make a Copy Workflow Type');
    const form = await dialog('Make a Copy Workflow Type');
    expect(form.getByRole('textbox', { name: 'New Workflow Type Name' })).toHaveValue('Incident');
    await user.click(form.getByRole('combobox', { name: 'Copy To Application' }));
    await user.click(await screen.findByRole('option', { name: 'Asset Management' }));
    await user.click(form.getByRole('button', { name: 'Make a Copy' }));
    await toastShown('Workflow Type "Incident" created in "Asset Management"');
    expect(names('Asset Management')).toContain('Incident');
  });

  test('move an eWorksheet to another folder', async () => {
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    await clickRow(user, 'Incident Reports');
    await clickRow(user, 'SLA Breaches');
    await clickButton(user, 'Move To');
    const form = await dialog('Move eWorksheet');
    expect(form.getByRole('button', { name: 'OK' })).toBeDisabled();
    await user.click(form.getByRole('combobox', { name: 'Move To' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Service Reports',
      'Archive',
    ]);
    await user.click(screen.getByRole('option', { name: 'Archive' }));
    await user.click(form.getByRole('button', { name: 'OK' }));
    await toastShown('"SLA Breaches" moved to "Archive"');
  });

  test('phones: actions open in a bottom sheet', async () => {
    setMobile(true);
    const { user } = await open();
    await clickRow(user, 'Help Desk');
    const sheet = await screen.findByRole('dialog', { name: 'Actions' });
    expect(within(sheet).getByText('Help Desk')).toBeInTheDocument();
    expect(await within(sheet).findByRole('button', { name: 'Export Application' })).toBeInTheDocument();
    expect(screen.queryByText('No item selected')).not.toBeInTheDocument();
  });

  test('keyboard: arrows move and open rows', async () => {
    const { user } = await open();
    await treeRow('Help Desk');
    await ready();
    (await treeRow('Help Desk')).focus();
    await user.keyboard('{Enter}');
    await treeRow('Incident');
    await user.keyboard('{ArrowDown}');
    await waitFor(async () => expect(await treeRow('Incident')).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    expect(await treeRow('In Progress')).toBeInTheDocument();
  });
});

describe('Export in demo mode', () => {
  test('exports the selected item without asking for its actions', async () => {
    const { user } = await openApp(`/export?${DEMO_QUERY}`);
    await clickRow(user, 'Finance Ledger');
    const { manifest } = await exportedFile(user, 'Export Application');
    expect(manifest).toMatchObject({ importType: 'APPLICATION', name: 'Finance Ledger' });
    await clickRow(user, '1st Level');
    expect(await screen.findByRole('button', { name: 'Export Folder' })).toBeInTheDocument();
    if (screen.queryByText(/exported successfully/)) {
      await waitForElementToBeRemoved(() => screen.queryByText(/exported successfully/));
    }
  });
});
