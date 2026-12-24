import { Icon } from '@/components/base/Icon';
import { Key, UserFilled } from '@/components/icons';
import { cx } from '@/utils/cx';

export type PanelName = 'roles' | 'permissions';

interface MobileTabsProps {
  active: PanelName;
  roleSelected: boolean;
  onChange: (panel: PanelName) => void;
}

/** Phones: bottom bar that switches between the two swipeable panels. */
export function MobileTabs({ active, roleSelected, onChange }: MobileTabsProps) {
  const tab = (panel: PanelName, label: string, icon: typeof Key, disabled = false) => (
    <button
      type="button"
      role="tab"
      aria-selected={active === panel}
      disabled={disabled}
      title={disabled ? 'Select a role first' : undefined}
      onClick={() => onChange(panel)}
      className={cx(
        'relative flex h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 border-0 bg-transparent transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40',
        active === panel ? 'text-primary' : 'text-fg-muted',
      )}
    >
      {active === panel && (
        <span className="absolute inset-x-8 top-0 h-0.5 rounded-full bg-primary" aria-hidden="true" />
      )}
      {panel === 'roles' ? (
        <Icon icon={icon} size={20} />
      ) : (
        <span className="relative">
          <Icon icon={icon} size={20} />
          {roleSelected && (
            <span
              aria-hidden="true"
              className="absolute -right-1.5 -top-0.5 size-2.5 rounded-full border-2 border-surface bg-danger"
            />
          )}
        </span>
      )}
      <span className="text-[11px] font-semibold">{label}</span>
    </button>
  );
  return (
    <nav
      role="tablist"
      aria-label="Role Based Security sections"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_3px_rgb(0_0_0/0.06)]"
    >
      {tab('roles', 'Roles', UserFilled)}
      {tab('permissions', 'Permissions', Key, !roleSelected)}
    </nav>
  );
}
