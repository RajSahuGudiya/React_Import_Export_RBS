import {
  LOG_LEVELS,
  formatLogEntry,
  safeJson,
  type LogConfig,
  type LogEntry,
  type LogSink,
} from './logTypes';

/** Writes to the browser console. verbose/debug use console.log: browsers hide console.debug by default. */
export class ConsoleSink implements LogSink {
  write(entry: LogEntry): void {
    const line = formatLogEntry(entry);
    if (entry.level === 'warning') console.warn(line);
    else if (entry.levelValue >= LOG_LEVELS.error) console.error(line);
    else if (entry.level === 'info') console.info(line);
    else console.log(line);
  }
}

const PREFIX = 'ew_log_';
const INDEX_KEY = 'ew_log_index';
const COUNT_KEY = 'ew_log_count';
const RETENTION_KEY = 'ew_log_last_cleanup';
const ONE_DAY_MS = 86_400_000;

const readNumber = (key: string) => Number(localStorage.getItem(key) || '0');

const isQuotaError = (error: unknown): boolean =>
  error instanceof DOMException &&
  (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

/** Ring buffer in localStorage, the source of "Download LOG". */
export class StorageSink implements LogSink {
  constructor(private config: LogConfig) {}

  write(entry: LogEntry): void {
    try {
      this.append(this.serialize(entry));
      this.applyRetention();
    } catch (error) {
      // localStorage is shared with the main application (it keeps the session keys there):
      // when it is full, give this log's space back.
      if (isQuotaError(error)) this.clear();
    }
  }

  readAll(): LogEntry[] {
    try {
      const max = this.config.maxStoredEntries;
      const count = readNumber(COUNT_KEY);
      const head = readNumber(INDEX_KEY);
      const entries: LogEntry[] = [];
      for (let i = 0; i < count; i++) {
        const raw = localStorage.getItem(`${PREFIX}${(head - count + i + max * 2) % max}`);
        if (raw) entries.push(JSON.parse(raw) as LogEntry);
      }
      return entries;
    } catch {
      return [];
    }
  }

  clear(): void {
    for (let i = 0; i < this.config.maxStoredEntries; i++) localStorage.removeItem(`${PREFIX}${i}`);
    [INDEX_KEY, COUNT_KEY, RETENTION_KEY].forEach((key) => localStorage.removeItem(key));
  }

  private append(serialized: string): void {
    const max = this.config.maxStoredEntries;
    const index = readNumber(INDEX_KEY);
    localStorage.setItem(`${PREFIX}${index % max}`, serialized);
    localStorage.setItem(INDEX_KEY, String((index + 1) % max));
    localStorage.setItem(COUNT_KEY, String(Math.min(readNumber(COUNT_KEY) + 1, max)));
  }

  /** JSON for one entry; an oversized entry keeps its header fields and a metadata preview. */
  private serialize(entry: LogEntry): string {
    const limit = this.config.maxStoredEntryChars;
    const full = JSON.stringify(entry);
    if (full.length <= limit) return full;

    const quarter = Math.floor(limit / 4);
    const cut = (text: string, chars: number) =>
      text.length > chars ? `${text.slice(0, chars)}…[truncated]` : text;
    return JSON.stringify({
      ...entry,
      message: cut(entry.message, quarter),
      metadata: {
        truncated: true,
        originalChars: full.length,
        preview: cut(safeJson(entry.metadata), quarter),
      },
      stackTrace: entry.stackTrace && cut(entry.stackTrace, quarter),
      error: entry.error && { ...entry.error, message: cut(entry.error.message, quarter / 2), stack: null },
    });
  }

  /** Once a day, drops entries older than retentionDays. */
  private applyRetention(): void {
    const now = Date.now();
    if (now - readNumber(RETENTION_KEY) < ONE_DAY_MS) return;
    const cutoff = now - this.config.retentionDays * ONE_DAY_MS;
    const fresh = this.readAll().filter((entry) => new Date(entry.timestamp).getTime() >= cutoff);
    this.clear();
    localStorage.setItem(RETENTION_KEY, String(now));
    fresh.forEach((entry) => this.append(this.serialize(entry)));
  }
}

/** Sends batches to loggerRemoteEndpoint (import-export.properties), with exponential back-off. */
export class RemoteSink implements LogSink {
  private queue: LogEntry[] = [];
  private uploading = false;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private config: LogConfig) {
    this.timer = setInterval(() => void this.flush(), config.flushEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  write(entry: LogEntry): void {
    this.queue.push(entry);
    if (this.queue.length >= this.config.batchSize || entry.levelValue >= LOG_LEVELS.critical) {
      queueMicrotask(() => void this.flush());
    }
  }

  async flush(): Promise<void> {
    if (this.uploading || this.queue.length === 0) return;
    this.uploading = true;
    let failures = 0;
    while (this.queue.length > 0 && failures <= this.config.maxRetries) {
      const batch = this.queue.slice(0, this.config.batchSize);
      if (await this.upload(batch)) {
        this.queue.splice(0, batch.length);
        failures = 0;
        continue;
      }
      failures++;
      if (failures > this.config.maxRetries) break;
      const delay = Math.min(this.config.retryBaseDelayMs * 2 ** (failures - 1), 32_000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    this.uploading = false;
  }

  private async upload(batch: LogEntry[]): Promise<boolean> {
    try {
      const response = await fetch(this.config.remoteEndpoint ?? '', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Log-Source': 'tri2-import-export-react' },
        body: JSON.stringify({ logs: batch, batchSize: batch.length, uploadedAt: new Date().toISOString() }),
        keepalive: batch.length <= 10,
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
