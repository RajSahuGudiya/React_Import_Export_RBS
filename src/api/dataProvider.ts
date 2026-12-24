import { getAppConfig } from '@/config/appConfig';
import type { ServletOperation } from './endpoints';

export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * Where servlet calls go. The services build every request and interpret every answer; a provider
 * only transports them, so the business rules are identical against the backend and the demo data.
 */
export interface DataProvider {
  send(ws: ServletOperation, jsonRequest: object, options?: RequestOptions): Promise<unknown>;
  upload(jsonRequest: object, file: File): Promise<unknown>;
  /** Saves the file behind the exportUrl of a successful export. */
  download(exportUrl: string): Promise<void>;
}

let provider: DataProvider | null = null;

/**
 * Selects the provider once, at startup, from VITE_LOCAL_DEMO_MODE. There is no fallback from one
 * to the other: a failing backend stays a visible error.
 */
export async function initDataProvider(): Promise<void> {
  provider = getAppConfig().localDemoMode
    ? (await import('@/mocks/demoProvider')).createDemoProvider()
    : (await import('./restProvider')).restProvider;
}

export function getDataProvider(): DataProvider {
  if (!provider)
    throw new Error('Data provider not initialised. Call initDataProvider() before the app renders.');
  return provider;
}

/** Thrown by a provider when the caller's AbortSignal cancelled the request. */
export class RequestCancelledError extends Error {
  constructor() {
    super('Request cancelled');
    this.name = 'RequestCancelledError';
  }
}

export const isRequestCancelled = (error: unknown): boolean => error instanceof RequestCancelledError;
