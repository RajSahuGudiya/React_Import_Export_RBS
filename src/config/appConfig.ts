import { z } from 'zod';

/**
 * Build-time application configuration (VITE_* variables), parsed and validated in one place.
 * Values are matched as text: "false" is false, and anything that is not true/false is an error.
 * Server paths and timeouts are runtime settings: see runtimeConfig.ts.
 */

const flag = z
  .string()
  .optional()
  .transform((value) => (value ?? '').trim().toLowerCase() || 'false')
  .pipe(z.enum(['true', 'false'], { error: 'must be "true" or "false"' }))
  .transform((value) => value === 'true');

const apiBaseUrl = z
  .string()
  .optional()
  .transform((value) => (value ?? '').trim().replace(/\/+$/, ''))
  .refine((value) => value === '' || /^https?:\/\/[^/\s]+/i.test(value), {
    error: 'must be empty or start with http:// or https://',
  });

const schema = z
  .object({
    VITE_DEVELOPER_MODE: flag,
    VITE_LOCAL_DEMO_MODE: flag,
    VITE_API_BASE_URL: apiBaseUrl,
  })
  .transform((env) => ({
    /** Detailed logging and the log-level menu; on the dev server also links with only `?user=` (requireAccess.ts). */
    developerMode: env.VITE_DEVELOPER_MODE,
    /** Serve every request from local demo data; the backend is never called. */
    localDemoMode: env.VITE_LOCAL_DEMO_MODE,
    /** Origin of the servlet; empty = same origin as the app. */
    apiBaseUrl: env.VITE_API_BASE_URL,
  }));

export type AppConfig = Readonly<z.output<typeof schema>>;

export function parseAppConfig(env: Record<string, unknown>): AppConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ');
    throw new Error(`Invalid application configuration: ${details}`);
  }
  return Object.freeze(result.data);
}

let current: AppConfig | null = null;

/** The active configuration, parsed on first use so an invalid value can be reported on screen. */
export function getAppConfig(): AppConfig {
  current ??= parseAppConfig(import.meta.env);
  return current;
}
