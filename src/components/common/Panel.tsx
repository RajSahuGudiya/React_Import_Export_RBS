import type { ReactNode } from 'react';
import { Icon } from '@/components/base/Icon';
import type { IconComponent } from '@/components/icons';
import { cx } from '@/utils/cx';

interface PanelProps {
  title: string;
  icon: IconComponent;
  /** Turns the title into a button. */
  onTitleClick?: () => void;
  titleHint?: string;
  /** Next to the title; truncates instead of widening the header. */
  titleExtra?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  /** False when the body manages its own scrolling. */
  scroll?: boolean;
  bodyClassName?: string;
  children: ReactNode;
}

const TITLE_CLASS =
  'inline-flex shrink-0 items-center gap-1.5 rounded-control bg-transparent text-title font-semibold text-fg';

/** Card-style panel used for every main pane. */
export function Panel({
  title,
  icon,
  onTitleClick,
  titleHint,
  titleExtra,
  actions,
  footer,
  scroll = true,
  bodyClassName = 'p-1',
  children,
}: PanelProps) {
  const titleContent = (
    <>
      <Icon icon={icon} className="text-primary" />
      <span className="whitespace-nowrap">{title}</span>
    </>
  );
  return (
    <section
      aria-label={title}
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card"
    >
      {/* When the header runs out of room the actions wrap onto a second row; the title is never squeezed */}
      <header className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-3 py-1.5">
        <div className="flex min-w-min flex-1 items-center gap-2">
          {onTitleClick ? (
            <button
              type="button"
              title={titleHint}
              onClick={onTitleClick}
              className={cx(
                TITLE_CLASS,
                'cursor-pointer border-0 p-0 transition-colors hover:text-primary hover:underline',
              )}
            >
              {titleContent}
            </button>
          ) : (
            <span className={TITLE_CLASS}>{titleContent}</span>
          )}
          {titleExtra && <div className="flex w-0 min-w-0 grow items-center">{titleExtra}</div>}
        </div>
        {actions && <div className="flex min-w-0 items-center gap-2 max-md:w-full">{actions}</div>}
      </header>
      <div
        className={cx(
          'flex min-h-0 flex-1 flex-col',
          scroll ? 'overflow-auto' : 'overflow-hidden',
          bodyClassName,
        )}
      >
        {children}
      </div>
      {footer && (
        <footer className="flex min-h-8 items-center gap-2 border-t border-line bg-surface-muted px-3 py-1 text-fg-muted">
          {footer}
        </footer>
      )}
    </section>
  );
}
