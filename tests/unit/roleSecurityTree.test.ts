import { expect, test } from 'vitest';
import { attachChildren } from '@/pages/roleSecurity/permissionTree';
import type { RoleApplication, ServletNode } from '@/types/servlet';
import {
  buildChildren,
  buildRoleApplications,
  buildRoleAssignments,
  buildTopTree,
  type PermissionNode,
} from '@/utils/roleSecurityTree';

const same = (actual: unknown, expected: unknown, message?: string) =>
  expect(actual, message).toEqual(expected);

// ─── Fixtures (shapes as returned by the RBS services) ───────────────────────

/** getRoleApplicationsForGivenRole: what the role currently owns in application 10. */
const roleApps = [
  {
    APPLICATION_ID: 10.0,
    t_gps_role_nodetypes: [{ NODETYPE_ID: 101 }],
    t_gps_role_categories: [{ CATEGORY_ID: 501 }],
    t_gps_role_app_operations: [{ OPERATION_ID: 701 }],
    t_gps_role_custom_sets: [{ CUSTOM_SET_ID: 801 }],
    t_gps_menuconfig: [{ MENU_NAME: 'File', modeId: 1 }],
    t_gps_role_viewer_sets: [
      {
        VIEWERSET_ID: 901,
        t_gps_role_viewer_instances: [{ VIEWER_INSTANCE_ID: 911 }],
      },
    ],
    t_gps_role_workflow_types: [
      {
        WORKFLOW_TYPE_ID: 301,
        t_gps_role_states: [
          {
            FROM_STATE_ID: 401,
            t_gps_role_nodetype_states: [{ NODETYPE_ID: 102 }],
            t_gps_role_operations: [{ OPERATION_ID: 702 }],
          },
        ],
      },
    ],
  },
] as unknown as RoleApplication[];

/** getApplicationsForRBS: every application the user can see. */
const allApps: ServletNode[] = [
  {
    nodeName: 'Zed',
    type: 'APPLICATION',
    application: true,
    object: { APPLICATION_ID: 30, APPLICATION_NAME: 'Zed' },
  },
  {
    nodeName: 'Alpha',
    type: 'APPLICATION',
    application: true,
    object: { APPLICATION_ID: 10, APPLICATION_NAME: 'Alpha' },
  },
  {
    nodeName: 'Beta',
    type: 'APPLICATION',
    application: true,
    object: { APPLICATION_ID: 20, APPLICATION_NAME: 'Beta' },
  },
];

