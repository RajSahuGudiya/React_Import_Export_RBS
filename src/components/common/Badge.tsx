import { cx } from '@/utils/cx';
import { Ellipsis } from './Ellipsis';

interface BadgeProps {
  text: string;
  type: 'success' | 'danger' | 'info';
  size?: 'small' | 'default';
}

/** Tag that shows the current selection; long names truncate with a tooltip. */
export function Badge({ text, type, size = 'small' }: BadgeProps) {
  return (
    <span
      className={cx(
        'el-tag',
        `el-tag--${type}`,
        size === 'small' && 'el-tag--small',
        'el-tag--light min-w-0 max-w-full',
      )}
    >
      <span className="el-tag__content">
        <Ellipsis text={text} className="max-w-[min(240px,45vw)] leading-normal" />
      </span>
    </span>
  );
}
