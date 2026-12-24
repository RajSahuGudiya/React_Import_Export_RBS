import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect } from 'vitest';
import { initDataProvider } from '@/api/dataProvider';
import { loadContextPathConfig } from '@/config/runtimeConfig';
import { createRoutes } from '@/routes/routes';
import { useConfirmStore } from '@/store/confirmStore';
import { useLoadingStore } from '@/store/loadingStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import { useToastStore } from '@/store/toastStore';

/** The configuration files the project ships. */
export const publicFile = (name: string): string => readFileSync(`public/${name}`, 'utf8');

export const SESSION = 'TEST-SESSION';

/** Starts the whole application at a URL, as main.tsx does. */
export async function openApp(url: string) {
  useToastStore.setState({ toasts: [] });
  useStatusMessageStore.getState().clear();
  useConfirmStore.setState({ request: null });
  await loadContextPathConfig().catch(() => undefined);
  await initDataProvider();
  const router = createMemoryRouter(createRoutes(), { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return { user: userEvent.setup({ applyAccept: false }), router };
}

export const linkTo = (path: string, params: Record<string, string> = {}): string =>
  `${path}?${new URLSearchParams({ username: 'test.user', SESSION_ID: SESSION, applicationname: 'Tri2', customlink: 'Link', ...params })}`;

type User = ReturnType<typeof userEvent.setup>;

/** A row of an application or permissions tree. `name` is the whole label. */
export const treeRow = (name: string) =>
  screen.findByText(name, { selector: '[role=treeitem] *' }).then((label) => {
    const row = label.closest<HTMLElement>('[role=treeitem]');
    if (!row) throw new Error(`No tree row for ${name}`);
    return row;
  });
/** The loading overlay covers the page: nobody can click through it. */
export const ready = () => waitFor(() => expect(useLoadingStore.getState().count).toBe(0));

export const clickRow = async (user: User, name: string) => {
  await treeRow(name);
  await ready();
  await user.click(await treeRow(name));
};
export const clickButton = async (user: User, name: string | RegExp) => {
  await ready();
  await user.click(await screen.findByRole('button', { name }));
};

/** The open dialog with this title. */
export const dialog = async (name: string | RegExp) => within(await screen.findByRole('dialog', { name }));

export const toastShown = (text: string | RegExp) =>
  waitFor(() =>
    expect(useToastStore.getState().toasts.map((toast) => toast.text)).toContainEqual(
      typeof text === 'string' ? text : expect.stringMatching(text),
    ),
  );

export const chooseFile = async (user: User, file: File) => {
  const input = document.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('No file input');
  await user.upload(input, file);
};
