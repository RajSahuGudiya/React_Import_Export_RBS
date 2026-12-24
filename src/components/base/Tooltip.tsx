import { useEffect, useState, type ReactNode, type RefCallback } from 'react';
import type { Placement } from '@floating-ui/react-dom';
import { Popper } from './Popper';

export interface TooltipTrigger {
  ref: RefCallback<HTMLElement>;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

interface TooltipProps {
  content: string;
  placement?: Placement;
  /** Delay before it appears, ms */
  showAfter?: number;
  disabled?: boolean;
  effect?: 'light' | 'dark';
  /** Spread the given props on the element that has the tooltip. */
  children: (trigger: TooltipTrigger) => ReactNode;
}

export function Tooltip({
  content,
  placement = 'top',
  showAfter = 0,
  disabled = false,
  effect = 'dark',
  children,
}: TooltipProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [change, setChange] = useState<{ open: boolean; delay: number } | null>(null);
  // Disabling closes it for good: enabling again must not reopen it under a resting cursor
  if (disabled && (open || change)) {
    setOpen(false);
    setChange(null);
  }

  useEffect(() => {
    if (!change) return undefined;
    const timer = setTimeout(() => {
      setOpen(change.open);
      setChange(null);
    }, change.delay);
    return () => clearTimeout(timer);
  }, [change]);

  const enter = () => setChange({ open: true, delay: showAfter });
  const leave = () => setChange({ open: false, delay: 200 });

  return (
    <>
      {children({ ref: setAnchor, onMouseEnter: enter, onMouseLeave: leave })}
      <Popper
        open={open && !disabled}
        anchor={anchor}
        placement={placement}
        transition="el-fade-in-linear"
        effect={effect}
        role="tooltip"
        onMouseEnter={enter}
        onMouseLeave={leave}
      >
        <span>{content}</span>
      </Popper>
    </>
  );
}
