import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import type { ServletOperation } from '@/api/endpoints';
import { publicFile, SESSION } from './app';

type Json = Record<string, unknown>;
export interface Call {
  ws: ServletOperation;
  method: string;
  json: Json;
  contentType: string;
}
type Answer =
  JsonBodyType | Response | ((json: Json) => JsonBodyType | Response | Promise<JsonBodyType | Response>);

/** A StateGpsServlet that answers what the test says and records every call. */
export const calls: Call[] = [];
let answers: Partial<Record<ServletOperation, Answer>> = {};
let properties = '';

export const callsTo = (ws: ServletOperation) => calls.filter((call) => call.ws === ws);
export const answer = (more: Partial<Record<ServletOperation, Answer>>) => Object.assign(answers, more);
/** Replaces import-export.properties. */
export const configure = (text: string) => (properties = text);

const app = (nodeName: string, id: number, applicationWorkflowEnabled = true) => ({
  nodeName,
  type: 'APPLICATION',
  application: true,
  applicationWorkflowEnabled,
  object: { APPLICATION_ID: id, APPLICATION_NAME: nodeName },
});
export const APPLICATIONS = [app('Shop', 1), app('Other', 2), app('Plain', 3, false)];
export const SHOP_CHILDREN = [
  {
    nodeName: 'Orders',
    type: 'WORKFLOWTYPE',
    workflowType: true,
    object: { WORKFLOW_TYPE_ID: 10, WORKFLOW_TYPE_NAME: 'Orders' },
    childsVector: ['Draft', 'Review', 'Done'].map((nodeName, index) => ({
      nodeName,
      type: 'WORKFLOWSTATE',
      workflowState: true,
      object: { STATE_ID: 20 + index, STATE_NAME: nodeName },
    })),
  },
];

async function servlet({ request }: { request: Request }) {
  const url = new URL(request.url);
  const ws = url.searchParams.get('ws') as ServletOperation;
  const inUrl = url.searchParams.get('jsonRequest');
  // The body is always read: an unread multipart body never completes in jsdom
  const body = await request.text();
  const json = JSON.parse(inUrl ?? new URLSearchParams(body).get('jsonRequest') ?? '{}');
  calls.push({ ws, method: request.method, json, contentType: request.headers.get('content-type') ?? '' });
  const configured = answers[ws];
  const result = typeof configured === 'function' ? await configured(json) : configured;
  if (result === undefined) return HttpResponse.json({ error: `unexpected ws=${ws}` }, { status: 500 });
  return result instanceof Response ? result : HttpResponse.json(result);
}

const server = setupServer(
  http.get('*/ContextPath.properties', () => HttpResponse.text(publicFile('ContextPath.properties'))),
  http.get('*/import-export.properties', () => HttpResponse.text(properties)),
  http.all('*/tabimpl/StateGpsServlet', servlet),
  http.all('*/exports/*', () => new HttpResponse('zip', { headers: { 'Content-Type': 'application/zip' } })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());
beforeEach(() => {
  localStorage.setItem(SESSION, 'active');
  calls.length = 0;
  properties = publicFile('import-export.properties');
  answers = {
    validateCustomPages: { AUTHENTICATION: 'SUCCESS', AUTHORIZATION: 'SUCCESS' },
    getAllApplicationsName: APPLICATIONS,
    explodeApplication: SHOP_CHILDREN,
    getItemDetails: {
      actionCommands: [
        'Export WorkflowType',
        'Make a Copy Workflow Type',
        'Paste NodeType To AllWorkflow States',
        'Copy all NodeTypes',
        'Import Folder',
        'Delete',
      ],
    },
    getRoles: [['Clerk'], ['Boss']],
    getApplicationsForRBS: APPLICATIONS,
    getRoleApplicationsForGivenRole: [],
    explodeRBSApplication: SHOP_CHILDREN,
  };
});
