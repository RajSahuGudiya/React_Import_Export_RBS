/** Shapes exchanged with StateGpsServlet. The servlet is loosely typed, so fields are optional and narrowed on use. */

export type ServletFields = Record<string, unknown>;

/** `object` of a tree node: named fields, or a positional array for some node types. */
export type ServletObject = ServletFields | unknown[] | null;

/** One node of explodeApplication / explodeRBSApplication / getAllApplicationsName / getApplicationsForRBS. */
export interface ServletNode {
  nodeName?: string;
  label?: string;
  type?: string;
  object?: ServletObject;
  childsVector?: ServletNode[];
  childs?: ServletNode[];
  applicationWorkflowEnabled?: boolean | string;

  // Boolean type flags used by the Role Based Security tree
  application?: boolean;
  category?: boolean;
  modelCategories?: boolean;
  nodeGroup?: boolean;
  nodeTypeApplication?: boolean;
  customNodeTypeApplication?: boolean;
  nodeTypeState?: boolean;
  customSet?: boolean;
  viewerInstanceSet?: boolean;
  viewerInstance?: boolean;
  workflowType?: boolean;
  workflowState?: boolean;
  operation?: boolean;
  /** Spelling used by the servlet. */
  opearationsSection?: boolean;
  menuConfig?: boolean;
  menu?: boolean;
  buildViewMode?: boolean;
  viewerMode?: boolean;
}

/** Common result envelope of import, delete, copy, paste, makeacopy, moveTo, upload and export. */
export interface ServletResult {
  status?: string;
  message?: string;
  error?: unknown;
  data?: unknown;
  overrideData?: unknown;
  fileId?: string;
  uploadedfilename?: string;
  uploadedpath?: string;
  exportUrl?: string;
}

export interface AuthenticationResult {
  AUTHENTICATION?: string;
  AUTHORIZATION?: string;
}

// ─── Role assignments (getRoleApplicationsForGivenRole / saveRolesAndSendACLMail) ───

export interface RoleCategory {
  CATEGORY_ID: number;
  CATEGORY_NAME?: unknown;
}
export interface RoleNodeType {
  NODETYPE_ID: number;
  NODETYPE?: unknown;
}
export interface RoleOperation {
  OPERATION_ID: number;
  OPERATION_NAME?: unknown;
}
export interface RoleCustomSet {
  CUSTOM_SET_ID: number;
  CUSTOM_SET_NAME?: unknown;
}
export interface RoleMenu {
  MENU_ID?: unknown;
  modeId?: unknown;
  MENU_NAME?: unknown;
}
export interface RoleViewerInstance {
  VIEWER_INSTANCE_ID: number;
  VIEWER_INSTANCE_NAME?: unknown;
}
export interface RoleViewerSet {
  VIEWERSET_ID: number;
  VIEWERSET_NAME?: unknown;
  t_gps_role_viewer_instances: RoleViewerInstance[];
}
export interface RoleWorkflowState {
  FROM_STATE_ID: number;
  STATE_NAME?: unknown;
  t_gps_role_nodetype_states: RoleNodeType[];
  t_gps_role_operations: RoleOperation[];
}
export interface RoleWorkflowType {
  WORKFLOW_TYPE_ID: number;
  WORKFLOW_TYPE_NAME?: unknown;
  t_gps_role_states: RoleWorkflowState[];
}
export interface RoleApplication {
  APPLICATION_ID: unknown;
  APPLICATION_NAME?: unknown;
  t_gps_role_categories: RoleCategory[];
  t_gps_role_nodetypes: RoleNodeType[];
  t_gps_role_workflow_types: RoleWorkflowType[];
  t_gps_role_app_operations: RoleOperation[];
  t_gps_role_custom_sets: RoleCustomSet[];
  t_gps_role_viewer_sets: RoleViewerSet[];
  t_gps_menuconfig: RoleMenu[];
}

export interface SaveRolesRequest {
  userName: string;
  roleObjectsVector: { USER_NAME: string; ROLE_NAME: string; t_gps_role_applications: RoleApplication[] }[];
}
