import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { linkTo, openApp, treeRow } from '../helpers/app';
import { answer, callsTo } from '../helpers/server';

vi.stubEnv('VITE_DEVELOPER_MODE', 'true');

test('developer mode shows the log level menu', async () => {
  await openApp(linkTo('/import-export'));
  await treeRow('Shop');
  expect(screen.getByRole('button', { name: 'App log level' })).toBeInTheDocument();
});

test('developer mode does not bypass the authorisation check', async () => {
  answer({ validateCustomPages: { AUTHENTICATION: 'SUCCESS', AUTHORIZATION: 'FAILURE' } });
  await openApp(linkTo('/import-export'));
  expect(await screen.findByRole('heading', { name: 'Access Denied', level: 2 })).toBeInTheDocument();
  expect(callsTo('getAllApplicationsName')).toEqual([]);
});
