import type { ServletResult } from '@/types/servlet';

/** The answer as a result object; an empty or non-object body becomes {} so callers can test its fields. */
export const asResult = (data: unknown): ServletResult =>
  data && typeof data === 'object' && !Array.isArray(data) ? (data as ServletResult) : {};

/** Message of an answer that reports a failure in its body although the HTTP status is 200; otherwise null. */
export function bodyFailureMessage(data: unknown, fallback: string): string | null {
  const { error, status, message } = asResult(data);
  if (error != null) return typeof error === 'string' && error ? error : fallback;
  if (typeof status === 'string' && /^(failure|failed|error)$/i.test(status)) return message || fallback;
  return null;
}

/** The list a servlet call must return; anything else is a failure, never "zero items". */
export function requireList<T>(data: unknown, operation: string): T[] {
  if (Array.isArray(data)) return data as T[];
  const { error, message } = asResult(data);
  throw new Error((typeof error === 'string' && error) || message || `Unexpected response from ${operation}`);
}