/** explodeRBSApplication for application 10. */
const explodeAlpha = (): ServletNode[] => [
  {
    nodeName: 'Employee',
    type: 'NODETYPEAPPLICATION',
    nodeTypeApplication: true,
    object: [101, 0, 0, 0, 'Employee'],
  },
  {
    nodeName: 'Dept',
    type: 'NODETYPEAPPLICATION',
    nodeTypeApplication: true,
    object: { NODETYPE_ID: 103, NODETYPE: 'Dept' },
  },
  {
    nodeName: 'Model Categories',
    type: 'MODELCATEGORIES',
    modelCategories: true,
    childsVector: [
      {
        nodeName: 'Cat A',
        type: 'CATEGORY',
        category: true,
        object: { CATEGORY_ID: 501, CATEGORY_NAME: 'Cat A' },
      },
      {
        nodeName: 'Cat B',
        type: 'CATEGORY',
        category: true,
        object: { categoryId: 502, categoryName: 'Cat B' },
      },
    ],
  },
  {
    nodeName: 'WF',
    type: 'WORKFLOWTYPE',
    workflowType: true,
    object: { WORKFLOW_TYPE_ID: 301, WORKFLOW_TYPE_NAME: 'WF' },
    childsVector: [
      {
        nodeName: 'Draft',
        type: 'WORKFLOWSTATE',
        workflowState: true,
        object: { STATE_ID: 401, STATE_NAME: 'Draft' },
        childsVector: [
          {
            nodeName: 'Employee',
            type: 'NODETYPESTATE',
            nodeTypeState: true,
            object: [102, 0, 0, 0, 'Employee'],
          },
          {
            nodeName: 'Operations',
            type: 'OPERATIONS',
            opearationsSection: true,
            childsVector: [
              {
                nodeName: 'Approve',
                type: 'OPERATION',
                operation: true,
                object: { OPERATION_ID: 702, OPERATION_NAME: 'Approve' },
              },
              {
                nodeName: 'Reject',
                type: 'OPERATION',
                operation: true,
                object: { OPERATION_ID: 704, OPERATION_NAME: 'Reject' },
              },
            ],
          },
        ],
      },
      {
        nodeName: 'Final',
        type: 'WORKFLOWSTATE',
        workflowState: true,
        object: { STATE_ID: 402, STATE_NAME: 'Final' },
      },
    ],
  },
  {
    nodeName: 'Operations',
    type: 'OPERATIONS',
    opearationsSection: true,
    childsVector: [
      {
        nodeName: 'Run',
        type: 'OPERATION',
        operation: true,
        object: { OPERATION_ID: 701, OPERATION_NAME: 'Run' },
      },
      {
        nodeName: 'Stop',
        type: 'OPERATION',
        operation: true,
        object: { OPERATION_ID: 703, OPERATION_NAME: 'Stop' },
      },
    ],
  },
  {
    nodeName: 'Custom Set X',
    type: 'CUSTOMSET',
    customSet: true,
    object: { CUSTOM_SET_ID: 801, CUSTOM_SET_NAME: 'X' },
  },
  {
    nodeName: 'Reports',
    type: 'VIEWERINSTANCESET',
    viewerInstanceSet: true,
    object: { SET_ID: 901, SET_NAME: 'Reports' },
    childsVector: [
      {
        nodeName: 'R1',
        type: 'VIEWERINSTANCE',
        viewerInstance: true,
        object: { VIEWER_INSTANCES_ID: 911, FORM_NAME: 'R1' },
      },
      {
        nodeName: 'R2',
        type: 'VIEWERINSTANCE',
        viewerInstance: true,
        object: { VIEWER_INSTANCES_ID: 912, FORM_NAME: 'R2' },
      },
    ],
  },
  {
    nodeName: 'Menus',
    type: 'MENUCONFIG',
    menuConfig: true,
    childsVector: [
      {
        nodeName: 'File',
        type: 'MENU',
        menu: true,
        object: { MENU_ID: 1, modeId: 1, MENU_NAME: 'File', parentMenuId: null },
        childsVector: [
          {
            nodeName: 'Open',
            type: 'MENU',
            menu: true,
            object: { MENU_ID: 2, modeId: 1, MENU_NAME: 'Open' },
          },
        ],
      },
      { nodeName: 'Edit', type: 'MENU', menu: true, object: { MENU_ID: 3, modeId: 1, MENU_NAME: 'Edit' } },
    ],
  },
];

/** The tree the screen builds for role → [Zed, Alpha, Beta] with Alpha exploded. */
const buildFixtureTree = () => {
  const assignments = buildRoleAssignments(roleApps);
  const tree = buildTopTree(allApps, assignments);
  const alpha = tree.find((n) => n.label === 'Alpha') as PermissionNode;
  attachChildren(alpha, buildChildren(explodeAlpha(), assignments.get('10') ?? null, alpha));
  return { assignments, tree, alpha };
};

/** Finds a row by its path of labels below `root`. */
const at = (root: PermissionNode, ...labels: string[]): PermissionNode =>
  labels.reduce((node, label) => {
    const next = node.children?.find((c) => c.label === label);
    if (!next) throw new Error(`no child "${label}" under "${node.label}"`);
    return next;
  }, root);

/** One application with the given children, everything checked. */
const applicationWith = (raw: ServletNode[]): PermissionNode => {
  const [app] = buildTopTree(
    [{ application: true, nodeName: 'A', object: { APPLICATION_ID: 1, APPLICATION_NAME: 'A' } }],
    new Map(),
  );
  app.touched = true;
  app.checked = true;
  attachChildren(app, buildChildren(raw, null, app));
  return app;
};

