import { replace, type LoaderFunctionArgs } from 'react-router';
import { getAppConfig } from '@/config/appConfig';
import { isRuntimeConfigLoaded } from '@/config/runtimeConfig';
import { authLog, navigationLog } from '@/logging';
import { authenticateUser } from '@/services/authenticationService';
import type { AuthenticationResult } from '@/types/servlet';
import { getSessionIdFromParams, isSessionActive, resolveDecodedParams } from '@/utils/urlParams';

/**
 * Loader of every protected screen: configuration, required parameters, active session, then the
 * server's own check.
 *
 * Local development only: with developer mode on, the dev server (`npm run dev`) also accepts a link
 * without a session id, such as `/export?user=first.last`. There is no session to check then.
 * `import.meta.env.DEV` is false in every build, so a deployed app always runs the full check.
 */
export async function requireAccess({ request }: LoaderFunctionArgs): Promise<null> {
  const url = new URL(request.url);
  if (!isRuntimeConfigLoaded()) throw replace('/properties-not-found');

  const params = resolveDecodedParams(url.search);
  const required = {
    username: params?.username || params?.user,
    sessionId: getSessionIdFromParams(params),
    applicationName: params?.applicationname,
    // Older links use customSetName
    customLink: params?.customSetName || params?.customlink,
  };
  const { username, sessionId, applicationName, customLink } = required;
  if (import.meta.env.DEV && getAppConfig().developerMode && username && !sessionId) {
    authLog.warning('ACCESS CHECK SKIPPED (LOCAL DEVELOPER MODE)', { username, to: url.pathname });
    return null;
  }
  if (!username || !sessionId || !applicationName || !customLink) {
    const missing = Object.entries(required)
      .filter(([, value]) => !value)
      .map(([name]) => name);
    navigationLog.warning('REDIRECT TO MISSING PARAMETERS', { url: url.href, missing });
    throw replace('/missing-params');
  }
  if (!isSessionActive(url.search)) {
    navigationLog.warning('REDIRECT TO INVALID SESSION', { to: url.pathname, username });
    throw replace('/invalid-session');
  }

  const context = { username, applicationName };
  let result: AuthenticationResult;
  try {
    result = await authenticateUser({ username, sessionId, applicationName, customLink });
  } catch (error) {
    authLog.error('Authorization failed', error, context);
    throw replace('/access-denied');
  }
  if (result.AUTHENTICATION !== 'SUCCESS' || result.AUTHORIZATION !== 'SUCCESS') {
    authLog.warning('ACCESS DENIED', {
      ...context,
      authentication: result.AUTHENTICATION,
      access: result.AUTHORIZATION,
    });
    throw replace('/access-denied');
  }
  authLog.info('AUTHENTICATION SUCCESS', { ...context, to: url.pathname });
  return null;
}
