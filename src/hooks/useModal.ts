import { useEffect, useState } from 'react';

let topIndex = 2000;
/** Stacking order: whatever opens last is on top. */
export const useStackIndex = (): number => useState(() => ++topIndex)[0];

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

let openModals = 0;

/** Modal behaviour for a mounted dialog: page scroll lock, focus kept inside, focus restored on close. */
export function useModal(container: HTMLElement | null, onEscape?: () => void): void {
  useEffect(() => {
    if (!container) return undefined;
    const previous = document.activeElement;
    if (!container.contains(previous)) container.focus({ preventScroll: true });
    if (openModals++ === 0) document.body.classList.add('el-popup-parent--hidden');
    return () => {
      if (--openModals === 0) document.body.classList.remove('el-popup-parent--hidden');
      // Not when the user already moved on during the close animation
      const active = document.activeElement;
      if (active !== document.body && !container.contains(active)) return;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [container]);

  useEffect(() => {
    if (!container) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onEscape?.();
      if (event.key !== 'Tab') return;
      const items = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return event.preventDefault();
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      const active = document.activeElement;
      if (active === edge || active === container) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    container.addEventListener('keydown', onKeyDown);
    return () => container.removeEventListener('keydown', onKeyDown);
  }, [container, onEscape]);
}
