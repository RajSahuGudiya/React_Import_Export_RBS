import { useState, type KeyboardEvent, type ReactNode } from 'react';
import type { IconComponent } from '@/components/icons';
import { useDismiss } from '@/hooks/useDismiss';
import { cx } from '@/utils/cx';
import { Button } from './Button';
import { Icon } from './Icon';
import { Popper } from './Popper';

export interface DropdownItem {
  key: string;
  content: ReactNode;
  icon?: IconComponent;
  className?: string;
  /** Line above the item */
  divided?: boolean;
}

interface DropdownProps {
  label: string;
  items: DropdownItem[];
  onSelect: (key: string) => void;
  /** Content of the button that opens the menu */
  children: ReactNode;
}

export function Dropdown({ label, items, onSelect, children }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const [popper, setPopper] = useState<HTMLElement | null>(null);

  const close = () => {
    setOpen(false);
    anchor?.querySelector('button')?.focus({ preventScroll: true });
  };
  useDismiss(open, [anchor, popper], (reason) => (reason === 'escape' ? close() : setOpen(false)));

  const focusItem = (step: number) => {
    const entries = [...(popper?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const current = entries.indexOf(document.activeElement as HTMLElement);
    entries[(current + step + entries.length) % entries.length]?.focus();
  };
  const onMenuKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Tab') return setOpen(false);
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    focusItem(event.key === 'ArrowDown' ? 1 : -1);
  };
  const choose = (key: string) => {
    close();
    onSelect(key);
  };

  return (
    <div className="el-dropdown" ref={setAnchor}>
      <Button
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || !open) return;
          event.preventDefault();
          popper?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
        }}
      >
        {children}
      </Button>
      <Popper
        open={open}
        anchor={anchor}
        placement="bottom"
        transition="el-zoom-in-top"
        onElement={setPopper}
        className="is-pure el-dropdown__popper"
      >
        <div className="el-scrollbar">
          <div className="el-scrollbar__wrap">
            <div className="el-scrollbar__view el-dropdown__list">
              <ul
                className="el-dropdown-menu min-w-32"
                role="menu"
                aria-label={label}
                onKeyDown={onMenuKeyDown}
              >
                {items.map(({ key, content, icon, className, divided }) => [
                  divided && (
                    <li key={`${key}-divider`} role="separator" className="el-dropdown-menu__item--divided" />
                  ),
                  <li
                    key={key}
                    role="menuitem"
                    tabIndex={-1}
                    className={cx('el-dropdown-menu__item', className)}
                    onClick={() => choose(key)}
                    onMouseEnter={(event) => event.currentTarget.focus({ preventScroll: true })}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      choose(key);
                    }}
                  >
                    {icon && <Icon icon={icon} />}
                    {content}
                  </li>,
                ])}
              </ul>
            </div>
          </div>
        </div>
      </Popper>
    </div>
  );
}
