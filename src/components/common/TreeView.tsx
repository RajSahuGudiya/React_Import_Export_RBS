import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { VirtualList, type VirtualListHandle } from '@/components/base/VirtualList';
import { Icon } from '@/components/base/Icon';
import { CaretRight } from '@/components/icons';
import { useElementSize } from '@/hooks/useElementSize';
import { cx } from '@/utils/cx';
import type { TreeRow } from '@/utils/flattenTree';
import { EmptyState } from './EmptyState';

/** Matches --ui-tree-row-height. */
const ROW_HEIGHT = 28;

interface TreeViewProps<T> {
  label: string;
  rows: TreeRow<T>[];
  indent: number;
  scrollbar: 'overlay' | 'native';
  /** Highlighted row */
  currentId?: string | null;
  emptyText: string;
  renderLabel: (row: TreeRow<T>) => ReactNode;
  /** Arrow clicked, or a row that can be opened was clicked. */
  onToggle: (row: TreeRow<T>) => void;
  onSelect?: (row: TreeRow<T>) => void;
  /** Shows checkboxes. */
  checkbox?: {
    isChecked: (row: TreeRow<T>) => boolean;
    onChange: (row: TreeRow<T>, checked: boolean) => void;
    label: (row: TreeRow<T>) => string;
  };
}

/** Virtualized tree. The owner keeps the data and the expanded rows and passes the visible rows. */
export function TreeView<T>({
  label,
  rows,
  indent,
  scrollbar,
  currentId,
  emptyText,
  renderLabel,
  onToggle,
  onSelect,
  checkbox,
}: TreeViewProps<T>) {
  const { ref: containerRef, height } = useElementSize<HTMLDivElement>();
  const list = useRef<VirtualListHandle>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  // Exactly one row can be reached with Tab
  const tabStop = rows.some((row) => row.id === focusedId) ? focusedId : rows[0]?.id;

  const activate = (row: TreeRow<T>) => {
    onSelect?.(row);
    if (row.expandable) onToggle(row);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    if (event.target !== event.currentTarget) return;
    const row = rows[index];
    const focusRow = (target: number) => {
      if (!rows[target]) return;
      const tree = event.currentTarget.closest('[role=tree]');
      const { id } = rows[target];
      setFocusedId(id);
      list.current?.scrollToRow(target);
      // The row may only be rendered after scrolling
      requestAnimationFrame(() =>
        tree?.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"]`)?.focus(),
      );
    };
    const parentIndex = () =>
      rows.findLastIndex((entry, position) => position < index && entry.level < row.level);
    const commands: Record<string, () => void> = {
      ArrowDown: () => focusRow(index + 1),
      ArrowUp: () => focusRow(index - 1),
      Home: () => focusRow(0),
      End: () => focusRow(rows.length - 1),
      ArrowRight: () =>
        row.expandable && !row.expanded ? onToggle(row) : row.expanded && focusRow(index + 1),
      ArrowLeft: () => (row.expanded ? onToggle(row) : focusRow(parentIndex())),
      Enter: () => activate(row),
      ' ': () => (checkbox ? checkbox.onChange(row, !checkbox.isChecked(row)) : activate(row)),
    };
    const command = commands[event.key];
    if (!command) return;
    event.preventDefault();
    command();
  };

  const renderRow = (index: number, top: number) => {
    const row = rows[index];
    const checked = checkbox?.isChecked(row);
    return (
      <div
        key={row.id}
        role="treeitem"
        data-key={row.id}
        tabIndex={row.id === tabStop ? 0 : -1}
        aria-level={row.level}
        aria-expanded={row.expandable ? row.expanded : undefined}
        aria-selected={row.id === currentId}
        aria-checked={checked}
        className={cx(
          'el-tree-node is-focusable',
          row.expanded && 'is-expanded',
          row.id === currentId && 'is-current',
          checked && 'is-checked',
        )}
        style={{ position: 'absolute', left: 0, top, height: ROW_HEIGHT, width: '100%' }}
        onFocus={() => setFocusedId(row.id)}
        onKeyDown={(event) => onKeyDown(event, index)}
        onClick={() => activate(row)}
        onContextMenu={(event) => {
          if (!onSelect) return;
          event.preventDefault();
          onSelect(row);
        }}
      >
        <div
          className="el-tree-node__content"
          style={{ paddingLeft: (row.level - 1) * indent, height: ROW_HEIGHT }}
        >
          <Icon
            icon={CaretRight}
            className={cx(
              'el-tree-node__expand-icon',
              !row.expandable && 'is-leaf',
              row.expanded && 'expanded',
            )}
            onClick={(event) => {
              event.stopPropagation();
              if (row.expandable) onToggle(row);
            }}
          />
          {checkbox && (
            <label
              className={cx('el-checkbox', checked && 'is-checked')}
              onClick={(event) => event.stopPropagation()}
            >
              <span className={cx('el-checkbox__input', checked && 'is-checked')}>
                <input
                  type="checkbox"
                  className="el-checkbox__original"
                  tabIndex={-1}
                  aria-label={checkbox.label(row)}
                  checked={checked}
                  onChange={(event) => checkbox.onChange(row, event.target.checked)}
                />
                <span className="el-checkbox__inner" />
              </span>
            </label>
          )}
          {renderLabel(row)}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className={cx('min-h-0 flex-1 overflow-hidden', scrollbar === 'overlay' && 'ui-virtual-tree')}
    >
      <div
        role="tree"
        aria-label={label}
        className={cx('el-tree', currentId !== undefined && 'el-tree--highlight-current')}
      >
        {rows.length === 0 ? (
          <EmptyState title={emptyText} compact />
        ) : (
          <VirtualList
            ref={list}
            rowCount={rows.length}
            rowHeight={ROW_HEIGHT}
            height={height}
            scrollbar={scrollbar}
            windowClassName="el-tree-virtual-list"
            renderRow={renderRow}
          />
        )}
      </div>
    </div>
  );
}
