import { useLayoutEffect, useRef, useState } from 'react';

/**
 * The app's loading spinner. The rotating layer must sit on whole device pixels or it wobbles, so
 * the box is sized to an even number of them and nudged (by less than one) onto the pixel grid.
 */
export function Spinner({ size = 22 }: { size?: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const [ratio, setRatio] = useState(() => window.devicePixelRatio || 1);
  const [nudge, setNudge] = useState({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const parent = box.current?.parentElement;
    if (!parent) return undefined;
    let applied = { x: 0, y: 0 };
    let frame = 0;
    const snap = () => {
      if (!box.current) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = box.current.getBoundingClientRect();
      const toGrid = (position: number) => Number((Math.round(position * dpr) / dpr - position).toFixed(4));
      const next = { x: toGrid(rect.left - applied.x), y: toGrid(rect.top - applied.y) };
      setRatio(dpr);
      if (next.x !== applied.x || next.y !== applied.y) setNudge(next);
      applied = next;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(snap);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(parent);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const pixels = Math.max(2, Math.round((size * ratio) / 2) * 2) / ratio;
  const transform = nudge.x || nudge.y ? `translate(${nudge.x}px, ${nudge.y}px)` : undefined;
  return (
    <span
      ref={box}
      className="block shrink-0"
      style={{ width: pixels, height: pixels, transform }}
      aria-hidden="true"
    >
      <span className="block size-full animate-spin text-primary will-change-transform">
        <svg className="block size-full" viewBox="0 0 50 50">
          <circle
            cx="25"
            cy="25"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeOpacity="0.2"
          />
          <circle
            cx="25"
            cy="25"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="90 150"
          />
        </svg>
      </span>
    </span>
  );
}
