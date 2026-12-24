import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '@/components/base/Button';
import { Icon } from '@/components/base/Icon';
import { Panel } from '@/components/common/Panel';
import { SearchInput } from '@/components/common/SearchInput';
import { Plus, RefreshLeft, UserFilled } from '@/components/icons';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { phaseClasses, usePresence } from '@/hooks/usePresence';
import { rbsLog } from '@/logging';
import { confirmAction } from '@/store/confirmStore';
import { toast } from '@/store/toastStore';
import { cx } from '@/utils/cx';
import { createSearchMatcher } from '@/utils/searchFilter';
import { getUsername } from '@/utils/urlParams';
import { AddRoleDialog } from './AddRoleDialog';
import { MobileTabs, type PanelName } from './MobileTabs';
import { PermissionsPanel } from './PermissionsPanel';
import { RolesTable } from './RolesTable';
import { useRoleSecurityStore, type Role } from './roleSecurityStore';

const isTextField = (target: EventTarget) =>
  target instanceof Element && target.matches('input:not([type=checkbox]), textarea');

/** /role-based-security: roles on the left, the permissions of the selected role on the right. */
export function RoleSecurityPage() {
  const username = getUsername(useLocation().search);
  const {
    roles,
    selected,
    open,
    close,
    addRole,
    selectRole,
    removeRole,
    loadPermissions,
    clearSelection,
    isBusySaving,
  } = useRoleSecurityStore();
  const isMobile = useIsMobile();
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  /** Remounts the permissions panel, which also empties its search box. */
  const [selectionCount, setSelectionCount] = useState(0);

  useEffect(() => {
    rbsLog.info('ROLE SECURITY VIEW LOADED', { username });
    void open(username);
    return close;
  }, [username, open, close]);

  const filteredRoles = useMemo(() => {
    if (!search) return roles;
    const matches = createSearchMatcher(search);
    return roles.filter((role) => matches(role.label) || matches(role.description));
  }, [roles, search]);

  // ─── Phones: swipeable panels ──────────────────────────────────────────────
  const panels = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [panel, setPanel] = useState<PanelName>('roles');
  const [typing, setTyping] = useState(false);
  const addButton = usePresence(isMobile && panel === 'roles' && !typing, 200);
  useEffect(() => () => clearTimeout(scrollTimer.current), []);

  const findPanel = (name: PanelName) => panels.current?.querySelector<HTMLElement>(`[data-panel="${name}"]`);
  const showPanel = (name: PanelName) => {
    setPanel(name);
    panels.current?.scrollTo({ left: findPanel(name)?.offsetLeft ?? 0, behavior: 'smooth' });
  };
  const handleScroll = () => {
    if (!isMobile) return;
    clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const container = panels.current;
      const permissions = findPanel('permissions');
      if (!container || !permissions) return;
      const middle = container.scrollLeft + container.clientWidth / 2;
      setPanel(middle >= permissions.offsetLeft ? 'permissions' : 'roles');
    }, 80);
  };

  // ─── Roles ─────────────────────────────────────────────────────────────────
  const clearRole = () => {
    clearSelection();
    setSelectionCount((count) => count + 1);
    if (isMobile) setPanel('roles');
  };
  const handleSearch = (text: string) => {
    setSearch(text);
    if (selected && !useRoleSecurityStore.getState().saving) clearRole();
  };
  const handleSelect = async (role: Role) => {
    await selectRole(role);
    if (isMobile && useRoleSecurityStore.getState().selected?.name === role.name) showPanel('permissions');
  };
  const handleDelete = async (role: Role) => {
    if (isBusySaving()) return;
    const confirmed = await confirmAction({
      title: 'Confirm Delete',
      message: `Are you sure you want to delete role "${role.label}"?`,
      confirmText: 'Delete',
    });
    if (!confirmed) return;
    await removeRole(role);
    if (!useRoleSecurityStore.getState().selected && isMobile) setPanel('roles');
  };
  const handleRefresh = async (role: Role) => {
    if (isBusySaving()) return;
    const confirmed = await confirmAction({
      title: 'Confirm Refresh',
      message: 'Reload permissions from the server? Unsaved changes will be lost.',
      confirmText: 'Refresh',
    });
    if (!confirmed) return;
    rbsLog.action('ROLE PERMISSIONS REFRESHED', { role: role.name, username });
    await loadPermissions(role);
  };
  const handleReset = async () => {
    if (isBusySaving()) return;
    const confirmed = await confirmAction({
      title: 'Confirm Reset',
      message: 'Clear current role selection and permissions?',
      confirmText: 'Reset',
    });
    if (!confirmed) return;
    clearRole();
    setSearch('');
    setSearchText('');
    toast.success('Reset complete');
    rbsLog.action('ROLE SECURITY RESET', { username });
  };

  const panelClass = cx(
    'flex min-h-0 min-w-0 flex-col',
    isMobile && 'shrink-0 basis-full snap-start snap-always',
  );
  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onFocus={(event) => setTyping(isTextField(event.target))}
      onBlur={() => setTyping(false)}
    >
      <div
        ref={panels}
        onScroll={handleScroll}
        className={
          isMobile
            ? 'relative flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
            : 'grid min-h-0 flex-1 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-1'
        }
      >
        <div data-panel="roles" className={panelClass}>
          <Panel
            title="Available Roles"
            icon={UserFilled}
            scroll={false}
            bodyClassName="p-0"
            actions={
              <>
                {!isMobile && (
                  <Button type="primary" size="small" icon={Plus} onClick={() => setAddOpen(true)}>
                    Add Role
                  </Button>
                )}
                {selected && (
                  <Button
                    type="warning"
                    size="small"
                    className="ml-0"
                    icon={RefreshLeft}
                    onClick={() => void handleReset()}
                  >
                    Reset
                  </Button>
                )}
                <SearchInput
                  label="Search roles"
                  value={searchText}
                  onValueChange={setSearchText}
                  onSearch={handleSearch}
                  onClear={() => handleSearch('')}
                />
              </>
            }
            footer={
              <>
                Roles: {filteredRoles.length} / {roles.length}
              </>
            }
          >
            <RolesTable
              roles={filteredRoles}
              selectedName={selected?.name}
              onSelect={(role) => void handleSelect(role)}
              onRefresh={(role) => void handleRefresh(role)}
              onDelete={(role) => void handleDelete(role)}
            />
          </Panel>
        </div>
        <div data-panel="permissions" className={panelClass}>
          <PermissionsPanel key={selectionCount} />
        </div>
      </div>

      {isMobile && <MobileTabs active={panel} roleSelected={selected !== null} onChange={showPanel} />}
      {addButton !== 'hidden' && (
        <button
          type="button"
          aria-label="Add Role"
          title="Add Role"
          onClick={() => setAddOpen(true)}
          className={cx(
            'fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] right-4 z-20 grid size-14 cursor-pointer place-items-center rounded-full border-0 bg-primary text-white shadow-pop transition-transform active:scale-95',
            phaseClasses(addButton, { active: 'transition duration-200', hidden: 'scale-75 opacity-0' }),
          )}
        >
          <Icon icon={Plus} size={24} />
        </button>
      )}
      <AddRoleDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={addRole} />
    </div>
  );
}
