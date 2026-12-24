/**
 * Runtime configuration loaded from public/ContextPath.properties.
 * Values are read when the application loads, so each deployment/instance
 * can use its own ContextPath.properties without rebuilding.
 */
import { configLog } from '@/logging';
import { getAppConfig } from './appConfig';

type Properties = Record<string, string>;

// Must match the actual file name under /public (case-sensitive on some servers).
// Do not prefix with "/": the app is deployed in a folder such as /tab/tie/,
// and a leading slash requests the site root (404) instead of that folder.
const CONFIG_FILE = 'ContextPath.properties';
const IMPORT_EXPORT_CONFIG_FILE = 'import-export.properties';
const DEFAULT_CONCURRENCY_LIMIT = 3;
// Servlet calls (explode, save, import) can be slow on large applications; this only
// stops a hung request from keeping the loading overlay up forever.
const DEFAULT_CONNECT_TIMEOUT_MINUTES = 20;
// File uploads get longer: a large .zip on a slow link can legitimately take minutes.
const DEFAULT_UPLOAD_TIMEOUT_MINUTES = 20;
// Header action messages should be brief and must not outlive the current page.
const DEFAULT_SHOW_MESSAGE_TIME_MINUTES = 1;
// Browser inactivity is measured from the last pointer, keyboard, scroll or touch activity.
const DEFAULT_SESSION_TIMEOUT_MINUTES = 5;

/**
 * Public files are deployed next to index.html. Resolve them against the page
 * URL so /tab/tie/ContextPath.properties and /tab/tie/import-export.properties
 * are both requested from that folder.
 */
function publicFileUrl(fileName: string): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/' && base !== './') {
    const prefix = base.endsWith('/') ? base : `${base}/`;
    return `${prefix}${fileName}`;
  }
  return new URL(fileName, document.baseURI).href;
}

/** In-memory config after loadContextPathConfig(). */
let config: Properties | null = null;

/**
 * Parses a .properties-style string into a key-value object.
 */
export function parseProperties(text: string): Properties {
  const out: Properties = {};
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (key) out[key] = value;
  }
  return out;
}

/**
 * Ensures required keys exist in the parsed properties; throws if any are missing.
 */
function validateRequiredKeys(props: Properties): void {
  const requiredKeys = ['fdtServerURL', 'viewerServerURL', 'servleturl'];
  const missing = requiredKeys.filter((k) => !(k in props) || props[k] === '');
  if (missing.length > 0) {
    throw new Error(`[runtimeConfig] Missing required keys in contextPath.properties: ${missing.join(', ')}`);
  }
}

/**
 * Applies defaults for optional keys.
 */
function applyOptionalDefaults(props: Properties): void {
  props.concurrencyLimit = String(parseConcurrencyLimit(props.concurrencyLimit));
}

function parseConcurrencyLimit(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? '').trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_CONCURRENCY_LIMIT;
  return parsed;
}

function toOptionalBoolean(value: string | null): boolean | null {
  if (value === undefined || value === null || value === '') return null;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false;
  return null;
}