// ─── Assignment lookup ───────────────────────────────────────────────────────

test('buildRoleAssignments indexes everything the role owns by application id', () => {
  const meta = buildRoleAssignments(roleApps).get('10');
  if (!meta) throw new Error('APPLICATION_ID 10.0 must be keyed as "10"');
  same([...meta.nodeTypes], ['101']);
  same([...meta.categories], ['501']);
  same([...meta.operations], ['701']);
  same([...meta.customSets], ['801']);
  same([...meta.menus], ['1::FILE']);
  same([...(meta.viewerSets.get('901') ?? [])], ['911']);
  const draft = meta.workflowTypes.get('301')?.get('401');
  same([...(draft?.nodeTypes ?? [])], ['102']);
  same([...(draft?.operations ?? [])], ['702']);
});

test('buildRoleAssignments skips entries without an APPLICATION_ID', () => {
  same(buildRoleAssignments([{ APPLICATION_ID: '' }, {}, null] as unknown as RoleApplication[]).size, 0);
});

// ─── Tree building ───────────────────────────────────────────────────────────

test('buildTopTree puts assigned applications first, then the rest in server order', () => {
  const tree = buildTopTree(allApps, buildRoleAssignments(roleApps));
  same(
    tree.map((n) => [n.label, n.assigned]),
    [
      ['Alpha', true],
      ['Zed', false],
      ['Beta', false],
    ],
  );
  same(
    tree.every((n) => n.children === null && !n.isLeaf),
    true,
  );
});

test('node ids are deterministic and unique', () => {
  const ids: string[] = [];
  const walk = (nodes: PermissionNode[]): void =>
    nodes.forEach((n) => {
      ids.push(n.id);
      walk(n.children || []);
    });
  const first = buildFixtureTree().tree;
  walk(first);
  same(new Set(ids).size, ids.length, 'no duplicate ids');
  const again: string[] = [];
  const walk2 = (nodes: PermissionNode[]): void =>
    nodes.forEach((n) => {
      again.push(n.id);
      walk2(n.children || []);
    });
  walk2(buildFixtureTree().tree);
  same(again, ids);
});

test('buildChildren marks direct assignments, and containers with an assigned descendant', () => {
  const { alpha } = buildFixtureTree();
  const assigned = (...path: string[]) => at(alpha, ...path).assigned;
  // application-level node types (array and object forms)
  same(assigned('Employee'), true);
  same(assigned('Dept'), false);
  // categories: container assigned through Cat A
  same(assigned('Model Categories'), true);
  same(assigned('Model Categories', 'Cat A'), true);
  same(assigned('Model Categories', 'Cat B'), false);
  // workflow: type → state → node-type state / operations use the type+state context
  same(assigned('WF'), true);
  same(assigned('WF', 'Draft'), true);
  same(assigned('WF', 'Final'), false);
  same(assigned('WF', 'Draft', 'Employee'), true);
  same(assigned('WF', 'Draft', 'Operations'), true);
  same(assigned('WF', 'Draft', 'Operations', 'Approve'), true);
  same(assigned('WF', 'Draft', 'Operations', 'Reject'), false);
  // application operations (no workflow context)
  same(assigned('Operations', 'Run'), true);
  same(assigned('Operations', 'Stop'), false);
  // custom set, viewer set and its instances
  same(assigned('Custom Set X'), true);
  same(assigned('Reports'), true);
  same(assigned('Reports', 'R1'), true);
  same(assigned('Reports', 'R2'), false);
  // menus matched by modeId + name
  same(assigned('Menus'), true);
  same(assigned('Menus', 'File'), true);
  same(assigned('Menus', 'File', 'Open'), false);
  same(assigned('Menus', 'Edit'), false);
});

