import { getDataProvider } from '@/api/dataProvider';
import { toApiNodeType } from '@/constants/nodeTypes';
import type { ServletFields, ServletNode } from '@/types/servlet';
import { requireList } from './servletResult';

const workflowFlags = new Map<string, unknown>();
const flagKey = (applicationName: string) => applicationName.trim().toUpperCase();

/** ws=getAllApplicationsName. Also remembers each application's workflow mode for the copy requests. */
export async function fetchApplications(): Promise<ServletNode[]> {
  const applications = requireList<ServletNode>(
    await getDataProvider().send('getAllApplicationsName', {}),
    'getAllApplicationsName',
  );
  workflowFlags.clear();
  for (const application of applications) {
    const name =
      (application.object as ServletFields | null | undefined)?.APPLICATION_NAME ?? application.nodeName;
    if (typeof name === 'string') workflowFlags.set(flagKey(name), application.applicationWorkflowEnabled);
  }
  return applications;
}

/** Workflow mode from the last application list; undefined when the application or its flag is unknown. */
export function getWorkflowEnabledFlag(applicationName: string | undefined): boolean | undefined {
  const flag = applicationName ? workflowFlags.get(flagKey(applicationName)) : undefined;
  if (flag === true || flag === 'true') return true;
  if (flag === false || flag === 'false') return false;
  return undefined;
}

/** ws=explodeApplication: the children of one application. */
export async function explodeApplication(applicationName: string): Promise<ServletNode[]> {
  return requireList(
    await getDataProvider().send('explodeApplication', { applicationName }),
    'explodeApplication',
  );
}

/** ws=getItemDetails: labels of the actions the server allows for a node ("" and "_" are separators). */
export async function fetchActionLabels(nodeName: string, nodeType: string): Promise<string[]> {
  const data = (await getDataProvider().send('getItemDetails', {
    nodeName,
    nodeType: toApiNodeType(nodeType),
  })) as { actionCommands?: unknown; statusMessages?: unknown; items?: unknown } | null;
  // The three fields are aliases of the same list
  const labels = data?.actionCommands ?? data?.statusMessages ?? data?.items;
  return Array.isArray(labels) ? labels.filter((label): label is string => typeof label === 'string') : [];
}
