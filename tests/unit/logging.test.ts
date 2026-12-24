import { beforeEach, describe, expect, test, vi } from 'vitest';
import { appLogger, createLogger } from '@/logging';
import { startApiLog } from '@/logging/apiLogger';
import { redactValue } from '@/logging/redaction';

const log = createLogger('Test');

describe('redaction', () => {
  test('masks secrets, session ids and the encoded query', () => {
    expect(
      redactValue({
        password: 'p',
        apiToken: 't',
        SESSION_ID: 's',
        ED: 'abc',
        sessionTimeout: 5,
        text: 'Bearer abc.def',
        url: '/x?ED=abc&SESSION_ID=1&user=joe',
      }),
    ).toEqual({
      password: '[redacted]',
      apiToken: '[redacted]',
      SESSION_ID: '[redacted]',
      ED: '[redacted]',
      sessionTimeout: 5,
      text: 'Bearer [redacted]',
      url: '/x?ED=[redacted]&SESSION_ID=[redacted]&user=joe',
    });
  });

  test('survives circular objects', () => {
    const value: Record<string, unknown> = { a: 1 };
    value.self = value;
    expect(redactValue(value)).toEqual({ a: 1, self: '[redacted-circular]' });
  });
});

describe('developer mode', () => {
  beforeEach(() => vi.mocked(console.log).mockClear());

  test('on: requests are logged in detail, without secrets', () => {
    appLogger.init({ developerMode: true });
    startApiLog({
      method: 'POST',
      url: '/servlet?ws=x',
      webService: 'x',
      body: { userName: 'joe', sessionId: 'SECRET' },
    });
    const text = appLogger.exportAsText();
    expect(text).toContain('"userName":"joe"');
    expect(text).not.toContain('SECRET');
    expect(console.log).toHaveBeenCalled();
  });

  test('off: no debug output, even when a level asks for it', () => {
    appLogger.init({ developerMode: false, logLevel: 'verbose' });
    appLogger.setLevel('debug');
    log.debug('DEBUG LINE');
    startApiLog({ method: 'POST', url: '/servlet', webService: 'x', body: { field: 'PAYLOAD' } });
    log.info('INFO LINE');
    expect(console.log).not.toHaveBeenCalled();
    const text = appLogger.exportAsText();
    expect(text).toContain('INFO LINE');
    expect(text).not.toMatch(/DEBUG LINE|PAYLOAD/);
  });
});
