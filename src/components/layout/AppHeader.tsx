import { useEffect } from 'react';
import { useLocation } from 'react-router';
import logoLight from '@/assets/logo.PNG';
import logoDark from '@/assets/logo_transparent.PNG';
import { getAppConfig } from '@/config/appConfig';
import { appLogger } from '@/logging';
import { useThemeStore } from '@/store/themeStore';
import { getUsername } from '@/utils/urlParams';
import { LogLevelMenu } from './LogLevelMenu';
import { StatusMessage } from './StatusMessage';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

const TITLES: Record<string, string> = {
  '/import-export': 'Import/Export',
  '/role-based-security': 'Role Based Security',
  '/export': 'Export',
  '/missing-params': 'Missing Parameters',
  '/invalid-session': 'Invalid Session',
  '/access-denied': 'Access Denied',
  '/properties-not-found': 'Properties Not Found',
};

export function AppHeader() {
  const { pathname, search } = useLocation();
  const isDark = useThemeStore((state) => state.theme === 'dark');
  const username = getUsername(search);

  useEffect(() => appLogger.setUser(username), [username]);

  return (
    <header className="flex h-header shrink-0 items-center gap-3 border-b border-line bg-surface px-3 shadow-card max-sm:gap-2 max-sm:px-2">
      <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:gap-2">
        <img src={isDark ? logoDark : logoLight} alt="Triniti" className="h-5 w-auto shrink-0 max-sm:h-4" />
        <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />
        <h1 className="min-w-0 shrink truncate text-title font-semibold text-fg">
          {TITLES[pathname] ?? 'Tri2 Import/Export'}
        </h1>
        <StatusMessage />
      </div>
      <div className="flex shrink-0 items-center gap-2 max-sm:gap-1.5">
        {getAppConfig().developerMode && <LogLevelMenu />}
        <ThemeToggle />
        <UserMenu username={username} />
      </div>
    </header>
  );
}