test('an application operation is not confused with a workflow-state operation of the same id', () => {
  const meta = buildRoleAssignments([
    { APPLICATION_ID: 10, t_gps_role_app_operations: [{ OPERATION_ID: 702 }] },
  ] as RoleApplication[]).get('10');
  const { alpha } = buildFixtureTree();
  alpha.children = buildChildren(explodeAlpha(), meta ?? null, alpha);
  same(at(alpha, 'WF', 'Draft', 'Operations', 'Approve').assigned, false);
});

// ─── Save payload (saveRolesAndSendACLMail → t_gps_role_applications) ────────

/** Expected payload when the loaded role is saved without changes. */
const expectedAlphaPayload = {
  APPLICATION_ID: 10,
  APPLICATION_NAME: 'Alpha',
  t_gps_role_categories: [{ CATEGORY_ID: 501, CATEGORY_NAME: 'Cat A' }],
  t_gps_role_nodetypes: [{ NODETYPE_ID: 101, NODETYPE: 'Employee' }],
  t_gps_role_workflow_types: [
    {
      WORKFLOW_TYPE_ID: 301,
      WORKFLOW_TYPE_NAME: 'WF',
      t_gps_role_states: [
        {
          FROM_STATE_ID: 401,
          STATE_NAME: 'Draft',
          t_gps_role_nodetype_states: [{ NODETYPE_ID: 102, NODETYPE: 'Employee' }],
          t_gps_role_operations: [{ OPERATION_ID: 702, OPERATION_NAME: 'Approve' }],
        },
      ],
    },
  ],
  t_gps_role_app_operations: [{ OPERATION_ID: 701, OPERATION_NAME: 'Run' }],
  t_gps_role_custom_sets: [{ CUSTOM_SET_ID: 801, CUSTOM_SET_NAME: 'X' }],
  t_gps_role_viewer_sets: [
    {
      VIEWERSET_ID: 901,
      VIEWERSET_NAME: 'Reports',
      t_gps_role_viewer_instances: [{ VIEWER_INSTANCE_ID: 911, VIEWER_INSTANCE_NAME: 'R1' }],
    },
  ],
  t_gps_menuconfig: [{ MENU_ID: 1, modeId: 1, MENU_NAME: 'File' }],
};

test('saving the loaded role unchanged sends back exactly what it owns', () => {
  const { tree } = buildFixtureTree();
  same(buildRoleApplications(tree), [expectedAlphaPayload]);
});

test('unchecked applications are left out; an empty selection gives an empty list', () => {
  const { tree } = buildFixtureTree();
  tree.forEach((node) => (node.checked = false));
  same(buildRoleApplications(tree), []);
});

test('a checked application that was never expanded is sent with empty lists', () => {
  const { tree } = buildFixtureTree();
  const beta = tree.find((n) => n.label === 'Beta') as PermissionNode;
  beta.checked = true;
  const payload = buildRoleApplications(tree);
  same(
    payload.map((a) => a.APPLICATION_NAME),
    ['Alpha', 'Beta'],
  );
  same(payload[1], {
    APPLICATION_ID: 20,
    APPLICATION_NAME: 'Beta',
    t_gps_role_categories: [],
    t_gps_role_nodetypes: [],
    t_gps_role_workflow_types: [],
    t_gps_role_app_operations: [],
    t_gps_role_custom_sets: [],
    t_gps_role_viewer_sets: [],
    t_gps_menuconfig: [],
  });
});

test('a child is only sent when its parent is checked too', () => {
  const { tree, alpha } = buildFixtureTree();
  at(alpha, 'Reports').checked = false;
  at(alpha, 'Reports', 'R1').checked = true;
  same(buildRoleApplications(tree)[0].t_gps_role_viewer_sets, []);
});

test('newly checked items are added with Number ids', () => {
  const { tree, alpha } = buildFixtureTree();
  at(alpha, 'Dept').checked = true;
  at(alpha, 'Operations', 'Stop').checked = true;
  at(alpha, 'WF', 'Final').checked = true;
  const [app] = buildRoleApplications(tree);
  same(app.t_gps_role_nodetypes, [
    { NODETYPE_ID: 101, NODETYPE: 'Employee' },
    { NODETYPE_ID: 103, NODETYPE: 'Dept' },
  ]);
  same(
    app.t_gps_role_app_operations.map((o) => o.OPERATION_ID),
    [701, 703],
  );
  same(
    app.t_gps_role_workflow_types[0].t_gps_role_states.map((s) => s.FROM_STATE_ID),
    [401, 402],
  );
});

