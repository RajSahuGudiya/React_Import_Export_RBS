import { Outlet, useLocation, useMatches, useNavigate } from 'react-router';
import { ConfirmHost } from '@/components/base/MessageBox';
import { ToastHost } from '@/components/base/ToastHost';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { useSessionCheck } from '@/hooks/useSessionCheck';
import { useSessionInactivity } from '@/hooks/useSessionInactivity';
import type { RouteHandle } from '@/routes/routeHandle';
import { AppHeader } from './AppHeader';

/** Header, current screen and the app-wide layers (loading, messages, confirmations, session). */
export function RootLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const isPublic = useMatches().some((match) => (match.handle as RouteHandle | undefined)?.public);
  const leaveTo = (path: string) => void navigate(path, { replace: true });

  useSessionCheck({ search, isPublic, onInvalid: () => leaveTo('/invalid-session') });
  const inactivity = useSessionInactivity({
    enabled: !isPublic,
    page: pathname + search,
    onExpired: () => leaveTo('/page-expired'),
  });

  return (
    <div className="flex h-full flex-col bg-canvas text-fg">
      <AppHeader />
      <main className="min-h-0 flex-1 overflow-auto p-1 max-sm:p-1.5">
        <div key={pathname} className="h-full transition-opacity duration-200 starting:opacity-0">
          <Outlet />
        </div>
      </main>
      <LoadingOverlay />
      <ToastHost />
      <ConfirmHost />
      <ConfirmDialog
        open={inactivity.warning !== null}
        title="Warning"
        message={inactivity.message}
        confirmText="Yes"
        cancelText="No"
        confirmType="primary"
        closable={false}
        onConfirm={inactivity.stay}
        onCancel={inactivity.expire}
      />
    </div>
  );
}
