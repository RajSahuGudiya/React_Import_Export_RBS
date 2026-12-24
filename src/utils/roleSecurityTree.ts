import type {
  RoleApplication,
  RoleCategory,
  RoleCustomSet,
  RoleMenu,
  RoleNodeType,
  RoleOperation,
  RoleViewerSet,
  RoleWorkflowState,
  RoleWorkflowType,
  ServletFields,
  ServletNode,
} from '@/types/servlet';

/**
 * Role Based Security: building the permissions tree and the save payload.
 * Pure functions, ported from the Vue application (itself migrated from Oracle ADF).
 */

/** Row of the permissions tree. Mutable: owned by roleSecurityStore. */
export interface PermissionNode {
  id: string;
  label: string;
  nodeType: string;
  rawNode: ServletNode;
  /** The server says the role has this item, or something beneath it. */
  assigned: boolean;
  /** Current checkbox. */
  checked: boolean;
  /** Set once the user decided this checkbox (directly, or through a parent or child). */
  touched: boolean;
  /** null until an application has been exploded. */
  children: PermissionNode[] | null;
  isLeaf: boolean;
  parent: PermissionNode | null;
  // View state
  expanded: boolean;
  /** Opened at least once: its children take part in searches. */
  opened: boolean;
  loading: boolean;
  visible: boolean;
}

// ─── Value helpers ───────────────────────────────────────────────────────────

/** Id as a trimmed string, or null when empty. */
const toKey = (value: unknown): string | null =>
  value === null || value === undefined || value === '' ? null : String(value).trim();

const sanitize = (value: unknown): string =>
  String(value ?? 'x')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '');

const fieldsOf = (raw: ServletNode): ServletFields | null =>
  raw.object && !Array.isArray(raw.object) ? raw.object : null;

/** First id-like value among the named fields (0 and "" count as missing). */
const firstField = (raw: ServletNode, ...names: string[]): unknown => {
  const fields = fieldsOf(raw);
  return names.map((name) => fields?.[name]).find(Boolean);
};

/** Array objects carry the id first. */
const arrayId = (raw: ServletNode): unknown => (Array.isArray(raw.object) ? raw.object[0] : null);

const menuKey = (name: unknown, modeId: unknown): string =>
  `${toKey(modeId) ?? 'any'}::${String(name ?? '')
    .trim()
    .toUpperCase()}`;

const childNodes = (raw: ServletNode): ServletNode[] =>
  [raw.childsVector, raw.childs].find((list) => Array.isArray(list)) ?? [];

const nodeTypeIdOf = (raw: ServletNode) => toKey(firstField(raw, 'NODETYPE_ID') || arrayId(raw));
const workflowTypeIdOf = (raw: ServletNode) => toKey(firstField(raw, 'WORKFLOW_TYPE_ID') || arrayId(raw));
const viewerSetIdOf = (raw: ServletNode) => toKey(firstField(raw, 'SET_ID', 'VIEWERSET_ID'));

// ─── Role assignments, indexed for lookup ────────────────────────────────────

interface StateAssignments {
  nodeTypes: Set<string>;
  operations: Set<string>;
}

export interface ApplicationAssignments {
  categories: Set<string>;
  nodeTypes: Set<string>;
  operations: Set<string>;
  customSets: Set<string>;
  menus: Set<string>;
  /** viewer set id → viewer instance ids */
  viewerSets: Map<string, Set<string>>;
  /** workflow type id → state id → assignments */
  workflowTypes: Map<string, Map<string, StateAssignments>>;
}

export type RoleAssignments = Map<string, ApplicationAssignments>;

function getOrCreate<V>(map: Map<string, V>, key: string, create: () => V): V {
  const existing = map.get(key);
  if (existing !== undefined) return existing;
  const value = create();
  map.set(key, value);
  return value;
}

type Loose = Record<string, unknown>;
const rows = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(Boolean) : []) as Loose[];
const addIds = (target: Set<string>, value: unknown, ...names: string[]) => {
  for (const row of rows(value)) {
    const id = toKey(names.map((name) => row[name]).find(Boolean));
    if (id) target.add(id);
  }
};

