import { vi } from 'vitest';

let mobile = false;

/** Phone or desktop layout for the next render. */
export function setMobile(value: boolean): void {
  mobile = value;
}

vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('max-width') ? mobile : false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));
