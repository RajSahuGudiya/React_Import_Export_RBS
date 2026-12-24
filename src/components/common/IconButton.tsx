import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

interface IconButtonProps {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

/** Round header button. */
export function IconButton({ label, onClick, className, children }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-surface-muted px-2 text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}