function firstConfigValue(...keys: string[]): string | null {
  if (config == null) return null;
  for (const key of keys) {
    const value = config[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}

/**
 * Fetches ContextPath.properties from the app origin, parses it, validates required keys,
 * applies optional defaults, and stores the result in memory. Call once before mounting the app.
 */
export async function loadContextPathConfig(): Promise<Properties> {
  config = null;

  const url = publicFileUrl(CONFIG_FILE);
  // Fetch the properties file from the app folder (local dev or deployed server).
  let text: string;
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`[runtimeConfig] Failed to load ${url} (HTTP ${response.status})`);
    }
    text = await response.text();
  } catch (err) {
    configLog.error('CONFIG FILE NOT LOADED', err, { file: CONFIG_FILE, url });
    throw err;
  }

  // Parse key=value lines, merge optional app settings, apply defaults, then validate required keys.
  const parsed = mergeProperties(parseProperties(text), await loadImportExportProperties());
  applyOptionalDefaults(parsed);
  try {
    validateRequiredKeys(parsed);
  } catch (err) {
    configLog.error('CONFIG INVALID', err, { file: CONFIG_FILE });
    throw err;
  }

  config = parsed;
  // The settings in effect, first thing to check when diagnosing an environment
  configLog.info('CONFIG LOADED', {
    servleturl: config.servleturl,
    httpRequestType: getServletRequestMethod(),
    // In minutes, the unit import-export.properties uses
    connectTimeout: getConnectTimeoutMs() / 60000,
    uploadTimeout: getUploadTimeoutMs() / 60000,
    showMessageTime: getShowMessageTimeMs() / 60000,
    sessionTimeout: getSessionTimeoutMs() / 60000,
    concurrencyLimit: getExplodeRbsConcurrencyLimit(),
  });
  return config;
}

/**
 * One config object with every key from both files. A key set in both keeps its
 * ContextPath.properties value, so a stray servleturl (or any other server key) in
 * import-export.properties can never redirect the app; the overlap is logged by key name.
 */
function mergeProperties(contextPathProps: Properties, importExportProps: Properties): Properties {
  const conflicting = Object.keys(importExportProps).filter(
    (key) => key in contextPathProps && contextPathProps[key] !== importExportProps[key],
  );
  // Key names only, never values
  if (conflicting.length > 0) {
    configLog.warning('CONFIG KEY IN BOTH FILES, USING CONTEXTPATH VALUE', {
      keys: conflicting,
      ignoredFile: IMPORT_EXPORT_CONFIG_FILE,
      usedFile: CONFIG_FILE,
    });
  }
  return { ...importExportProps, ...contextPathProps };
}

export function isRuntimeConfigLoaded() {
  return config != null;
}

/**
 * Returns the in-memory runtime config. Must only be called after loadContextPathConfig() has completed.
 */
export function getConfig(): Properties {
  if (config == null) {
    throw new Error(
      'Runtime config not loaded. Ensure loadContextPathConfig() is awaited in main.tsx before the app mounts.',
    );
  }
  return config;
}

/**
 * Full servlet URL: servleturl from ContextPath.properties, on VITE_API_BASE_URL when one is set.
 * An absolute servleturl is used as it is.
 */
export function getServletUrl(): string {
  const { servleturl } = getConfig();
  const { apiBaseUrl } = getAppConfig();
  if (!apiBaseUrl || /^https?:\/\//i.test(servleturl)) return servleturl;
  return `${apiBaseUrl}/${servleturl.replace(/^\/+/, '')}`;
}

/**
 * Loads public/import-export.properties. A missing file or a missing
 * concurrencyLimit key is not a startup error; the limit defaults to 3.
 */
async function loadImportExportProperties(): Promise<Properties> {
  const url = publicFileUrl(IMPORT_EXPORT_CONFIG_FILE);
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      configLog.warning('OPTIONAL CONFIG FILE NOT LOADED, USING DEFAULTS', {
        file: IMPORT_EXPORT_CONFIG_FILE,
        url,
        status: response.status,
      });
      return {};
    }
    return parseProperties(await response.text());
  } catch (err) {
    configLog.warning('OPTIONAL CONFIG FILE NOT LOADED, USING DEFAULTS', {
      file: IMPORT_EXPORT_CONFIG_FILE,
      url,
      error: err instanceof Error ? err.message : String(err),
    });
    return {};
  }
}

/** In-flight explodeRBSApplication limit from import-export.properties, or 3. */
export function getExplodeRbsConcurrencyLimit() {
  if (config == null) return DEFAULT_CONCURRENCY_LIMIT;
  return parseConcurrencyLimit(config.concurrencyLimit);
}

