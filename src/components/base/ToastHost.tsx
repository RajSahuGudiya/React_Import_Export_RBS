import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleCloseFilled, InfoFilled, SuccessFilled, WarningFilled } from '@/components/icons';
import { useStackIndex } from '@/hooks/useModal';
import { transitionClasses, usePresence } from '@/hooks/usePresence';
import { useToastStore, type Toast } from '@/store/toastStore';
import { cx } from '@/utils/cx';
import { Icon } from './Icon';

const GAP = 16;
const ICONS = { success: SuccessFilled, info: InfoFilled, warning: WarningFilled, error: CircleCloseFilled };

/** Shows the messages sent with toast.*(), stacked at the top. Rendered once, in the layout. */
export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const onHeight = (id: number, height: number) => setHeights((current) => ({ ...current, [id]: height }));
  const tops = toasts.map((_, index) =>
    toasts.slice(0, index).reduce((top, toast) => top + (heights[toast.id] ?? 0) + GAP, GAP),
  );
  return createPortal(
    toasts.map((toast, index) => (
      <ToastMessage key={toast.id} toast={toast} top={tops[index]} onHeight={onHeight} />
    )),
    document.body,
  );
}

function ToastMessage({
  toast,
  top,
  onHeight,
}: {
  toast: Toast;
  top: number;
  onHeight: (id: number, height: number) => void;
}) {
  const remove = useToastStore((state) => state.remove);
  const [open, setOpen] = useState(true);
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const phase = usePresence(open, 300, () => remove(toast.id));
  const zIndex = useStackIndex();

  useLayoutEffect(() => {
    onHeight(toast.id, ref.current?.offsetHeight ?? 0);
    // Measured once: the text of a toast never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hovered) return undefined;
    const timer = setTimeout(() => setOpen(false), toast.duration);
    return () => clearTimeout(timer);
  }, [hovered, toast.duration]);

  if (phase === 'hidden') return null;
  return (
    <div
      ref={ref}
      role="alert"
      style={{ top, zIndex }}
      className={cx(
        `el-message el-message--${toast.type} is-center`,
        transitionClasses(phase, 'el-message-fade'),
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Icon icon={ICONS[toast.type]} className={`el-message__icon el-message-icon--${toast.type}`} />
      <p className="el-message__content">{toast.text}</p>
    </div>
  );
}
