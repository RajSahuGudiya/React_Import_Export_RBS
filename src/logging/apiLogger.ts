import { apiLog, appLogger } from './index';
import { errorMessage } from '@/utils/errors';

/** Logs every servlet call the same way, for the REST and the demo provider. */

export interface ApiLogContext {
  requestId: string;
  webService: string;
  url: string;
  startedAt: number;
}

export interface ApiRequestDescription {
  method: string;
  url: string;
  webService: string;
  body?: unknown;
}

const seconds = (startedAt: number) => Number(((performance.now() - startedAt) / 1000).toFixed(3));

export function startApiLog({ method, url, webService, body }: ApiRequestDescription): ApiLogContext {
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  apiLog.info(`${method} REQUEST`, { request_id: requestId, web_service: webService });
  apiLog.debug(`HTTP ${method} ${url}`, { request_id: requestId, method, url, body });
  return { requestId, webService, url, startedAt: performance.now() };
}

export function finishApiLog(context: ApiLogContext, status: number, data: unknown): void {
  const base = { request_id: context.requestId, web_service: context.webService };
  apiLog.info('HTTP RESPONSE', {
    ...base,
    status_code: status,
    duration_secs: seconds(context.startedAt),
    // Measuring means serialising the body, so only when it is going to be logged anyway
    response_size: appLogger.isEnabled('debug') ? (JSON.stringify(data ?? '')?.length ?? 0) : null,
  });
  apiLog.debug('HTTP RESPONSE BODY', { ...base, body: data ?? null });

  if (data && typeof data === 'object' && 'error' in data && data.error != null) {
    apiLog.warning('API returned an error payload', {
      ...base,
      status_code: status,
      error_message: typeof data.error === 'string' ? data.error : 'error',
    });
  }
}

export function failApiLog(
  context: ApiLogContext,
  error: unknown,
  cancelled: boolean,
  status: number | null = null,
): void {
  const base = {
    request_id: context.requestId,
    web_service: context.webService,
    duration_secs: seconds(context.startedAt),
  };
  if (cancelled) {
    apiLog.info('HTTP REQUEST CANCELLED', base);
    return;
  }
  apiLog.error('HTTP ERROR', error, {
    ...base,
    status_code: status,
    url: context.url,
    message: errorMessage(error),
  });
}