/** Indexes the answer of getRoleApplicationsForGivenRole by APPLICATION_ID. */
export function buildRoleAssignments(roleApplications: RoleApplication[]): RoleAssignments {
  const assignments: RoleAssignments = new Map();
  for (const application of rows(roleApplications)) {
    const applicationId = toKey(application.APPLICATION_ID);
    if (!applicationId) continue;
    const entry = getOrCreate(assignments, applicationId, () => ({
      categories: new Set<string>(),
      nodeTypes: new Set<string>(),
      operations: new Set<string>(),
      customSets: new Set<string>(),
      menus: new Set<string>(),
      viewerSets: new Map(),
      workflowTypes: new Map(),
    }));

    addIds(entry.categories, application.t_gps_role_categories, 'CATEGORY_ID');
    addIds(entry.nodeTypes, application.t_gps_role_nodetypes, 'NODETYPE_ID');
    addIds(entry.operations, application.t_gps_role_app_operations, 'OPERATION_ID');
    addIds(entry.customSets, application.t_gps_role_custom_sets, 'CUSTOM_SET_ID');
    for (const menu of rows(application.t_gps_menuconfig)) {
      entry.menus.add(menuKey(menu.MENU_NAME || menu.menuName, menu.modeId));
    }
    for (const set of rows(application.t_gps_role_viewer_sets)) {
      const setId = toKey(set.VIEWERSET_ID || set.SET_ID);
      if (!setId) continue;
      const instances = getOrCreate(entry.viewerSets, setId, () => new Set<string>());
      addIds(instances, set.t_gps_role_viewer_instances, 'VIEWER_INSTANCE_ID', 'VIEWER_INSTANCES_ID');
    }
    for (const type of rows(application.t_gps_role_workflow_types)) {
      const typeId = toKey(type.WORKFLOW_TYPE_ID);
      if (!typeId) continue;
      const states = getOrCreate(entry.workflowTypes, typeId, () => new Map<string, StateAssignments>());
      for (const state of rows(type.t_gps_role_states)) {
        const stateId = toKey(state.FROM_STATE_ID || state.STATE_ID);
        if (!stateId) continue;
        const target = getOrCreate(states, stateId, () => ({
          nodeTypes: new Set<string>(),
          operations: new Set<string>(),
        }));
        addIds(target.nodeTypes, state.t_gps_role_nodetype_states, 'NODETYPE_ID');
        addIds(target.operations, state.t_gps_role_operations, 'OPERATION_ID');
      }
    }
  }
  return assignments;
}

interface TreeContext {
  workflowTypeId?: string | null;
  stateId?: string | null;
  viewerSetId?: string | null;
}

/**
 * Whether one item is itself assigned to the role. Containers (operations section, menu
 * configuration, model categories, node group) are only assigned through their descendants.
 */
export function isAssigned(
  raw: ServletNode,
  assignments: ApplicationAssignments | null,
  context: TreeContext,
): boolean {
  if (!assignments) return false;
  const has = (set: Set<string>, id: string | null) => id !== null && set.has(id);
  const { workflowTypeId, stateId, viewerSetId } = context;
  const state =
    workflowTypeId && stateId ? assignments.workflowTypes.get(workflowTypeId)?.get(stateId) : undefined;

  if (raw.application) return true;
  if (raw.nodeTypeApplication || raw.customNodeTypeApplication)
    return has(assignments.nodeTypes, nodeTypeIdOf(raw));

  if (raw.nodeTypeState) {
    const id = nodeTypeIdOf(raw);
    if (workflowTypeId && stateId) return Boolean(state && has(state.nodeTypes, id));
    const inAnyState = [...assignments.workflowTypes.values()].some((states) =>
      [...states.values()].some((entry) => has(entry.nodeTypes, id)),
    );
    return inAnyState || has(assignments.nodeTypes, id);
  }
  if (raw.category) return has(assignments.categories, toKey(firstField(raw, 'categoryId', 'CATEGORY_ID')));
  if (raw.customSet) return has(assignments.customSets, toKey(firstField(raw, 'CUSTOM_SET_ID')));
  if (raw.viewerInstanceSet) return assignments.viewerSets.has(viewerSetIdOf(raw) ?? '');
  if (raw.viewerInstance) {
    const id = toKey(firstField(raw, 'VIEWER_INSTANCES_ID', 'VIEWER_INSTANCE_ID'));
    const ownSet = viewerSetId ? assignments.viewerSets.get(viewerSetId) : undefined;
    return ownSet ? has(ownSet, id) : [...assignments.viewerSets.values()].some((set) => has(set, id));
  }
  if (raw.opearationsSection) return false;
  if (raw.operation) {
    const id = toKey(firstField(raw, 'OPERATION_ID'));
    return workflowTypeId && stateId
      ? Boolean(state && has(state.operations, id))
      : has(assignments.operations, id);
  }
  if (raw.workflowType) return assignments.workflowTypes.has(workflowTypeIdOf(raw) ?? '');
  if (raw.workflowState) {
    const id = toKey(firstField(raw, 'FROM_STATE_ID', 'STATE_ID', 'stateId')) ?? '';
    if (workflowTypeId) return Boolean(assignments.workflowTypes.get(workflowTypeId)?.has(id));
    return [...assignments.workflowTypes.values()].some((states) => states.has(id));
  }
  if (raw.menuConfig) return false;
  if (raw.menu) {
    return assignments.menus.has(
      menuKey(firstField(raw, 'MENU_NAME', 'menuName') || raw.nodeName, fieldsOf(raw)?.modeId),
    );
  }
  return false;
}