/** Minutes from the properties file (decimals allowed) → milliseconds for axios. */
function minutesToTimeoutMs(value: string | undefined, fallbackMinutes: number): number {
  const text = String(value ?? '').trim();
  const minutes = text === '' ? NaN : Number(text);
  const resolved = Number.isFinite(minutes) && minutes > 0 ? minutes : fallbackMinutes;
  return Math.round(resolved * 60000);
}

/** Timeout for servlet calls in ms, from connectTimeout in import-export.properties (default 20).
 *  Axios timeout covers the whole request: connecting, sending, the server processing, and receiving the response
 */
export function getConnectTimeoutMs() {
  return minutesToTimeoutMs(config?.connectTimeout, DEFAULT_CONNECT_TIMEOUT_MINUTES);
}

/** Timeout for .zip uploads in ms, from uploadTimeout in import-export.properties (default 20). */
export function getUploadTimeoutMs() {
  return minutesToTimeoutMs(config?.uploadTimeout, DEFAULT_UPLOAD_TIMEOUT_MINUTES);
}

/** Time to display header action messages in ms, from showMessageTime in import-export.properties (default 1). */
export function getShowMessageTimeMs() {
  return minutesToTimeoutMs(config?.showMessageTime, DEFAULT_SHOW_MESSAGE_TIME_MINUTES);
}

/**
 * Total time without browser activity before the UI asks whether to continue.
 * Read from sessionTimeout in import-export.properties; defaults to 5 minutes.
 */
export function getSessionTimeoutMs() {
  return minutesToTimeoutMs(config?.sessionTimeout, DEFAULT_SESSION_TIMEOUT_MINUTES);
}

/**
 * HTTP method for the servlet calls that currently send jsonRequest in the URL
 * (import, delete, moveTo, copy, paste, makeacopy, export), from httpRequestType
 * in import-export.properties.
 *
 * GET (default, also for a missing or unknown value): the existing requests, unchanged.
 * POST: jsonRequest goes in a form body, like getRoles and the other POST calls; switch
 * only once the backend supports POST for every one of those ws values.
 */
export function getServletRequestMethod(): 'GET' | 'POST' {
  return String(config?.httpRequestType ?? '')
    .trim()
    .toUpperCase() === 'POST'
    ? 'POST'
    : 'GET';
}

export function getLoggerRuntimeConfig() {
  if (config == null) return {};

  return {
    logLevel: firstConfigValue('loggerLevel', 'LogLevel', 'logLevel'),
    consoleEnabled: toOptionalBoolean(firstConfigValue('loggerConsoleEnabled', 'LoggerConsoleEnabled')),
    storageEnabled: toOptionalBoolean(firstConfigValue('loggerStorageEnabled', 'LoggerStorageEnabled')),
    remoteEnabled: toOptionalBoolean(firstConfigValue('loggerRemoteEnabled', 'LoggerRemoteEnabled')),
    remoteEndpoint: firstConfigValue(
      'loggerRemoteEndpoint',
      'LoggerRemoteEndpoint',
      'remoteLoggingEndpoint',
      'RemoteLoggingEndpoint',
    ),
    maxStoredEntries: firstConfigValue('loggerMaxStoredEntries', 'LoggerMaxStoredEntries'),
    maxStoredEntryChars: firstConfigValue('loggerMaxStoredEntryChars', 'LoggerMaxStoredEntryChars'),
    retentionDays: firstConfigValue('loggerRetentionDays', 'LoggerRetentionDays'),
    batchSize: firstConfigValue('loggerBatchSize', 'LoggerBatchSize'),
    retryBaseDelayMs: firstConfigValue('loggerRetryBaseDelayMs', 'LoggerRetryBaseDelayMs'),
    maxRetries: firstConfigValue('loggerMaxRetries', 'LoggerMaxRetries'),
    flushEveryMs: firstConfigValue('loggerFlushEveryMs', 'LoggerFlushEveryMs'),
  };
}
