import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { setMobile } from './helpers/screen';

/** jsdom has no layout: give elements a size, so the virtual lists render rows. */
Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 800);
Element.prototype.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
/** Missing in jsdom. */
Blob.prototype.arrayBuffer ??= function (this: Blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(this);
  });
};
Blob.prototype.stream ??= function (this: Blob) {
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: async (controller) => {
      controller.enqueue(new Uint8Array(await this.arrayBuffer()));
      controller.close();
    },
  });
};
URL.createObjectURL = () => 'blob:test';
URL.revokeObjectURL = () => undefined;

configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  setMobile(false);
  localStorage.clear();
  // Log output is checked where it matters; it would only hide test failures here
  for (const method of ['debug', 'info', 'log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => undefined);
  }
});
afterEach(cleanup);