// ─── Tree ────────────────────────────────────────────────────────────────────

function nodeId(parentId: string, raw: ServletNode, index: number): string {
  const base =
    firstField(
      raw,
      'APPLICATION_ID',
      'categoryId',
      'CATEGORY_ID',
      'CUSTOM_SET_ID',
      'SET_ID',
      'VIEWERSET_ID',
      'VIEWER_INSTANCES_ID',
      'VIEWER_INSTANCE_ID',
      'OPERATION_ID',
      'WORKFLOW_TYPE_ID',
      'STATE_ID',
      'FROM_STATE_ID',
      'MENU_ID',
    ) ||
    arrayId(raw) ||
    raw.nodeName ||
    index;
  return `${parentId}__${sanitize(raw.type || 'N')}__${sanitize(base)}__${index}`;
}

const createNode = (
  fields: Pick<PermissionNode, 'id' | 'label' | 'nodeType' | 'rawNode' | 'assigned' | 'parent'>,
): PermissionNode => ({
  ...fields,
  checked: fields.assigned,
  touched: false,
  children: null,
  isLeaf: false,
  expanded: false,
  opened: false,
  loading: false,
  visible: true,
});

/** Builds everything inside an application. An item is assigned when it, or anything beneath it, is. */
export function buildChildren(
  rawNodes: ServletNode[],
  assignments: ApplicationAssignments | null,
  parent: PermissionNode,
  context: TreeContext = {},
): PermissionNode[] {
  return rawNodes.map((raw, index) => {
    const node = createNode({
      id: nodeId(parent.id, raw, index),
      label: raw.nodeName || 'Node',
      nodeType: raw.type || 'NODE',
      rawNode: raw,
      assigned: false,
      parent,
    });
    const children = buildChildren(childNodes(raw), assignments, node, {
      workflowTypeId: raw.workflowType ? workflowTypeIdOf(raw) : context.workflowTypeId,
      stateId: raw.workflowState ? toKey(firstField(raw, 'FROM_STATE_ID', 'STATE_ID')) : context.stateId,
      viewerSetId: raw.viewerInstanceSet ? viewerSetIdOf(raw) : context.viewerSetId,
    });
    node.children = children;
    node.isLeaf = children.length === 0;
    node.assigned = isAssigned(raw, assignments, context) || children.some((child) => child.assigned);
    node.checked = node.assigned;
    return node;
  });
}

export const applicationIdOf = (raw: ServletNode): string | null => toKey(fieldsOf(raw)?.APPLICATION_ID);

/** The applications: assigned ones first, by name, then the others in server order. */
export function buildTopTree(applications: ServletNode[], assignments: RoleAssignments): PermissionNode[] {
  const nodes = applications.map((raw, index) =>
    createNode({
      id: nodeId('root', raw, index),
      label: raw.nodeName || String(fieldsOf(raw)?.APPLICATION_NAME || 'Application'),
      nodeType: raw.type || 'APPLICATION',
      rawNode: raw,
      assigned: assignments.has(applicationIdOf(raw) ?? ''),
      parent: null,
    }),
  );
  const assigned = nodes
    .filter((node) => node.assigned)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  return [...assigned, ...nodes.filter((node) => !node.assigned)];
}

