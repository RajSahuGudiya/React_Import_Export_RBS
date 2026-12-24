import { importExportLog } from '@/logging';
import { exportNode } from '@/services/exportService';
import { withLoading } from '@/store/loadingStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode } from '@/types/tree';
import { busyMessage } from './busyMessage';
import { errorMessage } from './errors';

/** Exports an item and reports the result; used by the Import/Export and Export screens. */
export async function runExport(node: AppTreeNode): Promise<void> {
  try {
    await withLoading(busyMessage('Exporting', node.label), () => exportNode(node));
    useStatusMessageStore
      .getState()
      .show(`"${node.label}" exported successfully. The download will start shortly.`);
  } catch (error) {
    importExportLog.error('EXPORT UI FAILED', error, { node: node.label, nodeType: node.type });
    toast.error(errorMessage(error, 'Export failed'));
  }
}
