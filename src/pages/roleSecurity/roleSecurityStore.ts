import { create } from 'zustand';
import { RequestCancelledError, isRequestCancelled } from '@/api/dataProvider';
import { getNodeIconName, hasNodeIcon } from '@/constants/nodeIcons';
import { rbsLog } from '@/logging';
import {
  ExplodeApplicationError,
  RoleAssignmentsError,
  deleteRole,
  explodeRbsApplication,
  fetchRbsApplications,
  fetchRoleApplications,
  fetchRoleNames,
  saveRoles,
} from '@/services/roleService';
import { withLoading } from '@/store/loadingStore';
import { LONG_TOAST_MS, toast } from '@/store/toastStore';
import { busyMessage } from '@/utils/busyMessage';
import {
  applicationIdOf,
  buildChildren,
  buildRoleApplications,
  buildRoleAssignments,
  buildTopTree,
  type PermissionNode,
  type RoleAssignments,
} from '@/utils/roleSecurityTree';
import { buildTreeIconReport } from '@/utils/treeIconReport';
import { attachChildren, filterTree, setChecked } from './permissionTree';

export interface Role {
  /** Exactly as the server sent it: " A" and "A" are two roles. */
  name: string;
  /** The name with whitespace collapsed, for display, search and the duplicate check. */
  label: string;
  description?: string;
  /** Added here and not saved yet, so the server does not know it. */
  isNew?: boolean;
}

export type PermissionsStatus =
  /** No role's permissions have been shown yet. */
  | 'none'
  | 'ready'
  /** They could not be loaded. Nothing is shown and saving is blocked: it could remove permissions. */
  | 'failed';

interface RoleSecurityState {
  username: string;
  roles: Role[];
  selected: Role | null;
  /** Role whose permissions the tree shows; lags `selected` while another role loads. */
  displayedRole: string | null;
  status: PermissionsStatus;
  loadingPermissions: boolean;
  saving: boolean;
  /** Mutable nodes; `revision` changes whenever one of them does. */
  tree: PermissionNode[];
  revision: number;
  assignedApplications: number;
  /** Applied filter of the permissions tree */
  filter: string;

  open: (username: string) => Promise<void>;
  close: () => void;
  addRole: (name: string, description: string) => boolean;
  selectRole: (role: Role) => Promise<void>;
  removeRole: (role: Role) => Promise<void>;
  loadPermissions: (role: Role) => Promise<void>;
  clearSelection: () => void;
  toggleExpanded: (node: PermissionNode) => Promise<void>;
  check: (node: PermissionNode, checked: boolean) => void;
  applyFilter: (term: string) => void;
  save: () => Promise<void>;
  /** True, with a message, while a save still reads the tree. */
  isBusySaving: () => boolean;
}

export const roleLabel = (name: string): string => name.replace(/\s+/g, ' ').trim();

/** The service reports a failed role as HTTP 200 with a message such as "Failed to save…". */
const isFailureMessage = (message: unknown): message is string =>
  typeof message === 'string' && /fail|error|unable|not\s+saved|unsuccess|exception/i.test(message);

const explodeFailureText = (error: unknown): string => {
  const reason =
    error instanceof ExplodeApplicationError ? error.message : 'Unable to explode RBS application';
  return `${reason.trim().replace(/\.+$/, '')}. Please reload the permissions and try again.`;
};

let assignments: RoleAssignments = new Map();
/** Load in flight. A newer load, Reset or leaving the screen aborts it. */
let currentLoad: AbortController | null = null;
/** Running explode requests, shared when the same application is needed twice. */
const exploding = new WeakMap<PermissionNode, Promise<void>>();

const EMPTY: Pick<
  RoleSecurityState,
  'selected' | 'displayedRole' | 'status' | 'loadingPermissions' | 'tree' | 'assignedApplications' | 'filter'
> = {
  selected: null,
  displayedRole: null,
  status: 'none',
  loadingPermissions: false,
  tree: [],
  assignedApplications: 0,
  filter: '',
};

