import type { ActionItem } from '@/components/common/ActionList';
import {
  CopyDocument,
  Delete,
  Document,
  DocumentCopy,
  Download,
  MoreFilled,
  Rank,
  Upload,
} from '@/components/icons';
import { normalizeActionKey } from '@/constants/actionLabels';
import type { NodeAction } from '@/types/tree';

const APPEARANCE: [prefix: string, look: Pick<ActionItem, 'icon' | 'type'>][] = [
  ['export', { icon: Download, type: 'success' }],
  ['import', { icon: Upload, type: 'primary' }],
  ['delete', { icon: Delete, type: 'danger' }],
  ['copy', { icon: DocumentCopy }],
  ['paste', { icon: Document }],
  ['makeacopy', { icon: CopyDocument }],
  ['moveto', { icon: Rank, type: 'warning' }],
];

/** Colour and icon of an action button. */
export function toActionItem(action: NodeAction): ActionItem {
  const key = normalizeActionKey(action.key);
  const look = APPEARANCE.find(([prefix]) => key.startsWith(prefix))?.[1] ?? { icon: MoreFilled };
  return { ...action, ...look };
}
