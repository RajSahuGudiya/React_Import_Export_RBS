import { create } from 'zustand';
import { importExportLog } from '@/logging';
import type { CopyType, PasteType } from '@/services/importService';
import type { AppTreeNode } from '@/types/tree';

const PASTE_TYPES: Record<CopyType, PasteType> = {
  COPY_NODE_TYPE: 'PASTE_NODE_TYPES',
  COPY_ALL_NODE_TYPES: 'PASTE_ALL_NODE_TYPES',
  COPY_WORKFLOW_STATE: 'PASTE_WORKFLOW_STATE',
  COPY_NODE_PROPERTIES: 'PASTE_NODE_PROPERTIES',
};

export interface Clipboard {
  copyType: CopyType;
  pasteType: PasteType;
  /** `data` of the copy answer, sent back unchanged by a paste. */
  data: unknown;
  sourceNode: AppTreeNode;
}

/** Last copied item. */
export const useClipboardStore = create<{ clipboard: Clipboard | null }>()(() => ({ clipboard: null }));

export function storeCopy(copyType: CopyType, data: unknown, sourceNode: AppTreeNode): void {
  const pasteType = PASTE_TYPES[copyType];
  useClipboardStore.setState({ clipboard: { copyType, pasteType, data, sourceNode } });
  importExportLog.action('CLIPBOARD UPDATED', { copyType, pasteType, sourceNode: sourceNode.label });
}

/** The clipboard, or null when there is nothing in it that could be pasted. */
export function getClipboard(): Clipboard | null {
  const { clipboard } = useClipboardStore.getState();
  return clipboard?.data ? clipboard : null;
}
