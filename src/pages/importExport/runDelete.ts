import { importExportLog } from '@/logging';
import { deleteNode } from '@/services/importService';
import { refreshAfterAction } from '@/store/applicationTreeStore';
import { confirmAction } from '@/store/confirmStore';
import { withLoading } from '@/store/loadingStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode } from '@/types/tree';
import { busyMessage } from '@/utils/busyMessage';
import { errorMessage } from '@/utils/errors';
import { requireUsername } from './requireUsername';

/** Deletes an item after the user confirmed it. */
export async function runDelete(node: AppTreeNode, username: string): Promise<void> {
  if (!requireUsername(username)) return;
  const context = { node: node.label, nodeType: node.type };
  const confirmed = await confirmAction({
    title: 'Confirm Delete',
    message: `Are you sure you want to delete "${node.label}"?`,
    confirmText: 'Delete',
  });
  if (!confirmed) {
    importExportLog.action('DELETE CANCELLED', context);
    return;
  }
  try {
    const result = await withLoading(busyMessage('Deleting', node.label), () => deleteNode(node, username));
    toast.success(result.message || `"${node.label}" deleted successfully!`);
    refreshAfterAction();
  } catch (error) {
    importExportLog.error('DELETE UI FAILED', error, context);
    toast.error(errorMessage(error, 'Delete failed'));
  }
}
