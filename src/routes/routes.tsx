import { useEffect } from 'react';
import { useRouteError, type RouteObject } from 'react-router';
import { RootLayout } from '@/components/layout/RootLayout';
import { getAppConfig } from '@/config/appConfig';
import { navigationLog } from '@/logging';
import {
  AccessDenied,
  InvalidSession,
  MissingParams,
  NotFound,
  PageExpired,
  PropertiesNotFound,
} from '@/pages/status/StatusPages';
import { UnexpectedError } from '@/pages/status/UnexpectedError';
import { requireAccess } from './requireAccess';
import type { RouteHandle } from './routeHandle';

/** A screen failed to load (network, or files replaced by a new deployment) or to render. */
function RouteError() {
  const error = useRouteError();
  useEffect(
    () => navigationLog.error('PAGE LOAD FAILED', error, { path: window.location.pathname }),
    [error],
  );
  return <UnexpectedError />;
}

const screen = (path: string, title: string, lazy: RouteObject['lazy']): RouteObject =>
  ({
    path,
    lazy,
    loader: requireAccess,
    handle: { title } satisfies RouteHandle,
    ErrorBoundary: RouteError,
    HydrateFallback: () => null,
  }) as RouteObject;

const page = (path: string, Component: () => React.ReactNode, title?: string): RouteObject => ({
  path,
  Component,
  handle: { title, public: true } satisfies RouteHandle,
});

/** Demo mode has no main application to open the screens from, so "/" lists them. */
const root = (): RouteObject =>
  getAppConfig().localDemoMode
    ? {
        path: '/',
        lazy: async () => ({ Component: (await import('@/mocks/DemoHome')).DemoHome }),
        handle: { public: true } satisfies RouteHandle,
        ErrorBoundary: RouteError,
        HydrateFallback: () => null,
      }
    : page('/', NotFound);

/** The screens load on demand: a user normally opens only one of them. */
export const createRoutes = (): RouteObject[] => [
  {
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      root(),
      screen('/import-export', 'Import/Export', async () => ({
        Component: (await import('@/pages/importExport/ImportExportPage')).ImportExportPage,
      })),
      screen('/export', 'Export', async () => ({
        Component: (await import('@/pages/export/ExportPage')).ExportPage,
      })),
      screen('/role-based-security', 'Role Based Security', async () => ({
        Component: (await import('@/pages/roleSecurity/RoleSecurityPage')).RoleSecurityPage,
      })),
      page('/missing-params', MissingParams),
      page('/invalid-session', InvalidSession, 'Invalid Session'),
      page('/page-expired', PageExpired, 'Page Expired'),
      page('/access-denied', AccessDenied),
      page('/properties-not-found', PropertiesNotFound, 'Properties Not Found'),
      page('*', NotFound),
    ],
  },
];
