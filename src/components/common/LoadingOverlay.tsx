import { phaseClasses, usePresence } from '@/hooks/usePresence';
import { useLoadingStore } from '@/store/loadingStore';
import { cx } from '@/utils/cx';
import { Spinner } from './Spinner';

/** Full-screen loading indicator. Not selectable: a double-tap may land on it. */
export function LoadingOverlay() {
  const { count, message } = useLoadingStore();
  const phase = usePresence(count > 0, 200);
  if (phase === 'hidden') return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'fixed inset-0 z-[9999] grid select-none place-items-center bg-canvas/30 [-webkit-touch-callout:none]',
        phaseClasses(phase, { active: 'transition-opacity duration-200', hidden: 'opacity-0' }),
      )}
    >
      <div className="flex items-center gap-3 rounded-card border border-line bg-surface px-5 py-3.5 shadow-pop">
        <Spinner size={22} />
        <span className="font-medium text-fg">{message}</span>
      </div>
    </div>
  );
}
