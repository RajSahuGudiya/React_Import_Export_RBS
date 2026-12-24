import { getDataProvider } from '@/api/dataProvider';
import { normalizeNodeType } from '@/constants/nodeTypes';
import { importExportLog } from '@/logging';
import type { ServletFields } from '@/types/servlet';
import type { AppTreeNode } from '@/types/tree';
import { requireFields } from '@/utils/requireFields';
import { asResult } from './servletResult';

type ExportRequest = { exportType: string } & Record<string, string>;

const EXPORT_TYPE_NAMES: Record<string, string> = {
  APPLICATION: 'Application',
  WORKFLOWTYPE: 'Workflow Type',
  WORKFLOWSTATE: 'Workflow State',
  NODETYPESTATE: 'Node Type',
  NODETYPE: 'Node Type',
  NODETYPEAPPLICATION: 'Node Type',
  FOLDER: 'Folder',
  NODEGROUP: 'Folder',
  EWORKSHEET: 'EWorksheet',
  QUERYTEMPLATE: 'Query Template',
  CUSTOMSET: 'Custom Set',
  RELATION: 'Relation',
  COMPRESSED_PATH: 'CompressedPaths',
  MODEL_SEARCH_ATTRIBUTE: 'ModelSearchAttribute',
  VIEWERINSTANCESET: 'Folder',
  VIEWERINSTANCE: 'EWorksheet',
};

/** Checks the fields of a request and adds the exportType of the node's type. */
function request(node: AppTreeNode, fields: Record<string, unknown>): ExportRequest {
  requireFields(fields, { prefix: '[ExportService]', action: 'export', nodeType: node.type });
  return { exportType: EXPORT_TYPE_NAMES[node.type], ...(fields as Record<string, string>) };
}

const rawField = (node: AppTreeNode, key: string): string | undefined => {
  const object = node.rawData?.object;
  const value = object && !Array.isArray(object) ? (object as ServletFields)[key] : undefined;
  return typeof value === 'string' ? value : undefined;
};

const folder = (node: AppTreeNode) =>
  request(node, { applicationName: node.applicationName, folderName: node.folderName || node.label });

/** Works with and without workflow context (workflow-enabled and -disabled applications). */
const nodeType = (node: AppTreeNode) => ({
  ...request(node, { applicationName: node.applicationName, nodeTypeName: node.nodeTypeName || node.label }),
  ...(node.workflowTypeName && { workflowTypeName: node.workflowTypeName }),
  ...(node.workflowStateName && { workflowStateName: node.workflowStateName }),
});

/** jsonRequest of ws=export per node type. */
const REQUEST_BUILDERS: Record<string, (node: AppTreeNode) => ExportRequest> = {
  APPLICATION: (node) => request(node, { applicationName: node.applicationName || node.label }),
  WORKFLOWTYPE: (node) =>
    request(node, {
      applicationName: node.applicationName,
      workflowTypeName: node.workflowTypeName || node.label,
    }),
  WORKFLOWSTATE: (node) =>
    request(node, {
      applicationName: node.applicationName,
      workflowTypeName: node.workflowTypeName,
      workflowStateName: node.workflowStateName || node.label,
    }),
  NODETYPESTATE: (node) =>
    request(node, {
      applicationName: node.applicationName,
      workflowTypeName: node.workflowTypeName,
      workflowStateName: node.workflowStateName,
      nodeTypeName: node.nodeTypeName || node.label,
    }),
  NODETYPE: nodeType,
  NODETYPEAPPLICATION: nodeType,
  FOLDER: folder,
  NODEGROUP: folder,
  EWORKSHEET: (node) => request(node, { applicationName: node.applicationName, path: node.path }),
  QUERYTEMPLATE: (node) =>
    request(node, {
      applicationName: node.applicationName,
      queryTemplateName: node.queryTemplateName || node.label,
    }),
  CUSTOMSET: (node) =>
    request(node, {
      applicationName: node.applicationName,
      customSetName: node.customSetName || rawField(node, 'CUSTOM_SET_NAME') || node.label,
    }),
  RELATION: (node) =>
    request(node, { applicationName: node.applicationName, relationName: node.relationName || node.label }),
  COMPRESSED_PATH: (node) =>
    request(node, {
      applicationName: node.applicationName,
      compressedPathName: node.compressedPathName || node.label,
    }),
  MODEL_SEARCH_ATTRIBUTE: (node) =>
    request(node, {
      applicationName: node.applicationName,
      attributeSearchName: node.attributeSearchName || node.label,
    }),
  VIEWERINSTANCESET: (node) =>
    request(node, {
      applicationName: node.applicationName,
      folderName: node.viewerInstanceSetName || rawField(node, 'SET_NAME') || node.label,
    }),
  // The server identifies a worksheet by "Folder/Worksheet"
  VIEWERINSTANCE: (node) => {
    const name = node.viewerInstanceName || node.label;
    return request(node, {
      applicationName: node.applicationName,
      path: node.viewerInstanceSetName ? `${node.viewerInstanceSetName}/${name}` : name,
    });
  },
};

export const getExportTypeName = (type: string): string => EXPORT_TYPE_NAMES[type] ?? type;

/** Whether a node type can be exported, so a screen offers Export only where it works. */
export const canExport = (type: string | undefined): boolean =>
  Boolean(type) && normalizeNodeType(type ?? '') in REQUEST_BUILDERS;

export function buildExportRequest(node: AppTreeNode): ExportRequest {
  const type = normalizeNodeType(node.type);
  const build = REQUEST_BUILDERS[type];
  if (!build) throw new Error(`Export is not supported for node type: "${node.type}"`);
  return build({ ...node, type });
}

/** ws=export, then downloads the file the server prepared. */
export async function exportNode(node: AppTreeNode | null): Promise<void> {
  if (!node?.type) throw new Error('Invalid node: missing type.');
  const jsonRequest = buildExportRequest(node);
  const context = { node: node.label, nodeType: node.type };
  importExportLog.action('EXPORT REQUESTED', { ...context, payload: jsonRequest });

  const provider = getDataProvider();
  const result = asResult(await provider.send('export', jsonRequest));
  if (result.status !== 'SUCCESS') {
    const reason =
      result.message || (typeof result.error === 'string' && result.error) || 'Unknown error from server';
    throw new Error(`Export failed: ${reason}`);
  }
  if (!result.exportUrl) throw new Error('No export URL received from server.');

  importExportLog.action('EXPORT SUCCESS', { ...context, exportUrl: result.exportUrl });
  await provider.download(result.exportUrl);
}
