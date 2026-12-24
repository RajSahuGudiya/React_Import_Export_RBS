import type { ReactNode } from 'react';
import { Drawer } from '@/components/base/Drawer';
import { Icon } from '@/components/base/Icon';
import { Close, Setting } from '@/components/icons';
import { phaseClasses, usePresence } from '@/hooks/usePresence';
import { cx } from '@/utils/cx';
import { Badge } from './Badge';

interface ActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Name of the selected item; without one there is nothing to reopen the sheet for. */
  title: string;
  children: ReactNode;
}

/** Phones: bottom sheet with the actions of the selected item, and the button that reopens it. */
export function ActionSheet({ open, onOpenChange, title, children }: ActionSheetProps) {
  const trigger = usePresence(Boolean(title) && !open, 200);
  return (
    <>
      <Drawer open={open} onClose={() => onOpenChange(false)} label="Actions" className="ui-action-sheet">
        <div className="flex max-h-[60vh] flex-col">
          <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />
          <header className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2.5">
            <Icon icon={Setting} className="shrink-0 text-primary" />
            <span className="shrink-0 text-title font-semibold text-fg">Actions</span>
            <div className="flex w-0 min-w-0 grow items-center">
              {title && <Badge text={title} type="success" />}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => onOpenChange(false)}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-fg"
            >
              <Icon icon={Close} size={16} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {children}
          </div>
        </div>
      </Drawer>
      {trigger !== 'hidden' && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className={cx(
            'fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-primary px-4 py-2.5 font-semibold text-white shadow-pop active:scale-95',
            phaseClasses(trigger, { active: 'transition duration-200', hidden: 'translate-y-4 opacity-0' }),
          )}
        >
          <Icon icon={Setting} />
          Actions
        </button>
      )}
    </>
  );
}
