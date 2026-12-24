import { useEffect, useEffectEvent } from 'react';
import { navigationLog } from '@/logging';
import { getSessionIdFromParams, isSessionActive, resolveDecodedParams } from '@/utils/urlParams';

interface SessionCheckOptions {
  search: string;
  isPublic: boolean;
  onInvalid: () => void;
}

/**
 * Notices a logout in the main application, which removes its session key from localStorage:
 * at once through the storage event, and again whenever this tab gets focus or becomes visible.
 */
export function useSessionCheck({ search, isPublic, onInvalid }: SessionCheckOptions): void {
  const leave = (reason: string) => {
    // No URL: the query string carries the session id
    navigationLog.warning('REDIRECT TO INVALID SESSION', { from: window.location.pathname, reason });
    onInvalid();
  };
  const check = useEffectEvent(() => {
    if (isPublic || !getSessionIdFromParams(resolveDecodedParams(search))) return;
    if (!isSessionActive(search)) leave('session no longer active');
  });
  const onStorage = useEffectEvent((event: StorageEvent) => {
    const sessionId = getSessionIdFromParams(resolveDecodedParams(search));
    if (event.storageArea !== localStorage || !sessionId) return;
    if ((event.key === sessionId || event.key === null) && !event.newValue)
      leave('logged out in another tab');
  });

  useEffect(() => {
    const onFocus = () => check();
    const onVisibility = () => document.visibilityState === 'visible' && check();
    const storage = (event: StorageEvent) => onStorage(event);
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
