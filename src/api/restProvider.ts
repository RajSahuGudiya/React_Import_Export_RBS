import { getAppConfig } from '@/config/appConfig';
import { getUploadTimeoutMs } from '@/config/runtimeConfig';
import { importExportLog } from '@/logging';
import { errorMessage } from '@/utils/errors';
import { clickDownloadLink } from '@/utils/saveBlob';
import { apiClient } from './apiClient';
import type { DataProvider } from './dataProvider';
import { isSentAsGet, servletEndpoint } from './endpoints';

const READY_TIMEOUT_MS = 120_000;
const READY_INTERVAL_MS = 2_000;

function resolveExportUrl(exportUrl: string): URL {
  let url: URL;
  try {
    // A relative URL belongs to the servlet's origin, which is the page's unless VITE_API_BASE_URL is set
    url = new URL(exportUrl, getAppConfig().apiBaseUrl || window.location.href);
  } catch {
    throw new Error('The server returned an invalid export URL.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The server returned an export URL that cannot be opened.');
  }
  return url;
}

/** Whether the exported file exists yet, without downloading it: HEAD, then a one-byte GET. */
async function isReady(href: string): Promise<boolean> {
  const options: RequestInit = { cache: 'no-store', credentials: 'same-origin' };
  try {
    const head = await fetch(href, { ...options, method: 'HEAD' });
    if (head.ok) {
      const type = (head.headers.get('content-type') ?? '').toLowerCase();
      if (Number(head.headers.get('content-length')) > 0) return true;
      if (!type.includes('text/html') && !type.includes('application/json')) return true;
    }
  } catch (error) {
    importExportLog.info('EXPORT HEAD CHECK FAILED', { error: errorMessage(error) });
  }
  try {
    const ranged = await fetch(href, { ...options, headers: { Range: 'bytes=0-0' } });
    return ranged.ok;
  } catch (error) {
    importExportLog.info('EXPORT RANGED GET CHECK FAILED', { error: errorMessage(error) });
    return false;
  }
}

/** The existing backend, StateGpsServlet. URLs, methods, headers and bodies match the Vue application. */
export const restProvider: DataProvider = {
  async send(ws, jsonRequest, { signal } = {}) {
    const json = JSON.stringify(jsonRequest);
    if (isSentAsGet(ws)) {
      const response = await apiClient.get(`${servletEndpoint(ws)}&jsonRequest=${encodeURIComponent(json)}`, {
        signal,
      });
      return response.data;
    }
    const response = await apiClient.post(servletEndpoint(ws), new URLSearchParams({ jsonRequest: json }), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal,
    });
    return response.data;
  },

  async upload(jsonRequest, file) {
    const body = new FormData();
    body.append('file', file);
    const response = await apiClient.post(
      `${servletEndpoint('upload')}&jsonRequest=${encodeURIComponent(JSON.stringify(jsonRequest))}`,
      body,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: getUploadTimeoutMs() },
    );
    return response.data;
  },

  async download(exportUrl) {
    const { href } = resolveExportUrl(exportUrl);
    const startedAt = Date.now();
    let ready = await isReady(href);
    while (!ready && Date.now() - startedAt < READY_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, READY_INTERVAL_MS));
      ready = await isReady(href);
    }
    if (!ready)
      importExportLog.warning('EXPORT DOWNLOAD NOT CONFIRMED READY, PROCEEDING ANYWAY', { exportUrl });
    // Same tab: a new window opened after an await is treated as a popup and often blocked
    clickDownloadLink(href);
    importExportLog.action('EXPORT DOWNLOAD TRIGGERED', { exportUrl, waitedMs: Date.now() - startedAt });
  },
};
