import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { getSessionTimeoutMs } from '@/config/runtimeConfig';
import { navigationLog } from '@/logging';
import { InactivityTimer } from '@/utils/inactivityTimer';

export function formatRemainingTime(remainingMs: number): string {
  const seconds = Math.ceil(remainingMs / 1000);
  if (seconds <= 0) return 'less than a second';
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  return seconds >= 60 ? plural(Math.ceil(seconds / 60), 'minute') : plural(seconds, 'second');
}

interface InactivityOptions {
  /** Off on public pages. */
  enabled: boolean;
  /** Opening another page counts as activity. */
  page: string;
  onExpired: () => void;
}

/** Warns after two thirds of sessionTimeout without activity; leaves the page when nobody answers. */
export function useSessionInactivity({ enabled, page, onExpired }: InactivityOptions) {
  /** Time left when the warning appeared, null while there is none. */
  const [warning, setWarning] = useState<number | null>(null);
  const timerRef = useRef<InactivityTimer>(null);
  const expired = useEffectEvent((reason: string) => {
    setWarning(null);
    navigationLog.warning('SESSION INACTIVITY EXPIRED', { from: window.location.pathname, reason });
    onExpired();
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = new InactivityTimer(getSessionTimeoutMs(), {
      onWarning: (remainingMs) => {
        navigationLog.warning('SESSION INACTIVITY WARNING', { from: window.location.pathname });
        setWarning(remainingMs);
      },
      onExpired: (reason) => expired(reason),
    });
    timerRef.current = timer;
    const onActivity = () => timer.recordActivity();
    const onForeground = () => document.visibilityState === 'visible' && timer.reschedule();
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    // Capture: scroll events of the panels do not bubble up to the document
    events.forEach((name) => document.addEventListener(name, onActivity, { capture: true, passive: true }));
    window.addEventListener('focus', onForeground);
    document.addEventListener('visibilitychange', onForeground);
    return () => {
      timer.stop();
      timerRef.current = null;
      setWarning(null);
      events.forEach((name) => document.removeEventListener(name, onActivity, true));
      window.removeEventListener('focus', onForeground);
      document.removeEventListener('visibilitychange', onForeground);
    };
  }, [enabled, page]);

  return {
    warning,
    message: `Page session will expire in ${formatRemainingTime(warning ?? 0)} due to inactivity. Click Yes to continue your work.`,
    stay: () => {
      setWarning(null);
      timerRef.current?.continue();
      navigationLog.info('SESSION INACTIVITY CONTINUED', { to: window.location.pathname });
    },
    expire: () => timerRef.current?.expire('user chose no'),
  };
}
