/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEVELOPER_MODE?: string;
  readonly VITE_LOCAL_DEMO_MODE?: string;
  readonly VITE_API_BASE_URL?: string;
}

declare module '*.PNG' {
  const src: string;
  export default src;
}
