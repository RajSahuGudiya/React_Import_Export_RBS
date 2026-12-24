import type { ServletNode } from './servlet';

/** Row of the Import/Export and Export trees. Ancestor names are copied down so every request can be built from one node. */
export interface AppTreeNode {
  id: string;
  label: string;
  type: string;
  rawData?: ServletNode;
  children: AppTreeNode[];
  exploded?: boolean;
  applicationWorkflowEnabled?: boolean | string;
  applicationName?: string;
  workflowTypeName?: string;
  workflowStateName?: string;
  nodeGroupName?: string;
  nodeTypeName?: string;
  folderName?: string;
  viewerInstanceSetName?: string;
  viewerInstanceName?: string;
  path?: string;
  queryTemplateName?: string;
  customSetName?: string;
  relationName?: string;
  compressedPathName?: string;
  attributeSearchName?: string;
}

/** An action offered by the server (getItemDetails → actionCommands). */
export interface NodeAction {
  label: string;
  key: string;
}
