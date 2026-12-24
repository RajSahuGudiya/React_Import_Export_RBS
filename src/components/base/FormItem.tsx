import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

interface FormItemProps {
  label: string;
  htmlFor?: string;
  labelPosition: 'top' | 'right';
  labelWidth?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormItem({
  label,
  htmlFor,
  labelPosition,
  labelWidth,
  required,
  className,
  children,
}: FormItemProps) {
  return (
    <div
      className={cx(
        'el-form-item',
        required && 'is-required asterisk-left',
        `el-form-item--label-${labelPosition}`,
        className,
      )}
    >
      <label className="el-form-item__label" htmlFor={htmlFor} style={{ width: labelWidth }}>
        {label}
      </label>
      <div className="el-form-item__content">{children}</div>
    </div>
  );
}
