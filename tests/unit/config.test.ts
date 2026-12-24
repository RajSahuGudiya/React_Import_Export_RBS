import { afterEach, describe, expect, test, vi } from 'vitest';
import { parseAppConfig } from '@/config/appConfig';
import {
  getConnectTimeoutMs,
  getServletRequestMethod,
  getServletUrl,
  isRuntimeConfigLoaded,
  loadContextPathConfig,
} from '@/config/runtimeConfig';

describe('VITE_* configuration', () => {
  const modes = (developer?: string, demo?: string) =>
    parseAppConfig({ VITE_DEVELOPER_MODE: developer, VITE_LOCAL_DEMO_MODE: demo });

  test.each([
    ['true', 'true', true, true],
    ['true', 'false', true, false],
    ['false', 'true', false, true],
    ['false', 'false', false, false],
    [undefined, '', false, false],
    [' TRUE ', 'False', true, false],
  ])('developer %s, demo %s', (developer, demo, developerMode, localDemoMode) => {
    expect(modes(developer, demo)).toMatchObject({ developerMode, localDemoMode });
  });

  test('any other value is an error, never silently on or off', () => {
    expect(() => modes('1')).toThrow('VITE_DEVELOPER_MODE must be "true" or "false"');
    expect(() => modes('false', 'yes')).toThrow('VITE_LOCAL_DEMO_MODE');
  });

  test('the API base URL is an http(s) origin without a trailing slash', () => {
    expect(parseAppConfig({ VITE_API_BASE_URL: 'https://host:8443/' }).apiBaseUrl).toBe('https://host:8443');
    expect(() => parseAppConfig({ VITE_API_BASE_URL: 'host:8443' })).toThrow('VITE_API_BASE_URL');
  });
});

describe('ContextPath.properties and import-export.properties', () => {
  afterEach(() => vi.unstubAllGlobals());
  const serve = (files: Record<string, string>) =>
    vi.stubGlobal('fetch', async (url: string) => {
      const text = files[url.split('/').pop() ?? ''];
      return new Response(text ?? '', { status: text === undefined ? 404 : 200 });
    });
  const SERVER = 'fdtServerURL=/f\nviewerServerURL=/v\nservleturl=/tabimpl/StateGpsServlet\n';

  test('server keys win over the same key in import-export.properties', async () => {
    serve({
      'ContextPath.properties': SERVER,
      'import-export.properties': 'servleturl=/evil\nconnectTimeout=0.5\nhttpRequestType=post',
    });
    await loadContextPathConfig();
    expect(getServletUrl()).toBe('/tabimpl/StateGpsServlet');
    expect(getConnectTimeoutMs()).toBe(30_000);
    expect(getServletRequestMethod()).toBe('POST');
  });

  test('import-export.properties is optional', async () => {
    serve({ 'ContextPath.properties': SERVER });
    await loadContextPathConfig();
    expect(getServletRequestMethod()).toBe('GET');
    expect(getConnectTimeoutMs()).toBe(20 * 60_000);
  });

  test('a missing required key is an error and leaves the configuration unloaded', async () => {
    serve({ 'ContextPath.properties': 'servleturl=/x' });
    await expect(loadContextPathConfig()).rejects.toThrow('fdtServerURL, viewerServerURL');
    expect(isRuntimeConfigLoaded()).toBe(false);
  });
});
