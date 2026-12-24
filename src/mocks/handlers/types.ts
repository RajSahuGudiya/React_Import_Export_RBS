import type { ServletNode, ServletResult } from '@/types/servlet';

export type DemoRequest = Record<string, unknown>;
export type DemoHandler = (request: DemoRequest) => unknown;

export const success = (message: string, extra: Partial<ServletResult> = {}): ServletResult => ({
  status: 'SUCCESS',
  message,
  ...extra,
});
export const failure = (message: string): ServletResult => ({ status: 'FAILURE', message });
export const exists = (message: string, overrideData: unknown): ServletResult => ({
  status: 'ALREADY_EXISTS',
  message,
  overrideData,
});

/** Raised by a handler when an item does not exist; answered as a FAILURE result. */
export class DemoRequestError extends Error {}

export const childNamed = (parent: ServletNode, name: unknown, ...types: string[]): ServletNode | undefined =>
  parent.childsVector?.find(
    (node) => node.nodeName === name && (!types.length || types.includes(node.type ?? '')),
  );

export function mustFind(node: ServletNode | undefined, kind: string, name: unknown): ServletNode {
  if (!node) throw new DemoRequestError(`${kind} "${String(name)}" was not found.`);
  return node;
}

/** Adds a child, or puts it in the place of an existing one. */
export function putChild(parent: ServletNode, child: ServletNode, replaced?: ServletNode): void {
  const children = parent.childsVector ?? [];
  parent.childsVector = replaced
    ? children.map((node) => (node === replaced ? child : node))
    : [...children, child];
}

export const removeChild = (parent: ServletNode, child: ServletNode): void => {
  parent.childsVector = parent.childsVector?.filter((node) => node !== child);
};
