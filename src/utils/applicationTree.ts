import { normalizeNodeType } from '@/constants/nodeTypes';
import type { ServletFields, ServletNode } from '@/types/servlet';
import type { AppTreeNode } from '@/types/tree';

type NameContext = Pick<
  AppTreeNode,
  'applicationName' | 'workflowTypeName' | 'workflowStateName' | 'nodeGroupName' | 'viewerInstanceSetName'
>;

/** Rows for the application list. Ids are list positions. */
export const toApplicationNodes = (applications: ServletNode[]): AppTreeNode[] =>
  applications.map((application, index) => {
    const label = application.nodeName || application.label || 'Unnamed Application';
    return {
      id: `${index + 1}`,
      label,
      type: application.type || 'APPLICATION',
      rawData: application,
      applicationName: label,
      applicationWorkflowEnabled: application.applicationWorkflowEnabled,
      exploded: false,
      children: [],
    };
  });

const field = (node: ServletNode, ...names: string[]): string | undefined => {
  const fields = node.object && !Array.isArray(node.object) ? (node.object as ServletFields) : {};
  const value = names.map((name) => fields[name]).find(Boolean);
  return value === undefined ? undefined : String(value);
};

/** Names a node itself carries. Its children inherit the ones in NameContext. */
function ownNames(
  node: ServletNode,
  type: string,
  label: string,
  context: NameContext,
): Partial<AppTreeNode> {
  switch (type) {
    case 'WORKFLOWTYPE':
      return { workflowTypeName: label };
    case 'WORKFLOWSTATE':
      return { workflowStateName: label };
    case 'NODEGROUP':
      return { nodeGroupName: field(node, 'NODE_GROUP_NAME', 'NODEGROUP_NAME') ?? label, folderName: label };
    case 'FOLDER':
      return { folderName: label };
    case 'VIEWERINSTANCESET':
      return { viewerInstanceSetName: field(node, 'SET_NAME') ?? label };
    case 'NODETYPE':
    case 'NODETYPEAPPLICATION':
      return { nodeTypeName: field(node, 'NODE_TYPE_NAME') ?? label };
    case 'NODETYPESTATE':
      // Positional array: the name is at index 4
      return {
        nodeTypeName: Array.isArray(node.object)
          ? (node.object[4] as string | undefined)
          : (field(node, 'NODE_TYPE_NAME') ?? label),
      };
    case 'QUERYTEMPLATE':
      return { queryTemplateName: field(node, 'INSTANCE_NAME') ?? label };
    case 'CUSTOMSET':
      return { customSetName: field(node, 'CUSTOM_SET_NAME') ?? label };
    case 'RELATION':
      return { relationName: label };
    case 'COMPRESSED_PATH':
      return { compressedPathName: label };
    case 'MODEL_SEARCH_ATTRIBUTE':
      return { attributeSearchName: label };
    case 'VIEWERINSTANCE':
      return {
        viewerInstanceName: label,
        path: context.viewerInstanceSetName ? `${context.viewerInstanceSetName}/${label}` : label,
      };
    default:
      return {};
  }
}

/** Rows inside an application, from the answer of explodeApplication. */
export function toChildNodes(nodes: ServletNode[], parentId: string, context: NameContext): AppTreeNode[] {
  return nodes
    .filter((node) => node.type !== 'OPERATION')
    .map((node, index) => {
      const id = `${parentId}-${index}`;
      const label = node.nodeName || 'Unnamed';
      const type = normalizeNodeType(node.type || 'UNKNOWN');
      const names = ownNames(node, type, label, context);
      const childContext: NameContext = {
        applicationName: context.applicationName,
        workflowTypeName: names.workflowTypeName ?? context.workflowTypeName,
        workflowStateName:
          type === 'WORKFLOWTYPE' ? undefined : (names.workflowStateName ?? context.workflowStateName),
        nodeGroupName: names.nodeGroupName ?? context.nodeGroupName,
        viewerInstanceSetName: names.viewerInstanceSetName ?? context.viewerInstanceSetName,
      };
      return {
        id,
        label,
        type,
        rawData: node,
        ...context,
        ...names,
        children: node.childsVector ? toChildNodes(node.childsVector, id, childContext) : [],
      };
    });
}

export interface WorksheetFolder {
  setId: number;
  setName: string;
}

/** Folders (viewer instance sets) of an opened application, for "Move To". */
export const worksheetFolders = (application: AppTreeNode | undefined): WorksheetFolder[] =>
  (application?.children ?? []).flatMap((node) => {
    const setId =
      node.type === 'VIEWERINSTANCESET' ? (node.rawData?.object as ServletFields | null)?.SET_ID : null;
    // SET_ID may arrive as a float (4850.0)
    return setId == null ? [] : [{ setId: Number(setId), setName: node.viewerInstanceSetName ?? node.label }];
  });

/** Every workflow state below a workflow type. */
export const workflowStatesOf = (node: AppTreeNode): AppTreeNode[] =>
  node.children.flatMap((child) => [
    ...(child.type === 'WORKFLOWSTATE' ? [child] : []),
    ...workflowStatesOf(child),
  ]);
