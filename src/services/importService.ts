import { getDataProvider } from '@/api/dataProvider';
import type { ServletOperation } from '@/api/endpoints';
import { UPLOAD_TYPE_MAP, extractNodeTypeKey } from '@/constants/importTypes';
import { importExportLog } from '@/logging';
import type { ServletResult } from '@/types/servlet';
import type { AppTreeNode } from '@/types/tree';
import { requireFields } from '@/utils/requireFields';
import { getWorkflowEnabledFlag } from './applicationService';
import { asResult } from './servletResult';

/** Upload, import, delete, move, copy, paste and make-a-copy: request payloads and answers of the servlet. */

export type CopyType =
  'COPY_NODE_TYPE' | 'COPY_ALL_NODE_TYPES' | 'COPY_WORKFLOW_STATE' | 'COPY_NODE_PROPERTIES';
export type PasteType =
  | 'PASTE_NODE_TYPES'
  | 'PASTE_ALL_NODE_TYPES'
  | 'PASTE_NODE_TYPES_TO_ALL_STATES'
  | 'PASTE_WORKFLOW_STATE'
  | 'PASTE_NODE_PROPERTIES';

type Payload = Record<string, unknown>;

export interface OperationResult {
  status: 'SUCCESS' | 'ALREADY_EXISTS';
  message?: string;
  data?: unknown;
  overrideData?: unknown;
}

const PREFIX = '[ImportService]';
const requireFor = (action: string, nodeType: string, fields: Payload) =>
  requireFields(fields, { prefix: PREFIX, action, nodeType });

/** Adds the workflow names a node carries; workflow-disabled applications have none. */
const workflowContext = ({ workflowTypeName, workflowStateName }: AppTreeNode): Payload => ({
  ...(workflowTypeName && { workflowTypeName }),
  ...(workflowStateName && { workflowStateName }),
});

/** Sends an operation, maps SUCCESS / ALREADY_EXISTS and throws "<label> failed: <reason>" for the rest. */
async function run(
  ws: ServletOperation,
  payload: Payload,
  label: string,
  node: AppTreeNode,
  isDuplicate: (result: ServletResult) => boolean = () => false,
): Promise<OperationResult> {
  const context = { node: node.label, nodeType: node.type };
  importExportLog.action(`${label.toUpperCase()} REQUESTED`, context);
  const result = asResult(await getDataProvider().send(ws, payload));

  if (result.status === 'SUCCESS') {
    importExportLog.action(`${label.toUpperCase()} SUCCESS`, { ...context, message: result.message });
    return { status: 'SUCCESS', message: result.message, data: result.data };
  }
  if (isDuplicate(result)) {
    importExportLog.warning(`${label.toUpperCase()} ALREADY EXISTS`, { ...context, message: result.message });
    return { status: 'ALREADY_EXISTS', message: result.message, overrideData: result.overrideData };
  }
  throw new Error(`${label} failed: ${result.message || `Unknown ${label.toLowerCase()} error`}`);
}

const alreadyExists = (result: ServletResult) => result.status === 'ALREADY_EXISTS';

// ─── Upload + import ─────────────────────────────────────────────────────────

/** Step 1: uploads the .zip. The upload type comes from the action ("Import NodeTypes"), never from the node. */
export async function uploadFile(file: File, username: string, actionKey: string): Promise<ServletResult> {
  const type = extractNodeTypeKey(actionKey);
  if (!type) throw new Error(`${PREFIX} No upload importType mapping for action: "${actionKey}"`);
  const result = asResult(
    await getDataProvider().upload({ userName: username, importType: UPLOAD_TYPE_MAP[type] }, file),
  );
  if (result.status !== 'SUCCESS')
    throw new Error(`Upload failed: ${result.message || 'Unknown upload error'}`);
  importExportLog.action('UPLOAD SUCCESS', { fileName: file.name, fileId: result.fileId });
  return result;
}

