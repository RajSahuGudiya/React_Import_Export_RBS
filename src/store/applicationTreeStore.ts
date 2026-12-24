import { create } from 'zustand';
import { parseActionLabels } from '@/constants/actionLabels';
import { getNodeIconName, hasNodeIcon } from '@/constants/nodeIcons';
import { importExportLog } from '@/logging';
import { explodeApplication, fetchActionLabels, fetchApplications } from '@/services/applicationService';
import type { AppTreeNode, NodeAction } from '@/types/tree';
import { toApplicationNodes, toChildNodes } from '@/utils/applicationTree';
import { errorMessage } from '@/utils/errors';
import { buildTreeIconReport } from '@/utils/treeIconReport';
import { withLoading } from './loadingStore';
import { LONG_TOAST_MS, toast } from './toastStore';

/** The application tree of the Import/Export and Export screens. */
interface ApplicationTreeState {
  applications: AppTreeNode[];
  /** Why the list is empty after a failed load. */
  loadError: string | null;
  expandedIds: ReadonlySet<string>;
  /** Applications whose children are loading (spinner on the row). */
  loadingIds: ReadonlySet<string>;
  selected: AppTreeNode | null;
  /** Actions the server allows for the selected item. */
  actions: NodeAction[];
  loadingActions: boolean;
  /** Text of the applied application filter. */
  search: string;

  /** Starts a screen: nothing selected, opened or filtered, and a fresh list. */
  open: () => Promise<void>;
  /** Selects a row; false when it was selected already. */
  select: (node: AppTreeNode) => boolean;
  loadActions: (node: AppTreeNode) => Promise<void>;
  toggle: (id: string) => void;
  /** Loads an application's children the first time, then opens it. */
  explode: (application: AppTreeNode) => Promise<void>;
  /** Applies a filter ('' removes it). Every application goes back to unopened. */
  filter: (search: string) => void;
  /**
   * Reloads the list and reopens the applications that were open, plus the one `focus` belongs to.
   * Handles its own errors, so it can run without being awaited.
   */
  reload: (focus: AppTreeNode | null) => Promise<void>;
}

// Answers can arrive out of order; each request remembers these and drops a late answer.
let listRequest = 0;
let actionsRequest = 0;
/** Changes whenever the rows are replaced. Row ids are list positions, so an id is only valid within one version. */
let treeVersion = 0;
/** "version:id" → running request, shared by a second click on the same row. */
const running = new Map<string, Promise<void>>();

const NOTHING_SELECTED: Pick<ApplicationTreeState, 'selected' | 'actions' | 'loadingActions'> = {
  selected: null,
  actions: [],
  loadingActions: false,
};
const without = (ids: ReadonlySet<string>, id: string) => new Set([...ids].filter((entry) => entry !== id));

