import { RequestCancelledError, getDataProvider, type RequestOptions } from '@/api/dataProvider';
import { getExplodeRbsConcurrencyLimit } from '@/config/runtimeConfig';
import type { RoleApplication, SaveRolesRequest, ServletNode, ServletResult } from '@/types/servlet';
import { bodyFailureMessage, asResult } from './servletResult';

/** ws=getRoles: each row is an array whose first value is the role name. */
export async function fetchRoleNames(username: string): Promise<string[]> {
  const data = await getDataProvider().send('getRoles', { username });
  const failure = bodyFailureMessage(data, 'Unable to load roles');
  if (failure) throw new Error(failure);
  return Array.isArray(data)
    ? data.map((row: unknown) => String((Array.isArray(row) ? row[0] : null) ?? ''))
    : [];
}

/** ws=getApplicationsForRBS: every application the user may grant. */
export async function fetchRbsApplications(
  username: string,
  options?: RequestOptions,
): Promise<ServletNode[]> {
  const data = await getDataProvider().send('getApplicationsForRBS', { username }, options);
  const failure = bodyFailureMessage(data, 'Unable to load applications');
  if (failure) throw new Error(failure);
  return listFrom<ServletNode>(data, 'applications');
}

/**
 * ws=getRoleApplicationsForGivenRole: what the role is assigned to. A body that reports an error is
 * a failure, never an empty role: saving on top of an empty tree could remove the role's permissions.
 */
export async function fetchRoleApplications(
  role: string,
  options?: RequestOptions,
): Promise<RoleApplication[]> {
  const data = await getDataProvider().send('getRoleApplicationsForGivenRole', { role }, options);
  const failure = bodyFailureMessage(data, 'Unable to load role applications');
  if (failure) throw new RoleAssignmentsError(failure);
  return listFrom<RoleApplication>(data, 't_gps_role_applications');
}

/** The server answered, but could not give the role's assignments. */
export class RoleAssignmentsError extends Error {}

/** The answer itself, or the list it wraps. */
function listFrom<T>(data: unknown, wrapper: string): T[] {
  if (Array.isArray(data)) return data as T[];
  const object = (data ?? {}) as Record<string, unknown>;
  const list = Array.isArray(object[wrapper]) ? object[wrapper] : object.data;
  return Array.isArray(list) ? (list as T[]) : [];
}

export class ExplodeApplicationError extends Error {
  constructor(
    message: string,
    readonly applicationName: string,
  ) {
    super(message);
  }
}

/**
 * The servlet rejects explode calls when too many run at once, so they wait here for one of
 * `concurrencyLimit` slots. A cancelled call leaves the queue without taking a slot.
 */
const waiting: (() => void)[] = [];
let slotsInUse = 0;

function acquireSlot(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new RequestCancelledError());
  if (slotsInUse < getExplodeRbsConcurrencyLimit()) {
    slotsInUse++;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const start = () => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    };
    const cancel = () => {
      waiting.splice(waiting.indexOf(start), 1);
      reject(new RequestCancelledError());
    };
    signal?.addEventListener('abort', cancel, { once: true });
    waiting.push(start);
  });
}

/** Hands the slot to the next waiting call, or frees it. */
function releaseSlot(): void {
  const next = waiting.shift();
  if (next) next();
  else slotsInUse--;
}

/** ws=explodeRBSApplication: everything that can be granted inside one application. */
export async function explodeRbsApplication(
  applicationName: string,
  options?: RequestOptions,
): Promise<ServletNode[]> {
  if (!applicationName) throw new Error('Missing applicationName for explodeRBSApplication');
  await acquireSlot(options?.signal);
  try {
    const data = await getDataProvider().send('explodeRBSApplication', { applicationName }, options);
    if (Array.isArray(data)) return data as ServletNode[];
    const { error } = asResult(data);
    throw new ExplodeApplicationError(
      typeof error === 'string' && error ? error : 'Unable to explode RBS application',
      applicationName,
    );
  } finally {
    releaseSlot();
  }
}

/** ws=deleteRoles */
export const deleteRole = async (role: string): Promise<ServletResult> =>
  asResult(await getDataProvider().send('deleteRoles', { roleNames: [role] }));

/** ws=saveRolesAndSendACLMail: the answer maps each role name to a message, or carries `error`. */
export const saveRoles = async (request: SaveRolesRequest): Promise<Record<string, unknown>> =>
  asResult(await getDataProvider().send('saveRolesAndSendACLMail', request)) as Record<string, unknown>;
