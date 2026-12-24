import { afterEach, beforeEach, expect, vi } from 'vitest';

vi.stubEnv('VITE_LOCAL_DEMO_MODE', 'true');

/** Everything that left the page. Only the two configuration files are allowed. */
const requests: string[] = [];
const realOpen = XMLHttpRequest.prototype.open;

beforeEach(async () => {
  requests.length = 0;
  const { publicFile } = await import('./app');
  vi.stubGlobal('fetch', async (url: string) => {
    const name = String(url).split('/').pop() ?? '';
    if (!name.endsWith('.properties')) requests.push(String(url));
    return new Response(publicFile(name));
  });
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
    requests.push(String(args[1]));
    return Reflect.apply(realOpen, this, args);
  } as typeof realOpen;
  const { demoDatabase } = await import('@/mocks/demoDatabase');
  demoDatabase.reset();
});

afterEach(() => expect(requests, 'network requests in demo mode').toEqual([]));

export const DEMO_QUERY = 'username=demo.user&SESSION_ID=DEMO-SESSION&applicationname=Demo&customlink=Demo';
