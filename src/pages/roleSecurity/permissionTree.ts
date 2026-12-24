import type { PermissionNode } from '@/utils/roleSecurityTree';
import { createSearchMatcher } from '@/utils/searchFilter';

/** Checkbox and filter rules of the permissions tree. They change the nodes in place. */

function setSubtree(nodes: PermissionNode[] | null, checked: boolean): void {
  for (const node of nodes ?? []) {
    node.checked = checked;
    node.touched = true;
    setSubtree(node.children, checked);
  }
}

/** User changed a checkbox: everything below follows, and a parent is checked while any child is. */
export function setChecked(node: PermissionNode, checked: boolean): void {
  node.checked = checked;
  node.touched = true;
  setSubtree(node.children, checked);
  for (let parent = node.parent; parent; parent = parent.parent) {
    parent.checked = parent.children?.some((child) => child.checked) ?? false;
    parent.touched = true;
  }
}

/**
 * Puts loaded children into an application. If the user already decided the application's checkbox,
 * the children follow it; otherwise they show what the role has. The application itself is never
 * unchecked by this: a role can have an application without anything inside it.
 */
export function attachChildren(application: PermissionNode, children: PermissionNode[]): void {
  application.children = children;
  application.isLeaf = children.length === 0;
  if (application.touched) setSubtree(children, application.checked);
}

/** Shows rows that match, lie below a match or contain one. Only rows that have been opened are searched. */
export function filterTree(tree: PermissionNode[], term: string): void {
  const matches = createSearchMatcher(term);
  const visit = (node: PermissionNode, parentMatches: boolean): boolean => {
    const matched = parentMatches || matches(node.label);
    const children = node.opened ? (node.children ?? []) : [];
    const childVisible = children.map((child) => visit(child, matched)).some(Boolean);
    node.visible = matched || childVisible;
    if (term && node.visible && children.length) node.expanded = true;
    return node.visible;
  };
  tree.forEach((node) => visit(node, false));
}
