import { useId, useState, type KeyboardEvent } from 'react';
import { ArrowDown, CircleClose } from '@/components/icons';
import { useDismiss } from '@/hooks/useDismiss';
import { cx } from '@/utils/cx';
import { Icon } from './Icon';
import { Popper } from './Popper';

export interface SelectOption<T> {
  value: T;
  label: string;
}

interface SelectProps<T> {
  value: T | null;
  onChange: (value: T | null) => void;
  options: SelectOption<T>[];
  placeholder: string;
  label: string;
  /** Typing filters the options. */
  filterable?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  popperClassName?: string;
}

const POPPER_BORDERS = 2;

/** Single-choice combobox. */
export function Select<T extends string | number>({
  value,
  onChange,
  options,
  placeholder,
  label,
  filterable = false,
  clearable,
  disabled,
  className,
  popperClassName,
}: SelectProps<T>) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  /** Option the arrow keys or the pointer are on; -1 = none. */
  const [active, setActive] = useState(-1);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [wrapper, setWrapper] = useState<HTMLDivElement | null>(null);
  const [popper, setPopper] = useState<HTMLElement | null>(null);

  const selected = options.find((option) => option.value === value);
  const query = filter.trim().toLowerCase();
  const visible = query ? options.filter((option) => option.label.toLowerCase().includes(query)) : options;

  const show = () => {
    if (disabled) return;
    setFilter('');
    setActive(options.findIndex((option) => option.value === value));
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    setFilter('');
  };
  const choose = (option: SelectOption<T> | undefined) => {
    if (!option) return;
    onChange(option.value);
    hide();
  };
  useDismiss(open, [wrapper, popper], hide);

  const move = (step: number) => {
    if (!visible.length) return;
    const next =
      active < 0 && step < 0 ? visible.length - 1 : (active + step + visible.length) % visible.length;
    setActive(next);
    popper?.querySelectorAll('[role=option]')[next]?.scrollIntoView?.({ block: 'nearest' });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (open) move(event.key === 'ArrowDown' ? 1 : -1);
      else show();
    } else if (event.key === 'Enter' || (event.key === ' ' && !filterable)) {
      event.preventDefault();
      if (open) choose(visible[active]);
      else show();
    } else if (event.key === 'Tab') {
      hide();
    }
  };

  const showClear = clearable && !disabled && selected && hovered;
  return (
    <div
      className={cx('el-select', className)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        ref={setWrapper}
        onClick={() => {
          if (open) {
            hide();
          } else {
            show();
            wrapper?.querySelector('input')?.focus();
          }
        }}
        className={cx(
          'el-select__wrapper',
          filterable && 'is-filterable',
          (open || focused) && 'is-focused',
          hovered && 'is-hovering',
          disabled && 'is-disabled',
        )}
      >
        <div className="el-select__selection">
          <div
            className={cx('el-select__selected-item el-select__input-wrapper', !filterable && 'is-hidden')}
          >
            <input
              className="el-select__input"
              role="combobox"
              aria-label={label}
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete={filterable ? 'list' : 'none'}
              aria-haspopup="listbox"
              autoComplete="off"
              spellCheck={false}
              aria-activedescendant={open && visible[active] ? `${listId}-${active}` : undefined}
              readOnly={!filterable}
              disabled={disabled}
              value={filter}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(event) => {
                setFilter(event.target.value);
                setActive(-1);
                setOpen(true);
              }}
            />
          </div>
          {!filter && (
            <div
              className={cx(
                'el-select__selected-item el-select__placeholder',
                (!selected || open) && 'is-transparent',
              )}
            >
              <span>{selected?.label ?? placeholder}</span>
            </div>
          )}
        </div>
        <div className="el-select__suffix">
          {showClear ? (
            <span
              className="inline-flex"
              title="Clear"
              onClick={(event) => {
                event.stopPropagation();
                onChange(null);
                hide();
              }}
            >
              <Icon icon={CircleClose} className="el-select__caret el-select__clear el-select__icon" />
            </span>
          ) : (
            <Icon icon={ArrowDown} className={cx('el-select__caret el-select__icon', open && 'is-reverse')} />
          )}
        </div>
      </div>
      <Popper
        open={open}
        anchor={wrapper}
        placement="bottom-start"
        transition="el-zoom-in-top"
        onElement={setPopper}
        className={cx('is-pure el-select__popper', popperClassName)}
      >
        <div
          className="el-select-dropdown"
          // The focus stays in the input
          onMouseDown={(event) => event.preventDefault()}
          style={{ width: wrapper ? wrapper.offsetWidth - POPPER_BORDERS : undefined }}
        >
          {visible.length === 0 ? (
            <p className="el-select-dropdown__empty">{query ? 'No matching data' : 'No data'}</p>
          ) : (
            <div className="el-scrollbar">
              <div className="el-select-dropdown__wrap el-scrollbar__wrap">
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={label}
                  className="el-scrollbar__view el-select-dropdown__list"
                >
                  {visible.map((option, index) => (
                    <li
                      key={option.value}
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={option.value === value}
                      title={option.label}
                      className={cx(
                        'el-select-dropdown__item',
                        option.value === value && 'is-selected',
                        index === active && 'is-hovering',
                      )}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(option)}
                    >
                      <span>{option.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </Popper>
    </div>
  );
}
