import type { RoleApplication, ServletNode } from '@/types/servlet';
import { buildChildren, buildRoleApplications, type PermissionNode } from '@/utils/roleSecurityTree';

/**
 * The Role Based Security view of a demo application (explodeRBSApplication): its own items plus
 * the operations, categories and menus that can be granted. Those extra ids derive from the
 * application id, so they stay the same between calls.
 */

const operation = (id: number, name: string): ServletNode => ({
  nodeName: name,
  type: 'OPERATION',
  operation: true,
  object: { OPERATION_ID: id, OPERATION_NAME: name },
});

const operations = (firstId: number, names: string[]): ServletNode => ({
  nodeName: 'Operations',
  type: 'OPERATIONS',
  opearationsSection: true,
  object: null,
  childsVector: names.map((name, index) => operation(firstId + index, name)),
});

const menu = (id: number, name: string, modeId: number, childsVector: ServletNode[] = []): ServletNode => ({
  nodeName: name,
  type: 'MENU',
  menu: true,
  object: { MENU_ID: id, MENU_NAME: name, modeId },
  childsVector,
});

const category = (id: number, name: string): ServletNode => ({
  nodeName: name,
  type: 'CATEGORY',
  category: true,
  object: { categoryId: id, categoryName: name },
});

const withStateOperations = (state: ServletNode): ServletNode => {
  const id = Number((state.object as Record<string, unknown>).STATE_ID) * 100;
  return {
    ...state,
    childsVector: [...(state.childsVector ?? []), operations(id, ['Create', 'Edit', 'Submit'])],
  };
};

export function buildRbsChildren(application: ServletNode): ServletNode[] {
  const base = Number((application.object as Record<string, unknown>).APPLICATION_ID) * 1000;
  const granted = (application.childsVector ?? [])
    .filter(
      (node) => node.workflowType || node.nodeTypeApplication || node.customSet || node.viewerInstanceSet,
    )
    .map((node) =>
      node.workflowType
        ? { ...node, childsVector: (node.childsVector ?? []).map(withStateOperations) }
        : node,
    );
  return [
    {
      nodeName: 'Model Categories',
      type: 'CATEGORY',
      modelCategories: true,
      object: null,
      childsVector: [category(base + 1, 'General'), category(base + 2, 'Restricted')],
    },
    ...granted,
    operations(base + 10, ['Import', 'Export', 'Administer']),
    {
      nodeName: 'Menu Configuration',
      type: 'MENUCONFIG',
      menuConfig: true,
      object: null,
      childsVector: [
        {
          nodeName: 'Build / View Mode',
          type: 'MENUSUB',
          buildViewMode: true,
          object: null,
          childsVector: [
            menu(base + 20, 'File', 1, [menu(base + 21, 'Save', 1), menu(base + 22, 'Print', 1)]),
          ],
        },
        {
          nodeName: 'Viewer Mode',
          type: 'MENUSUB',
          viewerMode: true,
          object: null,
          childsVector: [menu(base + 30, 'View', 2), menu(base + 31, 'Tools', 2)],
        },
      ],
    },
  ];
}

/** Role assignment that grants an application and all of the given items. */
export function grantEverything(application: ServletNode, children: ServletNode[]): RoleApplication {
  const root = {
    id: 'seed',
    label: '',
    nodeType: 'APPLICATION',
    rawNode: application,
    assigned: true,
    checked: true,
  } as PermissionNode;
  const checkAll = (nodes: PermissionNode[]) => {
    for (const node of nodes) {
      node.checked = true;
      checkAll(node.children ?? []);
    }
  };
  root.children = buildChildren(children, null, root);
  checkAll(root.children);
  return buildRoleApplications([root])[0];
}