export const useRoleSecurityStore = create<RoleSecurityState>()((set, get) => {
  /** Publishes changes made to the nodes. */
  const refresh = () => set((state) => ({ revision: state.revision + 1 }));

  const cancelLoad = () => {
    currentLoad?.abort();
    currentLoad = null;
  };

  /** Loads what can be granted inside an application, once. */
  const loadChildren = (
    application: PermissionNode,
    roleAssignments = assignments,
    signal?: AbortSignal,
  ): Promise<void> => {
    if (application.children) return Promise.resolve();
    const existing = exploding.get(application);
    if (existing) return existing;
    const request = (async () => {
      try {
        const nodes = await explodeRbsApplication(application.label, { signal });
        const own = roleAssignments.get(applicationIdOf(application.rawNode) ?? '') ?? null;
        const children = buildChildren(nodes, own, application);
        attachChildren(application, children);
        logChildren(application.label, children);
      } catch (error) {
        if (!isRequestCancelled(error))
          rbsLog.error('RBS APPLICATION EXPLODE FAILED', error, { application: application.label });
        throw error;
      } finally {
        exploding.delete(application);
      }
    })();
    exploding.set(application, request);
    return request;
  };

  const expand = async (node: PermissionNode) => {
    if (node.isLeaf || node.loading) return;
    if (!node.children) {
      node.loading = true;
      refresh();
      try {
        await loadChildren(node);
      } catch (error) {
        toast.error(explodeFailureText(error), LONG_TOAST_MS);
        return;
      } finally {
        node.loading = false;
        refresh();
      }
    }
    node.opened = true;
    node.expanded = !node.isLeaf;
    refresh();
  };

  const loadAssignments = async (role: Role, signal: AbortSignal) => {
    try {
      return await fetchRoleApplications(role.name, { signal });
    } catch (error) {
      // The server has no assignments for a role it does not know yet; there is nothing to lose
      if (role.isNew && error instanceof RoleAssignmentsError) return [];
      throw error;
    }
  };

  return {
    ...EMPTY,
    username: '',
    roles: [],
    saving: false,
    revision: 0,

    open: async (username) => {
      cancelLoad();
      set({ ...EMPTY, username, roles: [], saving: false });
      await withLoading('Loading roles...', async () => {
        try {
          const names = await fetchRoleNames(username);
          const roles = names.map((name) => ({ name, label: roleLabel(name) })).filter((role) => role.label);
          set({ roles });
          rbsLog.action('ROLES LOADED', { username, count: roles.length });
        } catch (error) {
          rbsLog.error('ROLES LOAD FAILED', error, { username });
          toast.error('Unable to load roles');
        }
      });
    },

    close: cancelLoad,

    isBusySaving: () => {
      if (get().saving) toast.warning('Please wait until the current save finishes');
      return get().saving;
    },

    addRole: (rawName, description) => {
      const name = roleLabel(rawName);
      if (get().roles.some((role) => role.label.toLowerCase() === name.toLowerCase())) {
        toast.warning(`Role "${name}" already exists`);
        return false;
      }
      // There is no create-role call: saving the role's permissions creates it
      set((state) => ({
        roles: [...state.roles, { name, label: name, description: description.trim(), isNew: true }],
      }));
      toast.info(
        `Role "${name}" added to the list. Select it, assign permissions and click Save to create it.`,
        6000,
      );
      rbsLog.action('ROLE ADDED LOCALLY', { role: name, username: get().username });
      return true;
    },

    selectRole: async (role) => {
      if (get().selected?.name === role.name || get().isBusySaving()) return;
      rbsLog.action('ROLE SELECTED', { role: role.name, username: get().username });
      set({ selected: role });
      await get().loadPermissions(role);
    },

    removeRole: async (role) => {
      const context = { role: role.name, username: get().username };
      try {
        const result = await deleteRole(role.name);
        if (String(result.status ?? '').toUpperCase() !== 'SUCCESS') {
          rbsLog.warning('ROLE DELETE FAILED RESPONSE', { ...context, message: result.message });
          toast.error(result.message || 'Failed to delete role');
          return;
        }
        set((state) => ({ roles: state.roles.filter((entry) => entry.name !== role.name) }));
        if (get().selected?.name === role.name) get().clearSelection();
        toast.success(result.message || 'Role deleted successfully');
        rbsLog.action('ROLE DELETED', context);
      } catch (error) {
        rbsLog.error('ROLE DELETE FAILED', error, context);
        toast.error('Failed to delete role');
      }
    },

    clearSelection: () => {
      cancelLoad();
      assignments = new Map();
      set(EMPTY);
    },

    loadPermissions: async (role) => {
      cancelLoad();
      const controller = new AbortController();
      currentLoad = controller;
      const { signal } = controller;
      const { username } = get();
      set({ loadingPermissions: true });
      try {
        await withLoading(busyMessage('Loading applications for', role.label), async () => {
          rbsLog.action('ROLE PERMISSIONS LOAD REQUESTED', { role: role.name, username });
          const [applications, roleApplications] = await Promise.all([
            fetchRbsApplications(username, { signal }),
            loadAssignments(role, signal),
          ]);
          // The previous role's tree stays on screen until the new one is complete
          const nextAssignments = buildRoleAssignments(roleApplications);
          const tree = buildTopTree(applications, nextAssignments);
          await Promise.all(
            tree.filter((node) => node.assigned).map((node) => loadChildren(node, nextAssignments, signal)),
          );
          if (signal.aborted) throw new RequestCancelledError();

          assignments = nextAssignments;
          if (get().filter) filterTree(tree, get().filter);
          set({
            tree,
            displayedRole: role.name,
            status: 'ready',
            assignedApplications: nextAssignments.size,
          });
          rbsLog.action('ROLE PERMISSIONS LOADED', {
            role: role.name,
            username,
            applications: tree.length,
            assignedApplications: nextAssignments.size,
          });
        });
      } catch (error) {
        if (signal.aborted) {
          rbsLog.info('ROLE PERMISSIONS LOAD CANCELLED', { role: role.name });
          return;
        }
        rbsLog.error('ROLE PERMISSIONS LOAD FAILED', error, { role: role.name, username });
        // Never leave the previous role's tree under the newly selected role
        assignments = new Map();
        set({ tree: [], displayedRole: role.name, status: 'failed', assignedApplications: 0 });
        if (error instanceof ExplodeApplicationError) toast.error(explodeFailureText(error), LONG_TOAST_MS);
        else {
          const reason = error instanceof RoleAssignmentsError ? ` (${error.message})` : '';
          toast.error(`Unable to load role applications${reason}`, reason ? LONG_TOAST_MS : undefined);
        }
      } finally {
        if (currentLoad === controller) {
          // Stops this load's other requests after a failure
          controller.abort();
          currentLoad = null;
          set({ loadingPermissions: false });
        }
      }
    },

    toggleExpanded: async (node) => {
      if (!node.expanded) return expand(node);
      node.expanded = false;
      refresh();
    },

    check: (node, checked) => {
      setChecked(node, checked);
      refresh();
      // Shows what was just granted or removed
      if (node.nodeType === 'APPLICATION' || node.rawNode.application) void expand(node);
    },

    applyFilter: (filter) => {
      filterTree(get().tree, filter);
      set((state) => ({ filter, revision: state.revision + 1 }));
    },

    save: async () => {
      const { selected: role, saving, loadingPermissions, displayedRole, status, tree, username } = get();
      if (!role || saving) return;
      if (loadingPermissions || displayedRole !== role.name) {
        toast.warning(
          'Permissions are still loading for the selected role. Please try again once they appear.',
        );
        return;
      }
      if (status !== 'ready') {
        toast.warning(
          'The permissions of this role could not be loaded, so they cannot be saved. Refresh them first.',
        );
        return;
      }
      if (!username) {
        toast.warning('Unable to build save request — no role or user selected');
        return;
      }

      const context = { role: role.name, username };
      set({ saving: true });
      try {
        await withLoading(busyMessage('Saving permissions for', role.label), async () => {
          await Promise.all(tree.filter((node) => node.checked).map((node) => loadChildren(node)));
          refresh();
          const roleApplications = buildRoleApplications(tree);
          if (!roleApplications.length) {
            toast.warning('No applications selected to save');
            return;
          }
          const answer = await saveRoles({
            userName: username,
            roleObjectsVector: [
              { USER_NAME: username, ROLE_NAME: role.name, t_gps_role_applications: roleApplications },
            ],
          });
          const message = answer.error ?? answer[role.name];
          if (answer.error || isFailureMessage(message)) {
            const text = typeof message === 'string' ? message : 'Failed to save role definitions';
            rbsLog.error('ROLE PERMISSIONS SAVE FAILED RESPONSE', new Error(text), context);
            toast.error(text, LONG_TOAST_MS);
            return;
          }
          toast.success(
            typeof message === 'string' && message ? message : 'Role definitions successfully saved',
          );
          rbsLog.action('ROLE PERMISSIONS SAVED', { ...context, applications: roleApplications.length });
          const saved = { ...role, isNew: false };
          set((state) => ({
            selected: saved,
            roles: state.roles.map((entry) => (entry.name === role.name ? saved : entry)),
          }));
          await get().loadPermissions(saved);
        });
      } catch (error) {
        rbsLog.error('ROLE PERMISSIONS SAVE FAILED', error, context);
        if (error instanceof ExplodeApplicationError) toast.error(explodeFailureText(error), LONG_TOAST_MS);
        else toast.error('Failed to save role definitions');
      } finally {
        set({ saving: false });
      }
    },
  };
});

/** Server ids of a row, for the developer log. */
const idsOf = ({ object }: PermissionNode['rawNode']) =>
  Array.isArray(object)
    ? { id: object[0] }
    : Object.fromEntries(Object.entries(object ?? {}).filter(([key]) => /_ID$/i.test(key)));

function logChildren(applicationName: string, children: PermissionNode[]): void {
  const { summary, items } = buildTreeIconReport(children, {
    childrenOf: (node) => node.children,
    typeOf: (node) => node.nodeType,
    labelOf: (node) => node.label,
    iconOf: (node) => getNodeIconName(node.nodeType),
    isFallbackIcon: (node) => !hasNodeIcon(node.nodeType),
    detailsOf: (node) => ({ assigned: node.assigned || undefined, ...idsOf(node.rawNode) }),
  });
  rbsLog.debug('APPLICATION CHILDREN ICONS', { applicationName, ...summary });
  rbsLog.verbose('APPLICATION CHILDREN DETAILS', { applicationName, items });
}
