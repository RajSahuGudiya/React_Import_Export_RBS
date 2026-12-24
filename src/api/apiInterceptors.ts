import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { isAxiosError, isCancel } from 'axios';
import { getConnectTimeoutMs } from '@/config/runtimeConfig';
import { failApiLog, finishApiLog, startApiLog, type ApiLogContext } from '@/logging/apiLogger';
import { RequestCancelledError } from './dataProvider';

/** 120000 → "2 minutes", 90000 → "90 seconds" (the properties file uses minutes). */
const formatDuration = (ms = 0): string => {
  const seconds = Math.round(ms / 1000);
  if (seconds % 60 !== 0) return `${seconds} seconds`;
  const minutes = seconds / 60;
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
};

/** Request body for the log: the parsed jsonRequest, or the names of uploaded files (never their content). */
function describeBody(data: unknown): unknown {
  if (data instanceof URLSearchParams) {
    try {
      return JSON.parse(data.get('jsonRequest') ?? '{}');
    } catch {
      return null;
    }
  }
  if (data instanceof FormData) {
    return { files: [...data.values()].map((value) => (value instanceof File ? value.name : 'field')) };
  }
  return null;
}

/** Timeout, logging and error normalisation for every REST call. */
export function installInterceptors(http: AxiosInstance): void {
  const logContexts = new WeakMap<InternalAxiosRequestConfig, ApiLogContext>();

  http.interceptors.request.use((config) => {
    // Read per request: runtime configuration loads after this module. Uploads pass their own timeout.
    config.timeout ||= getConnectTimeoutMs();
    const url = http.getUri(config);
    logContexts.set(
      config,
      startApiLog({
        method: (config.method ?? 'get').toUpperCase(),
        url,
        webService: new URL(url, window.location.origin).searchParams.get('ws') ?? 'unknown',
        body: describeBody(config.data),
      }),
    );
    return config;
  });

  http.interceptors.response.use(
    (response) => {
      const context = logContexts.get(response.config);
      if (context) finishApiLog(context, response.status, response.data);
      return response;
    },
    (error: unknown) => {
      const cancelled = isCancel(error);
      const config = isAxiosError(error) ? error.config : undefined;
      if (isAxiosError(error) && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')) {
        error.message = `The server did not respond within ${formatDuration(config?.timeout)}. Please try again.`;
      }
      const context = config && logContexts.get(config);
      if (context)
        failApiLog(context, error, cancelled, isAxiosError(error) ? (error.response?.status ?? null) : null);
      return Promise.reject(cancelled ? new RequestCancelledError() : error);
    },
  );
}
