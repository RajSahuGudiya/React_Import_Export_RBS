import { act, screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { linkTo, openApp, SESSION, treeRow } from '../helpers/app';
import { answer, calls, callsTo } from '../helpers/server';

const heading = (name: string) => screen.findByRole('heading', { name, level: 2 });

describe('access to the screens', () => {
  test('valid link: the server checks it and the screen opens', async () => {
    await openApp(linkTo('/import-export'));
    expect(await treeRow('Shop')).toBeInTheDocument();
    expect(callsTo('validateCustomPages')[0].json).toEqual({
      userName: 'test.user',
      sessionId: SESSION,
      applicationName: 'Tri2',
      customLink: 'Link',
    });
    expect(screen.getByRole('button', { name: 'Test User' })).toHaveTextContent('TU');
  });

  test('base64 ED link works like a plain link', async () => {
    const ED = btoa(linkTo('').slice(1));
    await openApp(`/import-export?${new URLSearchParams({ ED })}`);
    expect(await treeRow('Shop')).toBeInTheDocument();
  });

  test.each(['username', 'SESSION_ID', 'applicationname', 'customlink'])('missing %s', async (name) => {
    await openApp(linkTo('/import-export', { [name]: '' }));
    expect(await heading('Missing Required Parameters')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  test('no active session', async () => {
    localStorage.removeItem(SESSION);
    await openApp(linkTo('/role-based-security'));
    expect(await heading('Invalid Session')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  test.each([
    ['not authorised', { AUTHENTICATION: 'SUCCESS', AUTHORIZATION: 'FAILURE' }],
    ['not authenticated', { AUTHENTICATION: 'FAILURE', AUTHORIZATION: 'SUCCESS' }],
    ['server error', () => HttpResponse.json({}, { status: 500 })],
  ])('%s: access denied and no data is requested', async (_name, result) => {
    answer({ validateCustomPages: result });
    await openApp(linkTo('/export'));
    expect(await heading('Access Denied')).toBeInTheDocument();
    expect(calls.map((call) => call.ws)).toEqual(['validateCustomPages']);
  });

  test('logging out in the main application leaves the screen', async () => {
    await openApp(linkTo('/import-export'));
    await treeRow('Shop');
    localStorage.removeItem(SESSION);
    act(
      () =>
        void window.dispatchEvent(
          new StorageEvent('storage', { key: SESSION, newValue: null, storageArea: localStorage }),
        ),
    );
    expect(await heading('Invalid Session')).toBeInTheDocument();
  });

  test('unknown addresses, and "/" outside demo mode, show 404', async () => {
    await openApp('/');
    expect(await heading('Page Not Found')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});
