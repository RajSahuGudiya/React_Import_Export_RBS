import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useModal, useStackIndex } from '@/hooks/useModal';
import { transitionClasses, usePresence, type PresencePhase } from '@/hooks/usePresence';
import { cx } from '@/utils/cx';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}

/** Bottom sheet. Closes on Escape and when the backdrop is pressed. */
export function Drawer(props: DrawerProps) {
  const phase = usePresence(props.open, 300);
  return phase === 'hidden' ? null : createPortal(<DrawerPanel {...props} phase={phase} />, document.body);
}

function DrawerPanel({ phase, onClose, label, className, children }: DrawerProps & { phase: PresencePhase }) {
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  useModal(panel, onClose);
  return (
    <div
      className={cx('el-overlay is-drawer', transitionClasses(phase, 'el-drawer-fade'))}
      style={{ zIndex: useStackIndex() }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={setPanel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cx('el-drawer btt', phase !== 'enter-from' && phase !== 'leave-to' && 'open', className)}
      >
        <div className="el-drawer__body">{children}</div>
      </div>
    </div>
  );
}