export function buildImportPayload(fileId: string, node: AppTreeNode, actionKey: string | null): Payload {
  const type = extractNodeTypeKey(actionKey) || actionKey || node.type;
  const { applicationName } = node;
  const intoApplication = (importType: string, extra: Payload = {}): Payload => {
    requireFor('import', node.type, { applicationName });
    return { fileId, importType, applicationName, ...extra };
  };

  switch (type) {
    case 'APPLICATION':
      return { fileId, importType: 'APPLICATION' };
    case 'WORKFLOWTYPE': {
      const target = applicationName || node.label;
      requireFor('import', node.type, { applicationName: target });
      return { fileId, importType: 'WORKFLOW_TYPE', applicationName: target };
    }
    case 'WORKFLOWSTATE':
      requireFor('import', node.type, { applicationName, workflowTypeName: node.workflowTypeName });
      return {
        fileId,
        importType: 'WORKFLOW_STATE',
        applicationName,
        workflowTypeName: node.workflowTypeName,
      };
    case 'NODETYPE':
    case 'NODETYPEAPPLICATION':
    case 'NODETYPESTATE':
      return intoApplication('NODE_TYPE', workflowContext(node));
    case 'FOLDER':
    case 'NODEGROUP':
    case 'VIEWERINSTANCESET':
      return intoApplication('FOLDER');
    case 'EWORKSHEET':
    case 'VIEWERINSTANCE': {
      const folderName = node.folderName || node.viewerInstanceSetName;
      return intoApplication('EWORKSHEET', folderName ? { folderName } : {});
    }
    case 'QUERYTEMPLATE':
      return intoApplication('QUERY_TEMPLATE');
    case 'CUSTOMMODULE':
    case 'CUSTOMSET':
      return intoApplication('CUSTOM_SET');
    case 'RELATION':
      return intoApplication('RELATION');
    case 'COMPRESSED_PATH':
      return intoApplication('COMPRESSED_PATHS');
    case 'MODEL_SEARCH_ATTRIBUTE':
      return intoApplication('MODEL_SEARCH_ATTRIBUTE');
    default:
      throw new Error(`${PREFIX} No import handler for node type: "${node.type}"`);
  }
}

export interface ImportRequest {
  node: AppTreeNode;
  fileId: string;
  actionKey: string | null;
}

/** Step 2: imports the uploaded file. */
export const importNode = ({ node, fileId, actionKey }: ImportRequest): Promise<OperationResult> =>
  run('import', buildImportPayload(fileId, node, actionKey), 'Import', node, alreadyExists);

/** Repeats an import after the user chose to override, with the overrideData of the ALREADY_EXISTS answer. */
export const overrideImport = ({
  node,
  fileId,
  actionKey,
  overrideData,
}: ImportRequest & { overrideData: unknown }): Promise<OperationResult> =>
  run(
    'import',
    { ...buildImportPayload(fileId, node, actionKey), override: true, overrideData },
    'Override import',
    node,
  );

// ─── Delete ──────────────────────────────────────────────────────────────────

export function buildDeletePayload(node: AppTreeNode, username: string): Payload {
  const { type, label, applicationName, workflowTypeName } = node;
  const fromApplication = (deleteType: string, fields: Payload): Payload => {
    requireFor('delete', type, { applicationName, ...fields });
    return { deleteType, applicationName, ...fields };
  };

  switch (type) {
    case 'APPLICATION':
      return {
        ...fromApplication('APPLICATION', { applicationName: applicationName || label }),
        userName: username,
      };
    case 'WORKFLOWTYPE':
      return fromApplication('WORKFLOW_TYPE', { workflowTypeName: workflowTypeName || label });
    case 'WORKFLOWSTATE':
      return fromApplication('WORKFLOW_STATE', {
        workflowTypeName,
        workflowStateName: node.workflowStateName || label,
      });
    case 'NODETYPE':
    case 'NODETYPEAPPLICATION':
    case 'NODETYPESTATE':
      return {
        ...fromApplication('NODE_TYPE', { nodeTypeName: node.nodeTypeName || label }),
        ...workflowContext(node),
      };
    case 'QUERYTEMPLATE':
      return fromApplication('QUERY_TEMPLATE', { queryTemplateName: node.queryTemplateName || label });
    case 'RELATION':
      return fromApplication('RELATION', { relationName: label });
    case 'COMPRESSED_PATH':
      return fromApplication('COMPRESSED_PATHS', { compressedPathName: label });
    case 'MODEL_SEARCH_ATTRIBUTE':
      return fromApplication('MODEL_SEARCH_ATTRIBUTE', { attributeSearchName: label });
    default:
      throw new Error(`${PREFIX} No delete handler for node type: "${type}"`);
  }
}

export const deleteNode = async (node: AppTreeNode, username: string): Promise<OperationResult> =>
  run('delete', buildDeletePayload(node, username), 'Delete', node);

// ─── Move ────────────────────────────────────────────────────────────────────

export interface MoveRequest {
  node: AppTreeNode;
  username: string;
  sourceSetId: number;
  targetSetId: number;
}

/** Moves an eWorksheet to another folder of the same application. */
export const moveNode = ({
  node,
  username,
  sourceSetId,
  targetSetId,
}: MoveRequest): Promise<OperationResult> =>
  run(
    'moveTo',
    {
      viewerInstanceName: node.label,
      userName: username,
      sourceViewerInstanceSetId: String(sourceSetId),
      targetViewerInstanceSetId: String(targetSetId),
    },
    'Move',
    node,
  );

// ─── Copy ────────────────────────────────────────────────────────────────────

