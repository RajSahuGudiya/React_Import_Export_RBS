import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { ServletNode } from '@/types/servlet';

/** The .zip files demo mode exports and imports: one manifest.json with the exported item. */
export interface DemoManifest {
  format: 'tri2-demo-export';
  /** importType the file can be imported as (e.g. "WORKFLOW_TYPE"). */
  importType: string;
  name: string;
  node: ServletNode;
}

const MANIFEST = 'manifest.json';

export const createArchive = (manifest: DemoManifest): Uint8Array<ArrayBuffer> =>
  zipSync({ [MANIFEST]: strToU8(JSON.stringify(manifest, null, 2)) }) as Uint8Array<ArrayBuffer>;

/**
 * Reads an uploaded file. Throws when it is not a .zip; returns null for a real .zip that
 * demo mode did not create (e.g. an export from the real server).
 */
export function readArchive(bytes: Uint8Array): DemoManifest | null {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (file) => file.name === MANIFEST });
  } catch {
    throw new Error('The file is not a valid .zip archive.');
  }
  if (!files[MANIFEST]) return null;
  try {
    const manifest = JSON.parse(strFromU8(files[MANIFEST])) as Partial<DemoManifest>;
    return manifest.format === 'tri2-demo-export' &&
      manifest.node?.type &&
      manifest.name &&
      manifest.importType
      ? (manifest as DemoManifest)
      : null;
  } catch {
    return null;
  }
}
