import type { ReactNode } from 'react';
import { Icon } from '@/components/base/Icon';
import type { IconComponent } from '@/components/icons';
import { cx } from '@/utils/cx';

const TONES = {
  danger: 'bg-danger/12 text-danger',
  warning: 'bg-warning/12 text-warning',
  info: 'bg-primary/12 text-primary',
};

interface StatusPageProps {
  title: string;
  icon: IconComponent;
  code?: string;
  tone: keyof typeof TONES;
  children: ReactNode;
}

/** Full-page message for error and terminal routes. */
export function StatusPage({ title, icon, code, tone, children }: StatusPageProps) {
  return (
    <div className="flex h-full min-h-0 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-card border border-line bg-surface px-8 py-10 text-center shadow-card">
        <span className={cx('mx-auto mb-5 grid size-14 place-items-center rounded-full', TONES[tone])}>
          <Icon icon={icon} size={28} />
        </span>
        {code && <p className="mb-1 font-semibold uppercase tracking-wider text-fg-subtle">Error {code}</p>}
        <h2 className="mb-3 text-display font-semibold text-fg">{title}</h2>
        <div className="space-y-2 leading-relaxed text-fg-muted">{children}</div>
      </div>
    </div>
  );
}