export function buildCopyPayload(copyType: CopyType, node: AppTreeNode): Payload {
  const { applicationName, workflowTypeName, nodeGroupName } = node;

  if (copyType === 'COPY_WORKFLOW_STATE') {
    const fields = {
      applicationName,
      workflowTypeName,
      workflowStateName: node.workflowStateName || node.label,
    };
    requireFor('copy', copyType, fields);
    return { copyType, ...fields };
  }

  const fields: Payload = {
    applicationName,
    ...(copyType !== 'COPY_ALL_NODE_TYPES' && { nodeTypeName: node.nodeTypeName || node.label }),
  };
  requireFor('copy', copyType, fields);
  // Without a flag for the application, a node under a workflow type tells it is workflow-enabled
  if (getWorkflowEnabledFlag(applicationName) ?? Boolean(workflowTypeName)) {
    const context = { workflowTypeName, workflowStateName: node.workflowStateName };
    requireFor('copy', copyType, context);
    Object.assign(fields, context);
  }
  return { copyType, ...fields, ...(nodeGroupName && { nodeGroupName }) };
}

/** Copies an item; the returned `data` is what a later paste sends back. */
export const copyNode = async (copyType: CopyType, node: AppTreeNode): Promise<OperationResult> =>
  run('copy', buildCopyPayload(copyType, node), 'Copy', node);

// ─── Paste ───────────────────────────────────────────────────────────────────

export function buildPastePayload(pasteType: PasteType, node: AppTreeNode, copiedData: unknown): Payload {
  const { applicationName, workflowTypeName, workflowStateName } = node;
  const checked = (fields: Payload): Payload => {
    requireFor('paste', pasteType, { ...fields, copiedData });
    return { pasteType, ...fields, copiedData };
  };

  switch (pasteType) {
    case 'PASTE_NODE_TYPES':
    case 'PASTE_ALL_NODE_TYPES':
      return { ...checked({ applicationName }), ...workflowContext(node) };
    case 'PASTE_NODE_TYPES_TO_ALL_STATES':
      return checked({ applicationName, workflowTypeName, workflowStateName });
    case 'PASTE_WORKFLOW_STATE':
      return checked({ applicationName, workflowTypeName });
    case 'PASTE_NODE_PROPERTIES':
      return {
        ...checked({ applicationName, nodeTypeName: node.nodeTypeName || node.label }),
        ...workflowContext(node),
      };
  }
}

export interface PasteRequest {
  pasteType: PasteType;
  node: AppTreeNode;
  copiedData: unknown;
  /** Set after the user confirmed a replacement: the overrideData of the ALREADY_EXISTS answer. */
  override?: { data: unknown };
}

/** Pastes into one target. A confirmed override sends overrideData as copiedData, as the server returned it. */
export async function pasteNode({
  pasteType,
  node,
  copiedData,
  override,
}: PasteRequest): Promise<OperationResult> {
  if (!copiedData) throw new Error('Nothing to paste — clipboard is empty.');
  if (override && (override.data === undefined || override.data === null)) {
    throw new Error('The server did not return the data needed to replace the existing item.');
  }
  const payload = {
    ...buildPastePayload(pasteType, node, override ? override.data : copiedData),
    override: Boolean(override),
  };
  return run('paste', payload, 'Paste', node, alreadyExists);
}

// ─── Make a copy ─────────────────────────────────────────────────────────────

export interface MakeCopyRequest {
  node: AppTreeNode;
  copyName: string;
  username: string;
  /** Application that receives the copied workflow type. */
  targetApplicationName: string | null;
  override?: boolean;
}

export function buildMakeCopyPayload(request: MakeCopyRequest): Payload {
  const { node, username, targetApplicationName, override } = request;
  const { type, label, applicationName } = node;
  const makeaCopyName = request.copyName.trim();
  const overrideFlag = override ? { override: true } : {};

  if (type === 'APPLICATION') {
    const fields = { applicationName: applicationName || label, makeaCopyName, userName: username };
    requireFor('make a copy of', type, fields);
    return { makeType: 'Make a copy', ...fields, ...overrideFlag };
  }
  if (type === 'WORKFLOWTYPE') {
    const fields = { applicationName, workflowTypeName: node.workflowTypeName || label, makeaCopyName };
    requireFor('make a copy of', type, fields);
    return {
      makeType: 'Make a Copy Workflow Type',
      copyToApplication: targetApplicationName || applicationName,
      ...fields,
      ...overrideFlag,
    };
  }
  throw new Error(
    `${PREFIX} "Make a Copy" is not supported for node type: "${type}". Only APPLICATION and WORKFLOWTYPE are supported.`,
  );
}

/** Creates a copy under a new name. The server reports a taken name as ALREADY_EXISTS or as a FAILURE message. */
export const makeCopy = async (request: MakeCopyRequest): Promise<OperationResult> =>
  run(
    'makeacopy',
    buildMakeCopyPayload(request),
    'Make a Copy',
    request.node,
    (result) =>
      alreadyExists(result) ||
      (result.status === 'FAILURE' && Boolean(result.message?.toLowerCase().includes('already exist'))),
  );
