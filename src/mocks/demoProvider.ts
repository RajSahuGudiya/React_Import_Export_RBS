import { RequestCancelledError, type DataProvider } from '@/api/dataProvider';
import type { ServletOperation } from '@/api/endpoints';
import { failApiLog, finishApiLog, startApiLog } from '@/logging/apiLogger';
import { saveBlob } from '@/utils/saveBlob';
import { startDemoSession } from './demoSession';
import { applicationHandlers } from './handlers/applicationHandlers';
import { importExportHandlers, takeExportedFile, uploadDemoFile } from './handlers/importExportHandlers';
import { roleHandlers } from './handlers/roleHandlers';
import { DemoRequestError, failure, type DemoRequest } from './handlers/types';

const HANDLERS = { ...applicationHandlers, ...roleHandlers, ...importExportHandlers };

/** Simulated server time, long enough for the loading states to be seen. */
const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new RequestCancelledError());
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    const cancel = () => {
      clearTimeout(timer);
      reject(new RequestCancelledError());
    };
    signal?.addEventListener('abort', cancel, { once: true });
  });

function answer(ws: ServletOperation, request: DemoRequest): unknown {
  try {
    return HANDLERS[ws](request);
  } catch (error) {
    if (error instanceof DemoRequestError) return failure(error.message);
    throw error;
  }
}

/** Answers every servlet call from the demo database. Makes no network request. */
export function createDemoProvider({ latencyMs = 250 } = {}): DataProvider {
  startDemoSession();

  const logged = async (ws: ServletOperation, body: unknown, work: () => Promise<unknown>) => {
    const context = startApiLog({ method: 'DEMO', url: `demo:${ws}`, webService: ws, body });
    try {
      // A copy both ways, as over a network: the UI must not share objects with the database
      const data = structuredClone(await work());
      finishApiLog(context, 200, data);
      return data;
    } catch (error) {
      failApiLog(context, error, error instanceof RequestCancelledError);
      throw error;
    }
  };

  return {
    send: (ws, jsonRequest, { signal } = {}) =>
      logged(ws, jsonRequest, async () => {
        await delay(latencyMs, signal);
        return answer(ws, structuredClone(jsonRequest) as DemoRequest);
      }),

    upload: (jsonRequest, file) =>
      logged('upload', { ...jsonRequest, file: file.name }, async () => {
        await delay(latencyMs * 2);
        return uploadDemoFile(file);
      }),

    async download(exportUrl) {
      const file = takeExportedFile(exportUrl);
      if (!file) throw new Error('The exported file is no longer available. Please export it again.');
      saveBlob(new Blob([file.bytes], { type: 'application/zip' }), file.filename);
    },
  };
}
