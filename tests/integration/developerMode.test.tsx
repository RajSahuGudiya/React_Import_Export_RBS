import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { linkTo, openApp, treeRow } from '../helpers/app';
import { answer, calls, callsTo } from '../helpers/server';

vi.stubEnv('VITE_DEVELOPER_MODE', 'true');
afterEach(() => void vi.stubEnv('DEV', true));

test('developer mode shows the log level menu', async () => {
  await openApp(linkTo('/import-export'));
  await treeRow('Shop');
  expect(screen.getByRole('button', { name: 'App log level' })).toBeInTheDocument();
});

test.each(['/import-export', '/export', '/role-based-security'])(
  '%s opens with only a user',
  async (path) => {
    await openApp(`${path}?user=test.user`);
    expect(await screen.findByRole('button', { name: 'Test User' })).toBeInTheDocument();
    await waitFor(() =>
      expect(calls.map((call) => call.ws)).toContain(
        path === '/role-based-security' ? 'getRoles' : 'getAllApplicationsName',
      ),
    );
    expect(callsTo('validateCustomPages')).toEqual([]);
  },
);

test.each([
  ['no user', '/export', true],
  ['a build', '/export?user=test.user', false],
])('%s: the parameters are still required', async (_name, url, dev) => {
  vi.stubEnv('DEV', dev);
  await openApp(url);
  expect(
    await screen.findByRole('heading', { name: 'Missing Required Parameters', level: 2 }),
  ).toBeInTheDocument();
  expect(calls).toEqual([]);
});

test('a link with a session id is still checked by the server', async () => {
  answer({ validateCustomPages: { AUTHENTICATION: 'SUCCESS', AUTHORIZATION: 'FAILURE' } });
  await openApp(linkTo('/import-export'));
  expect(await screen.findByRole('heading', { name: 'Access Denied', level: 2 })).toBeInTheDocument();
  expect(callsTo('getAllApplicationsName')).toEqual([]);
});
