import type { ReactNode } from 'react';

/** Two panes: 3:1 side by side from `md` up, stacked on phones. */
export function SplitLayout({ main, aside }: { main: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-1 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{main}</div>
      {aside && (
        <div className="sticky bottom-0 z-[2] flex min-w-0 shrink-0 flex-col md:static md:min-h-0">
          {aside}
        </div>
      )}
    </div>
  );
}
