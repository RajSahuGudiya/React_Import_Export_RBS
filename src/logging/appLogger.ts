import {
  LOG_LEVELS,
  formatLogEntry,
  isLogLevel,
  type LogConfig,
  type LogEntry,
  type LogLevelName,
  type LogSink,
} from './logTypes';
import { redactError, redactString, redactValue } from './redaction';
import { ConsoleSink, RemoteSink, StorageSink } from './sinks';
import { saveBlob } from '@/utils/saveBlob';

/** Raw settings: from appConfig (developerMode) and the logger* keys of the properties files. */
export interface LoggerSettings {
  developerMode?: boolean;
  logLevel?: string | null;
  consoleEnabled?: boolean | null;
  storageEnabled?: boolean | null;
  remoteEnabled?: boolean | null;
  remoteEndpoint?: string | null;
  maxStoredEntries?: string | null;
  maxStoredEntryChars?: string | null;
  retentionDays?: string | null;
  batchSize?: string | null;
  retryBaseDelayMs?: string | null;
  maxRetries?: string | null;
  flushEveryMs?: string | null;
}

export interface LogOptions {
  module: string;
  metadata?: Record<string, unknown>;
  error?: unknown;
}

const toNumber = (value: string | null | undefined, fallback: number, min: number): number => {
  if (value === null || value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.trunc(parsed)) : fallback;
};

const isHttpUrl = (value: string): boolean => {
  try {
    return /^https?:$/.test(new URL(value, window.location.origin).protocol);
  } catch {
    return false;
  }
};

export function createLogConfig(settings: LoggerSettings = {}): LogConfig {
  const developerMode = settings.developerMode ?? false;
  const level = settings.logLevel?.trim().toLowerCase();
  const configured = isLogLevel(level)
    ? LOG_LEVELS[level]
    : developerMode
      ? LOG_LEVELS.verbose
      : LOG_LEVELS.info;
  const endpoint = settings.remoteEndpoint?.trim() || null;
  const remoteEndpoint = endpoint && isHttpUrl(endpoint) ? endpoint : null;
  return {
    developerMode,
    // Outside developer mode debug output is never written, whatever the configuration says
    minimumLevel: developerMode ? configured : Math.max(configured, LOG_LEVELS.info),
    consoleEnabled: settings.consoleEnabled ?? true,
    storageEnabled: settings.storageEnabled ?? true,
    remoteEnabled: remoteEndpoint !== null && (settings.remoteEnabled ?? true),
    remoteEndpoint,
    maxStoredEntries: toNumber(settings.maxStoredEntries, 500, 1),
    maxStoredEntryChars: toNumber(settings.maxStoredEntryChars, 2000, 500),
    retentionDays: toNumber(settings.retentionDays, 7, 1),
    batchSize: toNumber(settings.batchSize, 50, 1),
    retryBaseDelayMs: toNumber(settings.retryBaseDelayMs, 2000, 250),
    maxRetries: toNumber(settings.maxRetries, 5, 0),
    flushEveryMs: toNumber(settings.flushEveryMs, 30_000, 1000),
  };
}

type PendingEntry = { level: LogLevelName; message: string; options: LogOptions; timestamp: string };

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

class Logger {
  private config = createLogConfig();
  private initialized = false;
  /** Entries logged before init() (config loading, first navigation); written once the level is known. */
  private pending: PendingEntry[] = [];
  private storage = new StorageSink(this.config);
  private remote: RemoteSink | null = null;
  private sinks: LogSink[] = [];
  private user = '';

  init(settings: LoggerSettings): void {
    this.config = createLogConfig(settings);
    this.storage = new StorageSink(this.config);
    this.remote?.stop();
    this.remote = this.config.remoteEnabled ? new RemoteSink(this.config) : null;
    this.sinks = [
      ...(this.config.consoleEnabled ? [new ConsoleSink()] : []),
      ...(this.config.storageEnabled ? [this.storage] : []),
      ...(this.remote ? [this.remote] : []),
    ];
    if (!this.initialized) this.captureGlobalErrors();
    this.initialized = true;

    this.write('info', 'APPLICATION STARTED', {
      module: 'Logging',
      metadata: {
        screenSize: `${window.innerWidth}x${window.innerHeight}`,
        consoleEnabled: this.config.consoleEnabled,
        storageEnabled: this.config.storageEnabled,
        remoteEnabled: this.config.remoteEnabled,
        minimumLevel: this.levelName,
      },
    });
    const pending = this.pending;
    this.pending = [];
    pending.forEach((entry) => this.write(entry.level, entry.message, entry.options, entry.timestamp));
  }

  setUser(user: string): void {
    this.user = user;
  }

  setLevel(level: LogLevelName): void {
    const value = LOG_LEVELS[level];
    this.config.minimumLevel = this.config.developerMode ? value : Math.max(value, LOG_LEVELS.info);
  }

  get levelName(): LogLevelName {
    const names = Object.keys(LOG_LEVELS) as LogLevelName[];
    return names.find((name) => LOG_LEVELS[name] === this.config.minimumLevel) ?? 'info';
  }

  isEnabled(level: LogLevelName): boolean {
    return LOG_LEVELS[level] >= this.config.minimumLevel;
  }

  /** Never throws: logging must not break the feature that logs. */
  write(
    level: LogLevelName,
    message: string,
    options: LogOptions,
    timestamp = new Date().toISOString(),
  ): void {
    if (!this.initialized) {
      if (this.pending.length < 200) this.pending.push({ level, message, options, timestamp });
      return;
    }
    if (!this.isEnabled(level)) return;
    try {
      const error = redactError(options.error);
      const entry: LogEntry = {
        timestamp,
        level,
        levelValue: LOG_LEVELS[level],
        message: redactString(message),
        module: options.module,
        user: redactString(this.user),
        requestId: newId(),
        metadata: redactValue(options.metadata ?? {}),
        stackTrace: error?.stack ?? null,
        error,
      };
      for (const sink of this.sinks) {
        try {
          sink.write(entry);
        } catch {
          // One failing sink must not stop the others
        }
      }
    } catch {
      // See above
    }
  }

  exportAsText(): string {
    const entries = this.storage.readAll();
    return entries.length
      ? entries.map(formatLogEntry).join('\n')
      : `[INFO] [${new Date().toISOString()}] [anonymous] [Logging] — NO LOGS CAPTURED | metadata={}`;
  }

  download(): void {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    saveBlob(
      new Blob([this.exportAsText()], { type: 'text/plain;charset=utf-8' }),
      `Import_Export_RBS_app_log_${stamp}.txt`,
    );
  }

  private captureGlobalErrors(): void {
    window.addEventListener('error', (event) =>
      this.write('critical', 'Unhandled browser error', {
        module: 'GlobalError',
        error: event.error ?? event.message,
      }),
    );
    window.addEventListener('unhandledrejection', (event) =>
      this.write('critical', 'Unhandled promise rejection', { module: 'GlobalError', error: event.reason }),
    );
  }
}

export const appLogger = new Logger();
