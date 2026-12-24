import {
  useImperativeHandle,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx } from '@/utils/cx';

const OVERSCAN = 4;
const BAR_OFFSET = 2;

export interface VirtualListHandle {
  scrollToRow: (index: number) => void;
}

interface VirtualListProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<VirtualListHandle>;
  rowCount: number;
  rowHeight: number;
  /** Visible height in px; nothing is rendered until it is known. */
  height: number;
  windowClassName?: string;
  /** "overlay" draws the slim 6px bar over the rows; "native" keeps the browser's. */
  scrollbar?: 'overlay' | 'native';
  /** How much shorter than the list the overlay bar is, in px. */
  barInset?: number;
  renderRow: (index: number, top: number) => ReactNode;
}

/** Fixed-height rows; only those in view are rendered. */
export function VirtualList({
  ref,
  rowCount,
  rowHeight,
  height,
  windowClassName,
  scrollbar = 'overlay',
  barInset = BAR_OFFSET,
  renderRow,
  className,
  ...rest
}: VirtualListProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [scrolledTo, setScrolledTo] = useState(0);
  const total = rowCount * rowHeight;
  // The list can get shorter than where it was scrolled to
  const scrollTop = Math.min(scrolledTo, Math.max(0, total - height));

  const scrollTo = (top: number) => {
    if (viewport.current) viewport.current.scrollTop = top;
    setScrolledTo(top);
  };
  useImperativeHandle(ref, () => ({
    scrollToRow: (index) => {
      const top = index * rowHeight;
      if (top < scrollTop) scrollTo(top);
      else if (top + rowHeight > scrollTop + height) scrollTo(top + rowHeight - height);
    },
  }));

  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN);
  const last = Math.min(rowCount, Math.ceil((scrollTop + height) / rowHeight) + OVERSCAN);
  const rows =
    height > 0 ? Array.from({ length: Math.max(0, last - first) }, (_, index) => first + index) : [];

  return (
    <div {...rest} className={cx('el-vl__wrapper always-on', className)}>
      <div
        ref={viewport}
        className={cx(scrollbar === 'overlay' && 'el-vl__window', windowClassName)}
        style={{
          position: 'relative',
          overflowX: 'hidden',
          overflowY: scrollbar === 'overlay' ? 'scroll' : 'auto',
          willChange: scrollbar === 'overlay' ? 'transform' : undefined,
          height,
        }}
        onScroll={(event) => setScrolledTo(event.currentTarget.scrollTop)}
      >
        <div style={{ height: total, width: '100%' }} role="presentation">
          {rows.map((index) => renderRow(index, index * rowHeight))}
        </div>
      </div>
      {scrollbar === 'overlay' && (
        <Scrollbar
          height={height}
          track={height - barInset}
          total={total}
          scrollTop={scrollTop}
          onScrollTo={scrollTo}
        />
      )}
    </div>
  );
}

interface ScrollbarProps {
  height: number;
  /** Length of the bar */
  track: number;
  total: number;
  scrollTop: number;
  onScrollTo: (top: number) => void;
}

function Scrollbar({ height, track, total, scrollTop, onScrollTo }: ScrollbarProps) {
  /** Distance between the pointer and the top of the thumb while dragging. */
  const grab = useRef<number | null>(null);
  const ratio = height / total;
  if (total <= height || track <= 0) return null;
  const size = ratio >= 0.5 ? ratio * track : Math.floor(Math.min(Math.max(ratio * track, 20), track / 3));
  const travel = track - size;

  const moveTo = (event: PointerEvent, offset: number) => {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top - offset;
    onScrollTo((Math.max(0, Math.min(y, travel)) / travel) * (total - height));
  };
  return (
    <div
      role="presentation"
      className="el-virtual-scrollbar el-vl__vertical always-on"
      style={{
        position: 'absolute',
        width: 6,
        height: track,
        top: BAR_OFFSET,
        right: BAR_OFFSET,
        bottom: BAR_OFFSET,
        borderRadius: 4,
        touchAction: 'none',
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const onThumb = event.target !== event.currentTarget;
        grab.current = onThumb
          ? event.clientY - (event.target as Element).getBoundingClientRect().top
          : size / 2;
        moveTo(event, grab.current);
      }}
      onPointerMove={(event) => grab.current !== null && moveTo(event, grab.current)}
      onPointerUp={() => {
        grab.current = null;
      }}
      onPointerCancel={() => {
        grab.current = null;
      }}
    >
      <div
        className="el-scrollbar__thumb"
        style={{
          width: '100%',
          height: size,
          transform: `translateY(${(scrollTop / (total - height)) * travel}px)`,
        }}
      />
    </div>
  );
}
