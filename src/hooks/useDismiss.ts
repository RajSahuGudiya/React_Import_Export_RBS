import { useEffect, useEffectEvent } from 'react';

/** Calls `onDismiss` for Escape or a press outside the given elements while `open`. */
export function useDismiss(
  open: boolean,
  elements: (Element | null)[],
  onDismiss: (reason: 'escape' | 'outside') => void,
): void {
  const onPointerDown = useEffectEvent((event: PointerEvent) => {
    if (!elements.some((element) => element?.contains(event.target as Node))) onDismiss('outside');
  });
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') onDismiss('escape');
  });
  useEffect(() => {
    if (!open) return undefined;
    const pointer = (event: PointerEvent) => onPointerDown(event);
    const key = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
}