test('menus: submenus come before their parent', () => {
  const { tree, alpha } = buildFixtureTree();
  at(alpha, 'Menus', 'File', 'Open').checked = true;
  same(buildRoleApplications(tree)[0].t_gps_menuconfig, [
    { MENU_ID: 2, modeId: 1, MENU_NAME: 'Open' },
    { MENU_ID: 1, modeId: 1, MENU_NAME: 'File' },
  ]);
});

test('IS085305: no menus selected but node types are → every menu is sent by default', () => {
  const { tree, alpha } = buildFixtureTree();
  at(alpha, 'Menus').checked = false;
  same(buildRoleApplications(tree)[0].t_gps_menuconfig, [
    { MENU_ID: 2, modeId: 1, MENU_NAME: 'Open' },
    { MENU_ID: 1, modeId: 1, MENU_NAME: 'File' },
    { MENU_ID: 3, modeId: 1, MENU_NAME: 'Edit' },
  ]);
});

test('IS085305 fallback does not apply without node types or viewer sets', () => {
  const { tree, alpha } = buildFixtureTree();
  at(alpha, 'Menus').checked = false;
  at(alpha, 'Employee').checked = false;
  at(alpha, 'Reports').checked = false;
  same(buildRoleApplications(tree)[0].t_gps_menuconfig, []);
});

test('menus under a build/viewer mode are taken from the selected mode only', () => {
  const menu = (id: number, name: string) => ({
    nodeName: name,
    type: 'MENU',
    menu: true,
    object: { MENU_ID: id, modeId: 7, MENU_NAME: name },
  });
  const app = applicationWith([
    {
      nodeName: 'Menus',
      type: 'MENUCONFIG',
      menuConfig: true,
      childsVector: [
        { nodeName: 'Build', type: 'MODE', buildViewMode: true, childsVector: [menu(11, 'B1')] },
        { nodeName: 'Viewer', type: 'MODE', viewerMode: true, childsVector: [menu(12, 'V1')] },
      ],
    },
  ]);
  at(app, 'Menus', 'Build').checked = false;
  same(buildRoleApplications([app])[0].t_gps_menuconfig, [{ MENU_ID: 12, modeId: 7, MENU_NAME: 'V1' }]);
});

test('node types are read from arrays (name at index 4, else the node name) and from objects', () => {
  const nodeType = (nodeName: string, object: ServletNode['object']): ServletNode => ({
    nodeName,
    nodeTypeApplication: true,
    object,
  });
  const app = applicationWith([
    nodeType('Ticket', [101, 2, 3, 4, 'Ticket', 6]),
    nodeType('Asset', { NODETYPE_ID: '7', NODETYPE: 'Asset' }),
    nodeType('Too short', [1, 2, 3]),
    nodeType('Four values', [102, 2, 3, 4]),
  ]);
  same(buildRoleApplications([app])[0].t_gps_role_nodetypes, [
    { NODETYPE_ID: 101, NODETYPE: 'Ticket' },
    { NODETYPE_ID: 7, NODETYPE: 'Asset' },
    { NODETYPE_ID: 102, NODETYPE: 'Four values' },
  ]);
});

test('workflow type with an array object sends its id (first element) instead of null', () => {
  const app = applicationWith([
    { nodeName: 'Support', type: 'WORKFLOWTYPE', workflowType: true, object: [55, 'x'] },
  ]);
  same(buildRoleApplications([app])[0].t_gps_role_workflow_types, [
    { WORKFLOW_TYPE_ID: 55, WORKFLOW_TYPE_NAME: 'Support', t_gps_role_states: [] },
  ]);
});
