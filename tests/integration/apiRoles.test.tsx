import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { clickButton, dialog, linkTo, openApp, toastShown, treeRow } from '../helpers/app';
import { answer, APPLICATIONS, callsTo, SHOP_CHILDREN } from '../helpers/server';

const open = () => openApp(linkTo('/role-based-security'));
type User = Awaited<ReturnType<typeof open>>['user'];
const selectRole = async (user: User, name: string) => user.dblClick(await screen.findByText(name));

describe('Role Based Security against the servlet', () => {
  test('a role that has only the application is saved unchanged after opening it', async () => {
    answer({
      getRoleApplicationsForGivenRole: [{ APPLICATION_ID: 1.0, APPLICATION_NAME: 'Shop' }],
      saveRolesAndSendACLMail: { Clerk: 'Saved' },
    });
    const { user } = await open();
    await selectRole(user, 'Clerk');
    await user.click(await treeRow('Shop'));
    await treeRow('Orders');
    await clickButton(user, 'Save');
    await toastShown('Saved');
    expect(callsTo('saveRolesAndSendACLMail')[0].json).toEqual({
      userName: 'test.user',
      roleObjectsVector: [
        {
          USER_NAME: 'test.user',
          ROLE_NAME: 'Clerk',
          t_gps_role_applications: [
            {
              APPLICATION_ID: 1,
              APPLICATION_NAME: 'Shop',
              t_gps_role_categories: [],
              t_gps_role_nodetypes: [],
              t_gps_role_workflow_types: [],
              t_gps_role_app_operations: [],
              t_gps_role_custom_sets: [],
              t_gps_role_viewer_sets: [],
              t_gps_menuconfig: [],
            },
          ],
        },
      ],
    });
  });

  test.each([
    ['an error in the answer', () => ({ error: 'No connection' })],
    ['an HTTP error', () => HttpResponse.json({}, { status: 500 })],
  ])('%s while loading permissions blocks saving until a refresh succeeds', async (_name, result) => {
    answer({ getRoleApplicationsForGivenRole: result });
    const { user } = await open();
    await selectRole(user, 'Clerk');
    expect(await screen.findByText('Permissions not loaded')).toBeInTheDocument();
    await toastShown(/Unable to load role applications/);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();

    answer({ getRoleApplicationsForGivenRole: [] });
    await clickButton(user, 'Refresh permissions');
    await user.click((await dialog('Confirm Refresh')).getByRole('button', { name: 'Refresh' }));
    await treeRow('Shop');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  test('a role added here may be unknown to the server', async () => {
    answer({ getRoleApplicationsForGivenRole: { error: 'Role not found' } });
    const { user } = await open();
    await screen.findByText('Clerk');
    await clickButton(user, 'Add Role');
    const form = await dialog('Add New Role');
    await user.type(form.getByRole('textbox', { name: 'Role Name' }), 'New One');
    await user.click(form.getByRole('button', { name: 'Add Role' }));
    await selectRole(user, 'New One');
    expect(await treeRow('Shop')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  test('a rejected save (HTTP 200 with a failure text) is an error', async () => {
    answer({
      getRoleApplicationsForGivenRole: [{ APPLICATION_ID: 1 }],
      saveRolesAndSendACLMail: { Clerk: 'Failed to save role' },
    });
    const { user } = await open();
    await selectRole(user, 'Clerk');
    await treeRow('Shop');
    await clickButton(user, 'Save');
    await toastShown('Failed to save role');
    expect(callsTo('getRoleApplicationsForGivenRole')).toHaveLength(1);
  });

  test('at most concurrencyLimit applications open at the same time', async () => {
    let running = 0;
    let most = 0;
    const many = Array.from({ length: 10 }, (_, index) => ({
      ...APPLICATIONS[0],
      nodeName: `App ${index}`,
      object: { APPLICATION_ID: index + 1, APPLICATION_NAME: `App ${index}` },
    }));
    answer({
      getApplicationsForRBS: many,
      getRoleApplicationsForGivenRole: many.map((entry) => entry.object),
      explodeRBSApplication: async () => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setTimeout(resolve, 20));
        running--;
        return SHOP_CHILDREN;
      },
    });
    const { user } = await open();
    await selectRole(user, 'Boss');
    expect(await screen.findByText('10 Application(s) assigned.')).toBeInTheDocument();
    expect(callsTo('explodeRBSApplication')).toHaveLength(10);
    expect(most).toBe(3);
  });

  test('switching roles quickly shows the last one only', async () => {
    answer({
      getRoleApplicationsForGivenRole: async (json) => {
        if (json.role === 'Clerk') await new Promise((resolve) => setTimeout(resolve, 150));
        return json.role === 'Clerk'
          ? [{ APPLICATION_ID: 1 }, { APPLICATION_ID: 2 }]
          : [{ APPLICATION_ID: 3 }];
      },
    });
    const { user } = await open();
    await selectRole(user, 'Clerk');
    await selectRole(user, 'Boss');
    await screen.findByText('1 Application(s) assigned.');
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.getByText('1 Application(s) assigned.')).toBeInTheDocument();
  });

  test('a failed delete keeps the role', async () => {
    answer({ deleteRoles: { status: 'FAILURE', message: 'Role is in use' } });
    const { user } = await open();
    await user.hover(await screen.findByText('Clerk'));
    await clickButton(user, 'Delete role Clerk');
    await user.click((await dialog('Confirm Delete')).getByRole('button', { name: 'Delete' }));
    await toastShown('Role is in use');
    await waitFor(() => expect(screen.getByText('Clerk')).toBeInTheDocument());
    expect(callsTo('deleteRoles')[0].json).toEqual({ roleNames: ['Clerk'] });
  });
});
