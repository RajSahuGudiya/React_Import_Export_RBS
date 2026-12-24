import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { DEMO_QUERY } from '../helpers/demoMode';
import { clickButton, dialog, openApp, toastShown, treeRow } from '../helpers/app';
import { setMobile } from '../helpers/screen';
import { demoDatabase } from '@/mocks/demoDatabase';

const open = () => openApp(`/role-based-security?${DEMO_QUERY}`);
type User = Awaited<ReturnType<typeof open>>['user'];

const roleRow = async (name: string) => {
  const row = (await screen.findByText(name, { selector: '[role=row] *' })).closest<HTMLElement>(
    '[role=row]',
  );
  if (!row) throw new Error(`No role ${name}`);
  return row;
};
const selectRole = async (user: User, name: string) => user.dblClick(await roleRow(name));
const checkbox = (name: string) => screen.findByRole('checkbox', { name });
const granted = (role: string) =>
  demoDatabase.findRole(role)?.applications.map((entry) => entry.APPLICATION_NAME);

describe('Role Based Security in demo mode', () => {
  test('a double-click loads the role; assigned applications come first and are checked', async () => {
    const { user } = await open();
    await selectRole(user, 'Help Desk Agent');
    expect(await screen.findByText('2 Application(s) assigned.')).toBeInTheDocument();
    const rows = screen.getAllByRole('treeitem');
    expect(rows.slice(0, 3).map((row) => row.textContent)).toEqual([
      'Help Desk',
      'Knowledge Base',
      'Finance Ledger',
    ]);
    expect(rows.slice(0, 3).map((row) => row.getAttribute('aria-checked'))).toEqual([
      'true',
      'true',
      'false',
    ]);
    expect(await roleRow('Help Desk Agent')).toHaveClass('ui-row-selected');
  });

  test('grant an application, save, and see it after the reload', async () => {
    const { user } = await open();
    await selectRole(user, 'Read Only');
    await user.click(await checkbox('Finance Ledger'));
    // Checking an application opens it with everything inside checked
    expect(await checkbox('Month End')).toBeChecked();
    await user.click(await checkbox('Month End'));
    await clickButton(user, 'Save');
    await toastShown('Role definitions successfully saved');
    expect(await screen.findByText('1 Application(s) assigned.')).toBeInTheDocument();
    const [saved] = demoDatabase.findRole('Read Only')?.applications ?? [];
    expect(saved.APPLICATION_NAME).toBe('Finance Ledger');
    expect(saved.t_gps_role_viewer_sets.map((set) => set.VIEWERSET_NAME)).toEqual(['Audit']);
    expect(localStorage.getItem('tri2-demo-database')).toContain('Read Only');
  });

  test('an application without contents stays assigned after it is opened and saved', async () => {
    const { user } = await open();
    await selectRole(user, 'Auditor');
    await user.click(await treeRow('Risk Register'));
    await treeRow('Risk Register Workflow');
    expect(await checkbox('Risk Register')).toBeChecked();
    await clickButton(user, 'Save');
    await toastShown('Role definitions successfully saved');
    expect(granted('Auditor')).toHaveLength(3);
  });

  test('add a role: required name, duplicates refused, created by the first save', async () => {
    const { user } = await open();
    await roleRow('Administrator');
    await clickButton(user, 'Add Role');
    const form = await dialog('Add New Role');
    const add = form.getByRole('button', { name: 'Add Role' });
    expect(add).toBeDisabled();
    const name = form.getByRole('textbox', { name: 'Role Name' });
    await user.type(name, 'administrator');
    await user.click(add);
    await toastShown('Role "administrator" already exists');
    await user.clear(name);
    await user.type(name, 'Night  Shift');
    await user.click(add);
    await toastShown(/Role "Night Shift" added to the list/);
    expect(demoDatabase.findRole('Night Shift')).toBeUndefined();

    await user.type(screen.getByRole('textbox', { name: 'Search roles' }), 'night{Enter}');
    await selectRole(user, 'Night Shift');
    await user.click(await checkbox('Help Desk'));
    await checkbox('Incident');
    await clickButton(user, 'Save');
    await toastShown('Role definitions successfully saved');
    expect(granted('Night Shift')).toEqual(['Help Desk']);
  });

  test('delete a role after confirming', async () => {
    const { user } = await open();
    await user.hover(await roleRow('Recruiter'));
    await clickButton(user, 'Delete role Recruiter');
    const question = await dialog('Confirm Delete');
    await user.click(question.getByRole('button', { name: 'Delete' }));
    await toastShown('Role deleted successfully');
    expect(demoDatabase.findRole('Recruiter')).toBeUndefined();
    await waitFor(() => expect(screen.queryByText('Recruiter')).not.toBeInTheDocument());
  });

  test('searching roles clears the selection; the permission filter keeps parents of a match', async () => {
    const { user } = await open();
    await selectRole(user, 'Help Desk Agent');
    await user.click(await treeRow('Help Desk'));
    await treeRow('Incident');
    const filter = screen.getByRole('textbox', { name: 'Search applications' });
    await user.type(filter, 'service req%{Enter}');
    expect(await treeRow('Help Desk')).toBeInTheDocument();
    expect(screen.queryByText('Incident')).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Search roles' }), 'manager{Enter}');
    expect(await screen.findByText('No role selected')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Search applications' })).toHaveValue('');
  });

  test('Reset clears selection and search', async () => {
    const { user } = await open();
    await selectRole(user, 'Recruiter');
    await screen.findByText('1 Application(s) assigned.');
    await clickButton(user, 'Reset');
    const question = await dialog('Confirm Reset');
    await user.click(question.getByRole('button', { name: 'Reset' }));
    await toastShown('Reset complete');
    expect(await screen.findByText('No role selected')).toBeInTheDocument();
  });

  test('phones: one tap selects, tabs switch between the panels', async () => {
    setMobile(true);
    const { user } = await open();
    const permissions = await screen.findByRole('tab', { name: 'Permissions' });
    expect(permissions).toBeDisabled();
    await user.click(await roleRow('Recruiter'));
    await screen.findByText('1 Application(s) assigned.');
    await waitFor(() => expect(permissions).toHaveAttribute('aria-selected', 'true'));
  });
});
