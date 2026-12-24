import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { formatRemainingTime } from '@/hooks/useSessionInactivity';
import { InactivityTimer } from '@/utils/inactivityTimer';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const MINUTE = 60_000;
const start = () => {
  const events = { onWarning: vi.fn(), onExpired: vi.fn() };
  return { ...events, timer: new InactivityTimer(3 * MINUTE, events) };
};

test('warns after two thirds of the time, expires a minute later', () => {
  const { onWarning, onExpired } = start();
  vi.advanceTimersByTime(2 * MINUTE - 1);
  expect(onWarning).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onWarning).toHaveBeenCalledWith(MINUTE);
  vi.advanceTimersByTime(MINUTE);
  expect(onExpired).toHaveBeenCalledOnce();
});

test('activity restarts the time, but does not answer an open warning', () => {
  const { timer, onWarning, onExpired } = start();
  vi.advanceTimersByTime(MINUTE);
  timer.recordActivity();
  vi.advanceTimersByTime(MINUTE);
  expect(onWarning).not.toHaveBeenCalled();
  vi.advanceTimersByTime(MINUTE);
  timer.recordActivity();
  vi.advanceTimersByTime(MINUTE);
  expect(onExpired).toHaveBeenCalledOnce();
});

test('"Yes" starts over', () => {
  const { timer, onExpired } = start();
  vi.advanceTimersByTime(2 * MINUTE);
  timer.continue();
  vi.advanceTimersByTime(MINUTE);
  expect(onExpired).not.toHaveBeenCalled();
});

test('remaining time text', () => {
  expect([0, 1000, 59_000, 60_000, 90_000].map(formatRemainingTime)).toEqual([
    'less than a second',
    '1 second',
    '59 seconds',
    '1 minute',
    '2 minutes',
  ]);
});
