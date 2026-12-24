export interface TreeRow<T> {
  id: string;
  item: T;
  /** 1 for top-level rows */
  level: number;
  expandable: boolean;
  expanded: boolean;
}

interface TreeReaders<T> {
  childrenOf: (item: T) => T[] | null;
  isExpanded: (item: T) => boolean;
  /** Defaults to "has children". */
  isExpandable?: (item: T) => boolean;
  isVisible?: (item: T) => boolean;
}

/** The visible rows of a tree, top to bottom. */
export function flattenTree<T extends { id: string }>(
  items: T[],
  read: TreeReaders<T>,
  level = 1,
): TreeRow<T>[] {
  const rows: TreeRow<T>[] = [];
  const visit = (list: T[], depth: number) => {
    for (const item of list) {
      if (read.isVisible && !read.isVisible(item)) continue;
      const children = read.childrenOf(item) ?? [];
      const expandable = read.isExpandable ? read.isExpandable(item) : children.length > 0;
      const expanded = expandable && children.length > 0 && read.isExpanded(item);
      rows.push({ id: item.id, item, level: depth, expandable, expanded });
      if (expanded) visit(children, depth + 1);
    }
  };
  visit(items, level);
  return rows;
}
