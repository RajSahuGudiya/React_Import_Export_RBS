import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { initDataProvider } from '@/api/dataProvider';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { getAppConfig } from '@/config/appConfig';
import { getLoggerRuntimeConfig, loadContextPathConfig } from '@/config/runtimeConfig';
import { appLog, appLogger } from '@/logging';
import { createRoutes } from '@/routes/routes';
import { trackNavigation } from '@/routes/navigationEffects';
import { initTheme } from '@/store/themeStore';
import { errorMessage } from '@/utils/errors';
import './styles/index.css';

const container = document.getElementById('app') as HTMLElement;

async function start(): Promise<void> {
  const { developerMode, localDemoMode } = getAppConfig();
  initTheme();
  try {
    await loadContextPathConfig();
  } catch {
    // Already logged by the loader; protected routes show "Properties are not found"
    appLog.warning('STARTING WITHOUT RUNTIME CONFIGURATION');
  }
  const loggerConfig = getLoggerRuntimeConfig();
  const requestedLevel = new URLSearchParams(window.location.search).get('html_logger_level');
  appLogger.init({
    ...loggerConfig,
    developerMode,
    logLevel: developerMode ? requestedLevel || 'verbose' : loggerConfig.logLevel,
  });
  appLog.debug('APPLICATION MODES', { developerMode, localDemoMode });

  await initDataProvider();
  const router = createBrowserRouter(createRoutes(), { basename: import.meta.env.BASE_URL });
  trackNavigation(router);
  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </StrictMode>,
  );
}

start().catch((error: unknown) => {
  // Nothing is mounted yet (typically an invalid VITE_* value), so write the message directly
  container.textContent = errorMessage(error, 'The application could not start.');
  container.style.padding = '24px';
  console.error(error);
});
