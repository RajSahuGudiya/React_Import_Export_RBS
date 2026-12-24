/** Masks sensitive values before anything is logged. Applied to every message, error and metadata object. */

const SENSITIVE_KEY =
  /(password|passwd|pwd|token|api[_-]?key|apikey|secret|authorization|cookie|jwt|credential)/i;
// Exact session identifiers only: settings such as sessionTimeout stay readable
const SESSION_KEY = /^session(?:[_-]?id)?$/i;
/** `ED` is the base64 copy of the whole query string, session id included. */
const ENCODED_QUERY_KEY = /^ED$/;

const TEXT_RULES: [RegExp, string][] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]'],
  [/\bBasic\s+[A-Za-z0-9+/=-]+/gi, 'Basic [redacted]'],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]'],
  [/\b(?:\d[ -]*?){13,19}\b/g, '[redacted-card]'],
  [/(?:\+?\d[\d\s().-]{7,}\d)/g, '[redacted-phone]'],
];

const isSensitiveKey = (key: string): boolean =>
  SENSITIVE_KEY.test(key) || SESSION_KEY.test(key) || ENCODED_QUERY_KEY.test(key);

/** Masks the values of sensitive query parameters anywhere in a text ("…?ED=abc&user=x"). */
const redactQueryParams = (text: string): string =>
  text.replace(/([?&])([^=&#\s]+)=([^&#\s]*)/g, (match, separator: string, key: string) => {
    let name = key;
    try {
      name = decodeURIComponent(key);
    } catch {
      // Not valid percent-encoding: judge the key as written
    }
    return isSensitiveKey(name) ? `${separator}${key}=[redacted]` : match;
  });

export function redactString(value: string): string {
  return TEXT_RULES.reduce((text, [pattern, mask]) => text.replace(pattern, mask), redactQueryParams(value));
}

export interface RedactedError {
  name?: string;
  message: string;
  stack: string | null;
}

export function redactError(error: unknown): RedactedError | null {
  if (error === null || error === undefined || error === '') return null;
  if (error instanceof Error) {
    return {
      name: redactString(error.name || 'Error'),
      message: redactString(error.message || ''),
      stack: error.stack ? redactString(error.stack) : null,
    };
  }
  return {
    message: redactString(typeof error === 'string' ? error : (JSON.stringify(redactValue(error)) ?? '')),
    stack: null,
  };
}

export function redactValue(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (typeof value === 'string') return redactString(value);
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Error) return redactError(value);
  if (depth > 8) return '[redacted-depth-limit]';
  if (seen.has(value)) return '[redacted-circular]';
  seen.add(value);

  if (Array.isArray(value)) return value.map((item) => redactValue(item, seen, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      isSensitiveKey(key) ? '[redacted]' : redactValue(child, seen, depth + 1),
    ]),
  );
}
