import type { DataRouter } from 'react-router';
import { navigationLog } from '@/logging';
import { useLoadingStore } from '@/store/loadingStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import type { RouteHandle } from './routeHandle';

const DEFAULT_TITLE = 'Triniti Application Suite';

/** "Loading page..." overlay, tab title, status message and log entry for every navigation. */
export function trackNavigation(router: DataRouter): () => void {
  let loading = false;
  let current: string | null = null;

  const update = (state: DataRouter['state']) => {
    const { location, navigation, initialized, matches } = state;
    const changesPage = navigation.state !== 'idle' && navigation.location.pathname !== location.pathname;
    if (!loading && (!initialized || changesPage)) {
      loading = true;
      useLoadingStore.getState().show('Loading page...');
    } else if (loading && initialized && navigation.state === 'idle') {
      loading = false;
      setTimeout(() => useLoadingStore.getState().hide(), 300);
    }

    const url = location.pathname + location.search;
    if (!initialized || url === current) return;
    // Paths only: the query string carries the session id
    navigationLog.debug('ROUTE CHANGED', { from: current?.split('?')[0] ?? null, to: location.pathname });
    // A status message belongs to the page it was shown on
    if (current !== null) useStatusMessageStore.getState().clear();
    current = url;
    document.title = (matches.at(-1)?.route.handle as RouteHandle | undefined)?.title ?? DEFAULT_TITLE;
  };

  update(router.state);
  return router.subscribe(update);
}
