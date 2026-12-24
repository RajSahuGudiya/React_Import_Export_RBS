import { describe, expect, test } from 'vitest';
import { buildExportRequest, canExport } from '@/services/exportService';
import {
  buildCopyPayload,
  buildDeletePayload,
  buildImportPayload,
  buildMakeCopyPayload,
  buildPastePayload,
} from '@/services/importService';
import { toChildNodes, workflowStatesOf, worksheetFolders } from '@/utils/applicationTree';
import { isSuccessMessage } from '@/pages/importExport/useMakeCopyFlow';
import type { AppTreeNode } from '@/types/tree';

/** jsonRequest payloads: the contract with StateGpsServlet. */
const children = toChildNodes(
  [
    {
      nodeName: 'Orders',
      type: 'WORKFLOWTYPE',
      childsVector: [
        {
          nodeName: 'Draft',
          type: 'WORKFLOWSTATE',
          childsVector: [{ nodeName: 'Order Form', type: 'NODETYPESTATE', object: [1, 0, 0, 0, 'Order'] }],
        },
        { nodeName: 'Done', type: 'WORKFLOWSTATE' },
      ],
    },
    {
      nodeName: 'Reports',
      type: 'VIEWERINSTANCESET',
      object: { SET_ID: 4850.0, SET_NAME: 'Reports' },
      childsVector: [{ nodeName: 'Daily', type: 'VIEWERINSTANCE' }],
    },
    { nodeName: 'Path', type: 'COMPRESSEDPATH' },
    { nodeName: 'Run', type: 'OPERATION' },
  ],
  '1',
  { applicationName: 'Shop' },
);
const [orders, reports, path] = children;
const [draft, done] = orders.children;
const [order] = draft.children;
const [daily] = reports.children;
const shop: AppTreeNode = { id: '1', label: 'Shop', type: 'APPLICATION', applicationName: 'Shop', children };

test('children inherit the names of their parents; operations are left out', () => {
  expect(children).toHaveLength(3);
  expect(order).toMatchObject({
    applicationName: 'Shop',
    workflowTypeName: 'Orders',
    workflowStateName: 'Draft',
    nodeTypeName: 'Order',
  });
  expect(daily).toMatchObject({ viewerInstanceSetName: 'Reports', path: 'Reports/Daily' });
  expect(workflowStatesOf(orders)).toEqual([draft, done]);
  expect(worksheetFolders(shop)).toEqual([{ setId: 4850, setName: 'Reports' }]);
});

test('export requests', () => {
  expect(buildExportRequest(shop)).toEqual({ exportType: 'Application', applicationName: 'Shop' });
  expect(buildExportRequest(order)).toEqual({
    exportType: 'Node Type',
    applicationName: 'Shop',
    workflowTypeName: 'Orders',
    workflowStateName: 'Draft',
    nodeTypeName: 'Order',
  });
  expect(buildExportRequest(daily)).toEqual({
    exportType: 'EWorksheet',
    applicationName: 'Shop',
    path: 'Reports/Daily',
  });
  expect(buildExportRequest(path)).toEqual({
    exportType: 'CompressedPaths',
    applicationName: 'Shop',
    compressedPathName: 'Path',
  });
  expect([canExport('ATTRIBUTESEARCH'), canExport('CATEGORY'), canExport(undefined)]).toEqual([
    true,
    false,
    false,
  ]);
});

test('import requests follow the action, not the selected node', () => {
  expect(buildImportPayload('f1', shop, 'Import Application')).toEqual({
    fileId: 'f1',
    importType: 'APPLICATION',
  });
  expect(buildImportPayload('f1', shop, 'Import Folder')).toEqual({
    fileId: 'f1',
    importType: 'FOLDER',
    applicationName: 'Shop',
  });
  expect(buildImportPayload('f1', orders, 'Import WorkflowState')).toEqual({
    fileId: 'f1',
    importType: 'WORKFLOW_STATE',
    applicationName: 'Shop',
    workflowTypeName: 'Orders',
  });
  expect(buildImportPayload('f1', draft, 'Import NodeTypes')).toEqual({
    fileId: 'f1',
    importType: 'NODE_TYPE',
    applicationName: 'Shop',
    workflowTypeName: 'Orders',
    workflowStateName: 'Draft',
  });
});

describe('other requests', () => {
  test('delete', () => {
    expect(buildDeletePayload(shop, 'joe')).toEqual({
      deleteType: 'APPLICATION',
      applicationName: 'Shop',
      userName: 'joe',
    });
    expect(buildDeletePayload(draft, 'joe')).toEqual({
      deleteType: 'WORKFLOW_STATE',
      applicationName: 'Shop',
      workflowTypeName: 'Orders',
      workflowStateName: 'Draft',
    });
    expect(() => buildDeletePayload(reports, 'joe')).toThrow('No delete handler');
  });

  test('copy and paste', () => {
    expect(buildCopyPayload('COPY_NODE_TYPE', order)).toEqual({
      copyType: 'COPY_NODE_TYPE',
      applicationName: 'Shop',
      nodeTypeName: 'Order',
      workflowTypeName: 'Orders',
      workflowStateName: 'Draft',
    });
    expect(buildPastePayload('PASTE_WORKFLOW_STATE', orders, ['x'])).toEqual({
      pasteType: 'PASTE_WORKFLOW_STATE',
      applicationName: 'Shop',
      workflowTypeName: 'Orders',
      copiedData: ['x'],
    });
    expect(() => buildPastePayload('PASTE_NODE_TYPES_TO_ALL_STATES', orders, ['x'])).toThrow(
      'workflowStateName',
    );
  });

  test('make a copy', () => {
    const request = { copyName: ' Orders 2 ', username: 'joe', targetApplicationName: 'Other' };
    expect(buildMakeCopyPayload({ node: orders, ...request })).toEqual({
      makeType: 'Make a Copy Workflow Type',
      copyToApplication: 'Other',
      applicationName: 'Shop',
      workflowTypeName: 'Orders',
      makeaCopyName: 'Orders 2',
    });
    expect(buildMakeCopyPayload({ node: shop, ...request })).toEqual({
      makeType: 'Make a copy',
      applicationName: 'Shop',
      makeaCopyName: 'Orders 2',
      userName: 'joe',
    });
  });
});

test('success messages sent with a failure status', () => {
  expect(isSuccessMessage('Make a Copy failed: Copied successfully')).toBe(true);
  expect(isSuccessMessage('Make a Copy failed: Copy was not successful')).toBe(false);
  expect(isSuccessMessage('Unsuccessful')).toBe(false);
});
