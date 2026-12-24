import { useEffect, useState, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { arrow, autoUpdate, flip, offset, shift, useFloating, type Placement } from '@floating-ui/react-dom';
import { useStackIndex } from '@/hooks/useModal';
import { transitionClasses, usePresence, type PresencePhase } from '@/hooks/usePresence';
import { cx } from '@/utils/cx';

export interface PopperProps extends HTMLAttributes<HTMLDivElement> {
  open: boolean;
  anchor: Element | null;
  placement: Placement;
  transition: 'el-zoom-in-top' | 'el-fade-in-linear';
  effect?: 'light' | 'dark';
  /** Receives the floating element, e.g. for useDismiss. */
  onElement?: (element: HTMLElement | null) => void;
  children: ReactNode;
}

/** Floating layer with an arrow, positioned next to `anchor`. Used by tooltip, popover, dropdown and select. */
export function Popper(props: PopperProps) {
  const phase = usePresence(props.open, props.transition === 'el-zoom-in-top' ? 300 : 200);
  return phase === 'hidden' ? null : createPortal(<PopperPanel {...props} phase={phase} />, document.body);
}

function PopperPanel({
  phase,
  open,
  anchor,
  placement,
  transition,
  effect = 'light',
  onElement,
  className,
  style,
  children,
  ...rest
}: PopperProps & { phase: PresencePhase }) {
  const [arrowElement, setArrowElement] = useState<HTMLElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const {
    floatingStyles,
    middlewareData,
    placement: actualPlacement,
  } = useFloating({
    placement,
    // left/top instead of transform, which the zoom transition uses
    transform: false,
    elements: { reference: anchor, floating: panel },
    middleware: [offset(12), flip(), shift({ padding: 5 }), arrow({ element: arrowElement, padding: 5 })],
    whileElementsMounted: autoUpdate,
  });
  useEffect(() => {
    onElement?.(panel);
    return () => onElement?.(null);
  }, [panel, onElement]);

  const { x, y } = middlewareData.arrow ?? {};
  return (
    <div
      {...rest}
      ref={setPanel}
      data-popper-placement={actualPlacement}
      className={cx(
        'el-popper',
        `is-${effect}`,
        'el-tooltip',
        className,
        transitionClasses(phase, transition),
      )}
      style={{ ...style, ...floatingStyles, zIndex: useStackIndex() }}
    >
      {children}
      <span
        ref={setArrowElement}
        className="el-popper__arrow"
        style={{ position: 'absolute', left: x, top: y }}
      />
    </div>
  );
}
