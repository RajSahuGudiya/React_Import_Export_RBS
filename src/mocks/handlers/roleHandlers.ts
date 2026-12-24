import type { SaveRolesRequest } from '@/types/servlet';
import { demoDatabase } from '../demoDatabase';
import { buildRbsChildren } from '../rbsCatalog';
import type { DemoHandler } from './types';

/** Role Based Security calls. */
export const roleHandlers: Record<string, DemoHandler> = {
  getRoles: () => demoDatabase.roles.map((role) => [role.name]),

  getApplicationsForRBS: () => demoDatabase.applications.map(({ childsVector, ...row }) => row),

  getRoleApplicationsForGivenRole: ({ role }) => demoDatabase.findRole(role)?.applications ?? [],

  explodeRBSApplication: ({ applicationName }) => {
    const application = demoDatabase.findApplication(applicationName);
    return application
      ? buildRbsChildren(application)
      : { error: `Application "${String(applicationName)}" was not found` };
  },

  /** Creates the role when it does not exist yet; replaces its assignments otherwise. */
  saveRolesAndSendACLMail: (request) => {
    const { roleObjectsVector } = request as unknown as SaveRolesRequest;
    const messages: Record<string, string> = {};
    for (const { ROLE_NAME, t_gps_role_applications } of roleObjectsVector) {
      const existing = demoDatabase.findRole(ROLE_NAME);
      if (existing) existing.applications = t_gps_role_applications;
      else demoDatabase.roles.push({ name: ROLE_NAME, applications: t_gps_role_applications });
      messages[ROLE_NAME] = 'Role definitions successfully saved';
    }
    demoDatabase.save();
    return messages;
  },

  deleteRoles: ({ roleNames }) => {
    const names = Array.isArray(roleNames) ? roleNames : [];
    if (demoDatabase.removeRoles(names) === 0) return { status: 'failure', message: 'Role was not found' };
    demoDatabase.save();
    return { status: 'success', message: 'Role deleted successfully' };
  },
};