export const useApplicationTreeStore = create<ApplicationTreeState>()((set, get) => {
  const replaceRows = (applications: AppTreeNode[], loadError: string | null) => {
    treeVersion++;
    set({ applications, loadError, loadingIds: new Set() });
  };

  const loadList = async () => {
    const request = ++listRequest;
    await withLoading('Loading applications...', async () => {
      try {
        const applications = await fetchApplications();
        if (request !== listRequest) return;
        importExportLog.action('APPLICATION TREE LOADED', { count: applications.length });
        replaceRows(toApplicationNodes(applications), null);
      } catch (error) {
        importExportLog.error('APPLICATION TREE LOAD FAILED', error);
        if (request !== listRequest) return;
        const text = 'Unable to load applications. Click Refresh to try again.';
        replaceRows([], text);
        toast.error(`${text} (${errorMessage(error, 'request failed')})`, LONG_TOAST_MS);
      }
    });
  };

  const runExplode = async ({ id, label }: AppTreeNode) => {
    const version = treeVersion;
    const isCurrent = () => version === treeVersion;
    set((state) => ({ loadingIds: new Set(state.loadingIds).add(id) }));
    try {
      const nodes = await explodeApplication(label);
      importExportLog.action('APPLICATION EXPLODED', { applicationName: label, count: nodes.length });
      if (!isCurrent()) return;
      const children = toChildNodes(nodes, id, { applicationName: label });
      set((state) => ({
        applications: state.applications.map((entry) =>
          entry.id === id ? { ...entry, children, exploded: true } : entry,
        ),
        expandedIds: children.length ? new Set(state.expandedIds).add(id) : state.expandedIds,
      }));
      logChildren(label, children);
    } catch (error) {
      importExportLog.error('APPLICATION EXPLODE FAILED', error, { applicationName: label });
      if (isCurrent()) {
        toast.error(
          `Unable to load "${label}". Click it again to retry. (${errorMessage(error, 'request failed')})`,
          LONG_TOAST_MS,
        );
      }
    } finally {
      if (isCurrent()) set((state) => ({ loadingIds: without(state.loadingIds, id) }));
    }
  };

  return {
    applications: [],
    loadError: null,
    expandedIds: new Set(),
    loadingIds: new Set(),
    ...NOTHING_SELECTED,
    search: '',

    open: async () => {
      actionsRequest++;
      set({ ...NOTHING_SELECTED, expandedIds: new Set(), search: '' });
      await loadList();
    },

    select: (node) => {
      if (get().selected?.id === node.id) return false;
      actionsRequest++;
      set({ selected: node, actions: [], loadingActions: false });
      return true;
    },

    loadActions: async ({ label, type }) => {
      const request = ++actionsRequest;
      set({ actions: [], loadingActions: true });
      let actions: NodeAction[] = [];
      try {
        actions = parseActionLabels(await fetchActionLabels(label, type));
        importExportLog.action('NODE ACTIONS LOADED', {
          nodeName: label,
          nodeType: type,
          count: actions.length,
        });
      } catch (error) {
        importExportLog.error('NODE ACTIONS LOAD FAILED', error, { nodeName: label, nodeType: type });
      }
      if (request === actionsRequest) set({ actions, loadingActions: false });
    },

    toggle: (id) =>
      set(({ expandedIds }) => ({
        expandedIds: expandedIds.has(id) ? without(expandedIds, id) : new Set(expandedIds).add(id),
      })),

    explode: (application) => {
      if (application.type !== 'APPLICATION' || application.exploded) return Promise.resolve();
      const key = `${treeVersion}:${application.id}`;
      const existing = running.get(key);
      if (existing) return existing;
      const request = runExplode(application).finally(() => running.delete(key));
      running.set(key, request);
      return request;
    },

    filter: (search) => {
      actionsRequest++;
      replaceRows(
        get().applications.map((entry) =>
          entry.exploded ? { ...entry, children: [], exploded: false } : entry,
        ),
        get().loadError,
      );
      set({ ...NOTHING_SELECTED, expandedIds: new Set(), search });
    },

    reload: async (focus) => {
      const { applications, expandedIds, explode } = get();
      const reopen = new Set(
        applications.filter((entry) => expandedIds.has(entry.id)).map((entry) => entry.label),
      );
      if (focus?.applicationName) reopen.add(focus.applicationName);

      actionsRequest++;
      set({ ...NOTHING_SELECTED });
      await loadList();
      set({ expandedIds: new Set() });
      // One at a time: the servlet rejects explode calls when too many are in flight
      for (const name of reopen) {
        const application = get().applications.find((entry) => entry.label === name);
        if (application) await explode(application);
      }
    },
  };
});

/** Developer log of what an opened application shows, with the types that have no icon of their own. */
function logChildren(applicationName: string, children: AppTreeNode[]): void {
  const { summary, items } = buildTreeIconReport(children, {
    childrenOf: (node) => node.children,
    typeOf: (node) => node.type,
    labelOf: (node) => node.label,
    iconOf: (node) => getNodeIconName(node.type),
    isFallbackIcon: (node) => !hasNodeIcon(node.type),
    detailsOf: ({
      label: _label,
      type: _type,
      rawData: _raw,
      children: _children,
      applicationName: _name,
      ...details
    }) => details,
  });
  importExportLog.debug('APPLICATION CHILDREN ICONS', { applicationName, ...summary });
  importExportLog.verbose('APPLICATION CHILDREN DETAILS', { applicationName, items });
}

/** After an action: reloads in the background, so the action's own overlay ends with the action. */
export const refreshAfterAction = (
  focus: AppTreeNode | null = useApplicationTreeStore.getState().selected,
): void => void useApplicationTreeStore.getState().reload(focus);
