import { cx } from '@/utils/cx';

interface ProgressBarProps {
  percentage: number;
  status: '' | 'success' | 'exception';
  label: string;
  className?: string;
}

export function ProgressBar({ percentage, status, label, className }: ProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percentage}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx(
        'el-progress el-progress--line el-progress--without-text',
        status && `is-${status}`,
        className,
      )}
    >
      <div className="el-progress-bar">
        <div className="el-progress-bar__outer" style={{ height: 6 }}>
          <div
            className="el-progress-bar__inner"
            style={{ width: `${percentage}%`, animationDuration: '3s' }}
          />
        </div>
      </div>
    </div>
  );
}
