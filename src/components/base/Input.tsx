import { useState, type ComponentProps } from 'react';
import { CircleClose, type IconComponent } from '@/components/icons';
import { cx } from '@/utils/cx';
import { Icon } from './Icon';

interface InputProps extends Omit<ComponentProps<'input'>, 'size' | 'onChange' | 'value'> {
  value: string;
  onValueChange: (value: string) => void;
  size?: 'small';
  prefixIcon?: IconComponent;
  clearIcon?: IconComponent;
  clearable?: boolean;
  onClear?: () => void;
  onEnter?: () => void;
}

export function Input({
  value,
  onValueChange,
  size,
  prefixIcon,
  clearIcon = CircleClose,
  clearable,
  onClear,
  onEnter,
  className,
  disabled,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const showClear = clearable && !disabled && value !== '' && (focused || hovered);
  return (
    <div
      className={cx(
        'el-input',
        size && `el-input--${size}`,
        disabled && 'is-disabled',
        prefixIcon && 'el-input--prefix',
        clearable && 'el-input--suffix',
        className,
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={cx('el-input__wrapper', focused && 'is-focus')} tabIndex={-1}>
        {prefixIcon && (
          <span className="el-input__prefix">
            <span className="el-input__prefix-inner">
              <Icon icon={prefixIcon} className="el-input__icon" />
            </span>
          </span>
        )}
        <input
          {...rest}
          className="el-input__inner"
          autoComplete="off"
          disabled={disabled}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyUp={(event) => event.key === 'Enter' && onEnter?.()}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {showClear && (
          <span className="el-input__suffix">
            <span className="el-input__suffix-inner">
              {/* Mouse shortcut only: the keyboard clears the text in the field itself */}
              <span
                title="Clear"
                className="inline-flex"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onValueChange('');
                  onClear?.();
                }}
              >
                <Icon icon={clearIcon} className="el-input__icon el-input__clear" />
              </span>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
