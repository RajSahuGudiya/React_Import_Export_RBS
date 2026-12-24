import { appLogger } from './appLogger';

type Metadata = Record<string, unknown>;

/**
 * One logger per area of the app. `action` is something the user did (logged at info);
 * debug and verbose entries are written in developer mode only.
 */
export function createLogger(module: string) {
  return Object.freeze({
    verbose: (message: string, metadata?: Metadata) =>
      appLogger.write('verbose', message, { module, metadata }),
    debug: (message: string, metadata?: Metadata) => appLogger.write('debug', message, { module, metadata }),
    info: (message: string, metadata?: Metadata) => appLogger.write('info', message, { module, metadata }),
    action: (message: string, metadata?: Metadata) => appLogger.write('info', message, { module, metadata }),
    warning: (message: string, metadata?: Metadata) =>
      appLogger.write('warning', message, { module, metadata }),
    error: (message: string, error: unknown, metadata?: Metadata) =>
      appLogger.write('error', message, { module, error, metadata }),
  });
}

export const appLog = createLogger('App');
export const configLog = createLogger('Config');
export const authLog = createLogger('Auth');
export const navigationLog = createLogger('Navigation');
export const apiLog = createLogger('API');
export const importExportLog = createLogger('ImportExport');
export const exportLog = createLogger('Export');
export const rbsLog = createLogger('RoleBasedSecurity');
export const loggingLog = createLogger('Logging');

export { appLogger } from './appLogger';
export { isLogLevel, type LogLevelName } from './logTypes';
