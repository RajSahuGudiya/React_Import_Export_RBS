export type UrlParams = Record<string, string>;

/**
 * Parameters of the current URL. The main application opens this one either with plain
 * parameters or with a single base64 `ED` parameter that carries all of them.
 * Returns null when ED cannot be decoded.
 */
export function resolveDecodedParams(search: string): UrlParams | null {
  const query = Object.fromEntries(new URLSearchParams(search));
  if (query.ED) {
    try {
      return Object.fromEntries(new URLSearchParams(atob(query.ED)));
    } catch {
      return null;
    }
  }
  return {
    ...query,
    ...(query.username && { username: decodeAsciiUsername(query.username) }),
    ...(query.user && { user: decodeAsciiUsername(query.user) }),
  };
}

/**
 * Decodes a username sent as underscore-separated character codes ("117_115_101_114" → "user").
 * Any other value is returned unchanged.
 */
export function decodeAsciiUsername(value: string): string {
  if (!/^\d+(_\d+)+$/.test(value)) return value;
  return value
    .split('_')
    .map((code) => String.fromCharCode(Number(code)))
    .join('');
}

/** Logged-in user for the screens and the header: `user`, then `username`. */
export function getUsername(search: string): string {
  const params = resolveDecodedParams(search);
  return params?.user || params?.username || '';
}

export const getSessionIdFromParams = (params: UrlParams | null): string =>
  params?.SESSION_ID || params?.sessionId || '';

/**
 * A session is active while the main application keeps its key in localStorage;
 * logging out there removes the key.
 */
export function isSessionActive(search: string): boolean {
  const sessionId = getSessionIdFromParams(resolveDecodedParams(search));
  return Boolean(sessionId) && localStorage.getItem(sessionId) !== null;
}
