import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Close, WarningFilled } from '@/components/icons';
import { useModal, useStackIndex } from '@/hooks/useModal';
import { useRetained } from '@/hooks/useRetained';
import { transitionClasses, usePresence, type PresencePhase } from '@/hooks/usePresence';
import { useConfirmStore } from '@/store/confirmStore';
import { cx } from '@/utils/cx';
import { Button } from './Button';
import { Icon } from './Icon';

interface MessageBoxProps {
  open: boolean;
  title: string;
  /** Accessible name when there is no visible title. */
  label?: string;
  warning?: boolean;
  confirmText: string;
  /** Omit for a message without a choice. */
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
  children: ReactNode;
}

export function MessageBox(props: MessageBoxProps) {
  const phase = usePresence(props.open, 300);
  return phase === 'hidden'
    ? null
    : createPortal(<MessageBoxPanel {...props} phase={phase} />, document.body);
}

function MessageBoxPanel({
  phase,
  title,
  label,
  warning,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  className,
  children,
}: MessageBoxProps & { phase: PresencePhase }) {
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  useModal(panel);
  return (
    <div
      className={cx('el-overlay is-message-box', transitionClasses(phase, 'fade-in-linear'))}
      style={{ zIndex: useStackIndex() }}
    >
      <div role="dialog" aria-modal="true" aria-label={title || label} className="el-overlay-message-box">
        <div ref={setPanel} tabIndex={-1} className={cx('el-message-box', className)}>
          <div className="el-message-box__header show-close">
            <div className="el-message-box__title">
              <span>{title}</span>
            </div>
            <button
              type="button"
              aria-label="Close this dialog"
              className="el-message-box__headerbtn"
              onClick={onCancel}
            >
              <Icon icon={Close} className="el-message-box__close" />
            </button>
          </div>
          <div className="el-message-box__content">
            <div className="el-message-box__container">
              {warning && (
                <Icon icon={WarningFilled} className="el-message-box__status el-message-box-icon--warning" />
              )}
              <div className="el-message-box__message">{children}</div>
            </div>
          </div>
          <div className="el-message-box__btns">
            {cancelText && <Button onClick={onCancel}>{cancelText}</Button>}
            <Button type="primary" autoFocus onClick={onConfirm}>
              {confirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shows the questions asked with confirmAction(). Rendered once, in the layout. */
export function ConfirmHost() {
  const { request, answer } = useConfirmStore();
  const shown = useRetained(request);
  return (
    <MessageBox
      open={Boolean(request)}
      title={shown?.title ?? ''}
      warning
      confirmText={shown?.confirmText ?? ''}
      cancelText="Cancel"
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
    >
      <p>{shown?.message}</p>
    </MessageBox>
  );
}