// ─── Save payload ────────────────────────────────────────────────────────────

const checkedChildren = (node: PermissionNode): PermissionNode[] =>
  (node.children ?? []).filter((child) => child.checked);

const isOperationsSection = (node: PermissionNode) =>
  node.nodeType === 'OPERATIONS' || Boolean(node.rawNode.opearationsSection);

/** Node types come as an array [id, …, name at index 4] or as named fields. */
function toNodeType(raw: ServletNode): RoleNodeType[] {
  if (Array.isArray(raw.object) && raw.object.length > 3) {
    return [
      {
        NODETYPE_ID: Number(raw.object[0]),
        NODETYPE: raw.object[4] != null ? String(raw.object[4]) : raw.nodeName,
      },
    ];
  }
  const fields = fieldsOf(raw);
  return fields?.NODETYPE_ID != null
    ? [{ NODETYPE_ID: Number(fields.NODETYPE_ID), NODETYPE: fields.NODETYPE || raw.nodeName }]
    : [];
}

function selectedCategories(node: PermissionNode): RoleCategory[] {
  return checkedChildren(node).flatMap((child) => {
    const fields = child.rawNode.category ? fieldsOf(child.rawNode) : null;
    const id = fields?.categoryId ?? fields?.CATEGORY_ID;
    const own =
      id != null
        ? [{ CATEGORY_ID: Number(id), CATEGORY_NAME: fields?.categoryName ?? fields?.CATEGORY_NAME }]
        : [];
    return [...own, ...selectedCategories(child)];
  });
}

function selectedOperations(section: PermissionNode): RoleOperation[] {
  return checkedChildren(section).flatMap((child) => {
    const fields = child.rawNode.operation ? fieldsOf(child.rawNode) : null;
    return fields?.OPERATION_ID != null
      ? [{ OPERATION_ID: Number(fields.OPERATION_ID), OPERATION_NAME: fields.OPERATION_NAME }]
      : [];
  });
}

function toCustomSet(raw: ServletNode): RoleCustomSet[] {
  const fields = fieldsOf(raw);
  return fields?.CUSTOM_SET_ID != null
    ? [{ CUSTOM_SET_ID: Number(fields.CUSTOM_SET_ID), CUSTOM_SET_NAME: fields.CUSTOM_SET_NAME }]
    : [];
}

/** A custom set, or the custom sets directly inside a category. */
const selectedCustomSets = (node: PermissionNode): RoleCustomSet[] =>
  node.rawNode.customSet
    ? toCustomSet(node.rawNode)
    : checkedChildren(node)
        .filter((child) => child.rawNode.customSet)
        .flatMap((child) => toCustomSet(child.rawNode));

function toWorkflowState(node: PermissionNode): RoleWorkflowState[] {
  const fields = fieldsOf(node.rawNode);
  const stateId = fields?.STATE_ID ?? fields?.FROM_STATE_ID;
  if (stateId == null) return [];
  const children = checkedChildren(node);
  return [
    {
      FROM_STATE_ID: Number(stateId),
      STATE_NAME: fields?.STATE_NAME,
      t_gps_role_nodetype_states: children
        .filter((child) => child.rawNode.nodeTypeState)
        .flatMap((child) => toNodeType(child.rawNode)),
      t_gps_role_operations: children.filter(isOperationsSection).flatMap(selectedOperations),
    },
  ];
}

function toWorkflowType(node: PermissionNode): RoleWorkflowType[] {
  if (!node.rawNode.object) return [];
  const fields = fieldsOf(node.rawNode);
  return [
    {
      WORKFLOW_TYPE_ID: Number(fields?.WORKFLOW_TYPE_ID ?? arrayId(node.rawNode)),
      WORKFLOW_TYPE_NAME: fields?.WORKFLOW_TYPE_NAME ?? node.rawNode.nodeName,
      t_gps_role_states: checkedChildren(node)
        .filter((child) => child.rawNode.workflowState)
        .flatMap(toWorkflowState),
    },
  ];
}

