import { useEffect, useState } from 'react';
import { Icon } from '@/components/base/Icon';
import { Popper } from '@/components/base/Popper';
import { Timer, UserFilled } from '@/components/icons';
import { useDismiss } from '@/hooks/useDismiss';

/** e.g. "Mon, 6 April 2026 11:19 IST" */
function formatDateTime(date: Date): string {
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' });
  const month = date.toLocaleDateString('en-GB', { month: 'long' });
  const time = [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');
  const zone = date.toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop();
  return `${weekday}, ${date.getDate()} ${month} ${date.getFullYear()} ${time} ${zone}`;
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="text-fg-muted">{formatDateTime(now)}</span>;
}

/** Avatar with initials; the popover shows the full name and a live clock. */
export function UserMenu({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [popper, setPopper] = useState<HTMLElement | null>(null);
  useDismiss(open, [button, popper], () => setOpen(false));

  // "first.last" → "First Last"
  const words = username.split('.').map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  const displayName = words.join(' ');
  const initials = displayName
    .split(' ')
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <>
      <button
        ref={setButton}
        type="button"
        aria-label={displayName || 'User'}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-line bg-primary font-semibold text-white transition hover:scale-105 hover:bg-primary-hover"
      >
        {initials || <Icon icon={UserFilled} />}
      </button>
      <Popper
        open={open}
        anchor={button}
        placement="bottom-end"
        transition="el-fade-in-linear"
        onElement={setPopper}
        className="el-popover"
        style={{ width: 270 }}
      >
        <div className="flex flex-col gap-2 py-0.5">
          <div className="flex items-start gap-2.5">
            <Icon icon={UserFilled} className="mt-0.5 shrink-0 text-fg-muted" />
            <span className="font-medium text-fg">{displayName}</span>
          </div>
          <div className="border-t border-line" />
          <div className="flex items-start gap-2.5">
            <Icon icon={Timer} className="mt-0.5 shrink-0 text-fg-muted" />
            <Clock />
          </div>
        </div>
      </Popper>
    </>
  );
}
