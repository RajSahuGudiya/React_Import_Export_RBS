import { Icon } from '@/components/base/Icon';
import { InfoFilled, WarningFilled } from '@/components/icons';
import { cx } from '@/utils/cx';

interface EmptyStateProps {
  title: string;
  description?: string;
  tone?: 'info' | 'warning';
  /** Single line without icon, for lists. */
  compact?: boolean;
}

/** Placeholder shown when a panel has nothing to display yet. */
export function EmptyState({ title, description, tone = 'info', compact }: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-1 px-3 py-3' : 'gap-2 px-6 py-10',
      )}
    >
      {!compact && (
        <span
          className={cx(
            'mb-1 grid size-11 place-items-center rounded-full',
            tone === 'warning' ? 'bg-warning/12 text-warning' : 'bg-primary/12 text-primary',
          )}
        >
          <Icon icon={tone === 'warning' ? WarningFilled : InfoFilled} size={20} />
        </span>
      )}
      <p className="font-semibold text-fg">{title}</p>
      {description && !compact && <p className="max-w-64 text-fg-muted">{description}</p>}
    </div>
  );
}
