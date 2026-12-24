import { useState } from 'react';
import { Tooltip } from '@/components/base/Tooltip';
import { cx } from '@/utils/cx';

/** Single-line text that truncates with "…" and shows the full text in a tooltip only when cut off. */
export function Ellipsis({ text, className }: { text: string; className?: string }) {
  const [overflowing, setOverflowing] = useState(false);
  return (
    <Tooltip content={text} showAfter={400} disabled={!overflowing} effect="light">
      {({ ref, onMouseEnter, onMouseLeave }) => (
        <span
          ref={ref}
          className={cx('block min-w-0 truncate', className)}
          onMouseLeave={onMouseLeave}
          onMouseEnter={({ currentTarget }) => {
            const cutOff = currentTarget.scrollWidth > currentTarget.clientWidth;
            setOverflowing(cutOff);
            if (cutOff) onMouseEnter();
          }}
        >
          {text}
        </span>
      )}
    </Tooltip>
  );
}
