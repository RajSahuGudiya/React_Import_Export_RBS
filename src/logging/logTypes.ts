import type { RedactedError } from './redaction';

export const LOG_LEVELS = { verbose: 0, debug: 1, info: 2, warning: 3, error: 4, critical: 5 } as const;
export type LogLevelName = keyof typeof LOG_LEVELS;

export const isLogLevel = (value: unknown): value is LogLevelName =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOG_LEVELS, value);

export interface LogEntry {
  timestamp: string;
  level: LogLevelName;
  levelValue: number;
  message: string;
  module: string;
  user: string;
  requestId: string;
  metadata: unknown;
  stackTrace: string | null;
  error: RedactedError | null;
}

export interface LogSink {
  write(entry: LogEntry): void;
}

export interface LogConfig {
  developerMode: boolean;
  minimumLevel: number;
  consoleEnabled: boolean;
  storageEnabled: boolean;
  remoteEnabled: boolean;
  remoteEndpoint: string | null;
  maxStoredEntries: number;
  maxStoredEntryChars: number;
  retentionDays: number;
  batchSize: number;
  retryBaseDelayMs: number;
  maxRetries: number;
  flushEveryMs: number;
}

export function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return JSON.stringify({ serialization_error: true });
  }
}

export function formatLogEntry(entry: LogEntry): string {
  const line =
    `[${entry.level.toUpperCase()}] [${entry.timestamp}] [${entry.user || 'anonymous'}] [${entry.module}]` +
    ` — ${entry.message} | metadata=${safeJson(entry.metadata)}`;
  return entry.stackTrace ? `${line}\n${entry.stackTrace}` : line;
}
