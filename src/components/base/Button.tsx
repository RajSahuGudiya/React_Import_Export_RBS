import type { ComponentProps } from 'react';
import { Loading, type IconComponent } from '@/components/icons';
import { cx } from '@/utils/cx';
import { Icon } from './Icon';

export type ButtonType = 'primary' | 'success' | 'warning' | 'danger';

export interface ButtonProps extends Omit<ComponentProps<'button'>, 'type'> {
  type?: ButtonType;
  size?: 'small' | 'default';
  icon?: IconComponent;
  /** Replaces the icon with a spinner and blocks clicks. */
  loading?: boolean;
  plain?: boolean;
  link?: boolean;
  circle?: boolean;
}

export function Button({
  type,
  size,
  icon,
  loading = false,
  plain,
  link,
  circle,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <button
      {...rest}
      type="button"
      disabled={inactive}
      aria-disabled={inactive}
      aria-busy={loading || undefined}
      className={cx(
        'el-button',
        type && `el-button--${type}`,
        size && `el-button--${size}`,
        plain && 'is-plain',
        link && 'is-link',
        circle && 'is-circle',
        disabled && 'is-disabled',
        loading && 'is-loading',
        className,
      )}
    >
      {loading ? <Icon icon={Loading} className="is-loading" /> : icon && <Icon icon={icon} />}
      {children != null && <span>{children}</span>}
    </button>
  );
}
