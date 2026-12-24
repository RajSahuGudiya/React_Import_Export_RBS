import { useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Close } from '@/components/icons';
import { useModal, useStackIndex } from '@/hooks/useModal';
import { transitionClasses, usePresence, type PresencePhase } from '@/hooks/usePresence';
import { cx } from '@/utils/cx';
import { Icon } from './Icon';

export interface DialogProps {
  open: boolean;
  /** The X was clicked. Dialogs close only through their buttons: not on Escape or an outside click. */
  onClose: () => void;
  /** The close animation has finished. */
  onClosed?: () => void;
  title?: string;
  /** Replaces the title text. */
  header?: ReactNode;
  footer?: ReactNode;
  width: string;
  className?: string;
  showClose?: boolean;
  children: ReactNode;
}

export function Dialog({ onClosed, ...props }: DialogProps) {
  const phase = usePresence(props.open, 300, onClosed);
  return phase === 'hidden' ? null : createPortal(<DialogPanel {...props} phase={phase} />, document.body);
}

function DialogPanel({
  phase,
  onClose,
  title,
  header,
  footer,
  width,
  className,
  showClose = true,
  children,
}: Omit<DialogProps, 'onClosed'> & { phase: PresencePhase }) {
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const id = useId();
  useModal(panel);
  return (
    <div
      className={cx('el-overlay el-modal-dialog', transitionClasses(phase, 'dialog-fade'))}
      style={{ zIndex: useStackIndex() }}
    >
      <div
        className="el-overlay-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
      >
        <div
          ref={setPanel}
          tabIndex={-1}
          className={cx('el-dialog', className)}
          style={{ '--el-dialog-width': width } as React.CSSProperties}
        >
          <header className={cx('el-dialog__header', showClose && 'show-close')}>
            {header ? (
              <div id={`${id}-title`}>{header}</div>
            ) : (
              <span id={`${id}-title`} role="heading" aria-level={2} className="el-dialog__title">
                {title}
              </span>
            )}
            {showClose && (
              <button
                type="button"
                aria-label="Close this dialog"
                className="el-dialog__headerbtn"
                onClick={onClose}
              >
                <Icon icon={Close} className="el-dialog__close" />
              </button>
            )}
          </header>
          <div id={`${id}-body`} className="el-dialog__body">
            {children}
          </div>
          {footer && <footer className="el-dialog__footer">{footer}</footer>}
        </div>
      </div>
    </div>
  );
}