function toViewerSet(node: PermissionNode): RoleViewerSet[] {
  const fields = fieldsOf(node.rawNode);
  if (!fields) return [];
  return [
    {
      VIEWERSET_ID: Number(fields.SET_ID ?? fields.VIEWERSET_ID),
      VIEWERSET_NAME: fields.SET_NAME ?? fields.VIEWERSET_NAME,
      t_gps_role_viewer_instances: checkedChildren(node)
        .filter((child) => child.rawNode.viewerInstance)
        .flatMap((child) => {
          const instance = fieldsOf(child.rawNode);
          const id = instance?.VIEWER_INSTANCES_ID ?? instance?.VIEWER_INSTANCE_ID;
          return id != null
            ? [
                {
                  VIEWER_INSTANCE_ID: Number(id),
                  VIEWER_INSTANCE_NAME: instance?.FORM_NAME ?? instance?.VIEWER_INSTANCE_NAME,
                },
              ]
            : [];
        }),
    },
  ];
}

/** Menus below a node, submenus before their parent. The save API takes only these three fields. */
function collectMenus(node: PermissionNode, onlyChecked: boolean): RoleMenu[] {
  return (node.children ?? [])
    .filter((child) => child.rawNode.menu && (!onlyChecked || child.checked))
    .flatMap((child) => {
      const fields = fieldsOf(child.rawNode);
      const own = fields
        ? [{ MENU_ID: fields.MENU_ID, modeId: fields.modeId, MENU_NAME: fields.MENU_NAME }]
        : [];
      return [...collectMenus(child, onlyChecked), ...own];
    });
}

/** Menus of a menu configuration: per mode when it is split into modes, otherwise all of it. */
function menuConfiguration(node: PermissionNode, onlyChecked: boolean): RoleMenu[] {
  const modes = (node.children ?? []).filter(
    (child) => (child.rawNode.buildViewMode || child.rawNode.viewerMode) && (!onlyChecked || child.checked),
  );
  return (modes.length ? modes : [node]).flatMap((mode) => collectMenus(mode, onlyChecked));
}

function toRoleApplication(application: PermissionNode): RoleApplication[] {
  const fields = fieldsOf(application.rawNode);
  if (!fields || !(application.rawNode.application || application.rawNode.type === 'APPLICATION')) return [];

  const result: RoleApplication = {
    APPLICATION_ID: fields.APPLICATION_ID,
    APPLICATION_NAME: fields.APPLICATION_NAME,
    t_gps_role_categories: [],
    t_gps_role_nodetypes: [],
    t_gps_role_workflow_types: [],
    t_gps_role_app_operations: [],
    t_gps_role_custom_sets: [],
    t_gps_role_viewer_sets: [],
    t_gps_menuconfig: [],
  };

  for (const child of checkedChildren(application)) {
    const raw = child.rawNode;
    if (raw.menuConfig) result.t_gps_menuconfig.push(...menuConfiguration(child, true));
    else if (raw.modelCategories) result.t_gps_role_categories.push(...selectedCategories(child));
    else if (raw.nodeTypeApplication || raw.customNodeTypeApplication)
      result.t_gps_role_nodetypes.push(...toNodeType(raw));
    else if (raw.workflowType) result.t_gps_role_workflow_types.push(...toWorkflowType(child));
    else if (isOperationsSection(child)) result.t_gps_role_app_operations.push(...selectedOperations(child));
    else if (raw.customSet || raw.category) result.t_gps_role_custom_sets.push(...selectedCustomSets(child));
    else if (raw.viewerInstanceSet) result.t_gps_role_viewer_sets.push(...toViewerSet(child));
  }

  // IS085305: node types or viewer sets without any selected menu get the default menus
  const needsMenus = result.t_gps_role_nodetypes.length > 0 || result.t_gps_role_viewer_sets.length > 0;
  if (!result.t_gps_menuconfig.length && needsMenus) {
    result.t_gps_menuconfig = (application.children ?? [])
      .filter((child) => child.rawNode.menuConfig && !child.checked)
      .flatMap((child) => menuConfiguration(child, false));
  }
  return [result];
}

/** t_gps_role_applications of the save request: one entry per checked application. */
export const buildRoleApplications = (applications: PermissionNode[]): RoleApplication[] =>
  applications.filter((application) => application.checked).flatMap(toRoleApplication);
