import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/base/Button';
import { Icon } from '@/components/base/Icon';
import { Tooltip } from '@/components/base/Tooltip';
import { VirtualList, type VirtualListHandle } from '@/components/base/VirtualList';
import { Ellipsis } from '@/components/common/Ellipsis';
import { EmptyState } from '@/components/common/EmptyState';
import { Avatar, Delete, RefreshRight } from '@/components/icons';
import { useElementSize } from '@/hooks/useElementSize';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useConfirmStore } from '@/store/confirmStore';
import { cx } from '@/utils/cx';
import type { Role } from './roleSecurityStore';

const HEADER_HEIGHT = 36;

interface RolesTableProps {
  roles: Role[];
  selectedName: string | undefined;
  onSelect: (role: Role) => void;
  onRefresh: (role: Role) => void;
  onDelete: (role: Role) => void;
}

/** Role list. A double-click selects on desktop, a tap on phones, Enter on the keyboard. */
export function RolesTable({ roles, selectedName, onSelect, onRefresh, onDelete }: RolesTableProps) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const isMobile = useIsMobile();
  // The tooltip must not stay open over the question its button asks
  const asking = useConfirmStore((state) => state.request !== null);
  const list = useRef<VirtualListHandle>(null);
  const [focusedName, setFocusedName] = useState<string | null>(null);
  const tabStop = roles.some((role) => role.name === focusedName) ? focusedName : roles[0]?.name;
  const rowHeight = isMobile ? 30 : 34;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter') return onSelect(roles[index]);
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: roles.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (!roles[target]) return;
    const table = event.currentTarget.closest('[role=table]');
    setFocusedName(roles[target].name);
    list.current?.scrollToRow(target);
    requestAnimationFrame(() =>
      table?.querySelector<HTMLElement>(`[aria-rowindex="${target + 2}"]`)?.focus(),
    );
  };

  const renderRow = (index: number, top: number) => {
    const role = roles[index];
    const selected = role.name === selectedName;
    return (
      <div
        key={role.name}
        role="row"
        aria-rowindex={index + 2}
        aria-selected={selected}
        tabIndex={role.name === tabStop ? 0 : -1}
        className={cx('el-table-v2__row group', selected && 'ui-row-selected')}
        style={{ position: 'absolute', left: 0, top, height: rowHeight, width: Math.max(0, width - 6) }}
        // The second press of a double-click would select the word under the cursor
        onMouseDown={(event) => event.detail > 1 && event.preventDefault()}
        onClick={() => isMobile && onSelect(role)}
        onDoubleClick={() => onSelect(role)}
        onFocus={() => setFocusedName(role.name)}
        onKeyDown={(event) => onKeyDown(event, index)}
      >
        <div className="el-table-v2__row-cell" role="cell" style={{ flex: '1 1 auto', width: 180 }}>
          <div className="flex w-full min-w-0 items-center gap-1.5">
            <Icon icon={Avatar} className="shrink-0 text-fg-subtle" />
            <Ellipsis text={role.label} className="flex-1" />
            <div
              className={cx(
                'shrink-0 items-center gap-2.5 pr-1',
                selected ? 'flex' : 'hidden group-hover:flex group-focus:flex',
              )}
              onDoubleClick={(event) => event.stopPropagation()}
            >
              {selected && (
                <Tooltip content="Refresh permissions" effect="light" disabled={isMobile || asking}>
                  {(trigger) => (
                    <Button
                      {...trigger}
                      link
                      type="primary"
                      size="default"
                      icon={RefreshRight}
                      className="ml-0 h-auto p-0"
                      aria-label="Refresh permissions"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRefresh(role);
                      }}
                    />
                  )}
                </Tooltip>
              )}
              <Tooltip content="Delete Role" effect="light" disabled={isMobile || asking}>
                {(trigger) => (
                  <Button
                    {...trigger}
                    link
                    type="danger"
                    size="small"
                    icon={Delete}
                    className="ml-0 h-auto p-0"
                    aria-label={`Delete role ${role.label}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(role);
                    }}
                  />
                )}
              </Tooltip>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div ref={ref} className="min-h-0 flex-1 overflow-hidden">
      <div className="el-table-v2 el-table-v2__root" style={{ height, width }}>
        <div
          role="table"
          aria-label="Roles"
          aria-rowcount={roles.length + 1}
          className="el-table-v2__table el-table-v2__main"
        >
          <VirtualList
            ref={list}
            role="rowgroup"
            className="el-table-v2__body"
            rowCount={roles.length}
            barInset={8}
            rowHeight={rowHeight}
            height={Math.max(0, height - HEADER_HEIGHT)}
            renderRow={renderRow}
          />
          <div
            role="rowgroup"
            className="el-table-v2__header-wrapper"
            style={{ width, height: HEADER_HEIGHT }}
          >
            <div
              className="el-table-v2__header"
              style={{ width: Math.max(0, width - 6), height: HEADER_HEIGHT }}
            >
              <div
                role="row"
                className="el-table-v2__header-row"
                style={{ width: '100%', height: HEADER_HEIGHT }}
              >
                <div
                  role="columnheader"
                  className="el-table-v2__header-cell"
                  style={{ flex: '1 1 auto', width: 180 }}
                >
                  <div className="el-table-v2__header-cell-text" title="Role Name">
                    Role Name
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {roles.length === 0 && (
          <div className="el-table-v2__empty" style={{ top: HEADER_HEIGHT, width }}>
            <EmptyState title="No roles found" compact />
          </div>
        )}
      </div>
    </div>
  );
}
