import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxyTarget = env.VITE_DEV_PROXY_TARGET?.trim();

  return {
    plugins: [react(), tailwindcss()],
    assetsInclude: ['**/*.PNG'],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 3000,
      // The servlet path comes from public/ContextPath.properties (servleturl=/tabimpl/StateGpsServlet)
      ...(proxyTarget && { proxy: { '/tabimpl': { target: proxyTarget, changeOrigin: true } } }),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      testTimeout: 20_000,
      // Tests must not depend on a developer's own .env
      env: { VITE_DEVELOPER_MODE: 'false', VITE_LOCAL_DEMO_MODE: 'false', VITE_API_BASE_URL: '' },
    },
  };
});
