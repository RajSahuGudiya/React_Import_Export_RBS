import { expect, test } from 'vitest';
import { attachChildren, filterTree, setChecked } from '@/pages/roleSecurity/permissionTree';
import type { RoleApplication } from '@/types/servlet';
import {
  buildChildren,
  buildRoleApplications,
  buildRoleAssignments,
  buildTopTree,
} from '@/utils/roleSecurityTree';

const applications = [
  { nodeName: 'Alpha', application: true, object: { APPLICATION_ID: 1, APPLICATION_NAME: 'Alpha' } },
  { nodeName: 'Beta', application: true, object: { APPLICATION_ID: 2, APPLICATION_NAME: 'Beta' } },
];
const inside = [
  {
    nodeName: 'Orders',
    workflowType: true,
    object: { WORKFLOW_TYPE_ID: 5 },
    childsVector: [
      { nodeName: 'Draft', workflowState: true, object: { STATE_ID: 6 } },
      { nodeName: 'Done', workflowState: true, object: { STATE_ID: 7 } },
    ],
  },
  { nodeName: 'Codes', customSet: true, object: { CUSTOM_SET_ID: 8 } },
];

/** A role that has Alpha itself, but nothing inside it. */
const alphaOnly = () => {
  const assignments = buildRoleAssignments([{ APPLICATION_ID: 1 }] as RoleApplication[]);
  const tree = buildTopTree(applications, assignments);
  const [alpha] = tree;
  attachChildren(alpha, buildChildren(inside, assignments.get('1') ?? null, alpha));
  const [orders, codes] = alpha.children ?? [];
  return { tree, alpha, orders, codes };
};

test('a role with only the application keeps it when its contents load (Vue unchecked it)', () => {
  const { tree, alpha } = alphaOnly();
  expect(alpha.checked).toBe(true);
  expect(buildRoleApplications(tree).map((entry) => entry.APPLICATION_NAME)).toEqual(['Alpha']);
});

test('checking a row checks everything below it; a parent follows its children', () => {
  const { alpha, orders, codes } = alphaOnly();
  setChecked(orders, true);
  expect(orders.children?.map((state) => state.checked)).toEqual([true, true]);
  setChecked(orders.children![0], false);
  expect([orders.checked, alpha.checked]).toEqual([true, true]);
  setChecked(orders.children![1], false);
  expect([orders.checked, alpha.checked, codes.checked]).toEqual([false, false, false]);
});

test('contents that load after the user decided an application follow that decision', () => {
  const [, beta] = buildTopTree(applications, new Map());
  setChecked(beta, true);
  attachChildren(beta, buildChildren(inside, null, beta));
  expect(beta.children?.every((child) => child.checked)).toBe(true);
});

test('the filter keeps parents of a match, everything below a match, and ignores unopened rows', () => {
  const { tree, alpha, orders, codes } = alphaOnly();
  filterTree(tree, 'draft');
  expect(tree.map((node) => node.visible)).toEqual([false, false]);

  alpha.opened = true;
  orders.opened = true;
  filterTree(tree, 'draft');
  expect([alpha.visible, orders.visible, codes.visible]).toEqual([true, true, false]);
  expect(orders.children?.map((state) => state.visible)).toEqual([true, false]);
  filterTree(tree, 'orders');
  expect(orders.children?.every((state) => state.visible)).toBe(true);
  filterTree(tree, '');
  expect([codes.visible, tree[1].visible]).toEqual([true, true]);
});
