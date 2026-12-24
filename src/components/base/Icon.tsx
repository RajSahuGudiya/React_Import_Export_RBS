import type { MouseEventHandler } from 'react';
import type { IconComponent } from '@/components/icons';
import { cx } from '@/utils/cx';

interface IconProps {
  icon: IconComponent;
  size?: number;
  className?: string;
  /** Pointer shortcut only; the element stays hidden from assistive technology. */
  onClick?: MouseEventHandler<HTMLElement>;
}

export function Icon({ icon: Glyph, size, className, onClick }: IconProps) {
  return (
    <i
      className={cx('el-icon', className)}
      style={size ? { fontSize: size } : undefined}
      aria-hidden="true"
      onClick={onClick}
    >
      <Glyph />
    </i>
  );
}
