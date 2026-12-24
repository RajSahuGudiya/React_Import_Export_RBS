import { useState } from 'react';
import { importExportLog } from '@/logging';
import { moveNode } from '@/services/importService';
import { refreshAfterAction, useApplicationTreeStore } from '@/store/applicationTreeStore';
import { withLoading } from '@/store/loadingStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode } from '@/types/tree';
import { worksheetFolders, type WorksheetFolder } from '@/utils/applicationTree';
import { busyMessage } from '@/utils/busyMessage';
import { errorMessage } from '@/utils/errors';
import { requireUsername } from './requireUsername';

export interface MoveForm {
  node: AppTreeNode;
  sourceSetId: number;
  /** Every other folder of the application */
  folders: WorksheetFolder[];
  targetSetId: number | null;
}

/** "Move To": moves an eWorksheet to another folder of its application. */
export function useMoveFlow(username: string) {
  const [form, setForm] = useState<MoveForm | null>(null);
  const [moving, setMoving] = useState(false);

  const start = (node: AppTreeNode) => {
    if (node.type !== 'VIEWERINSTANCE') {
      toast.warning('Only eWorksheets (Viewer Instances) can be moved.');
      return;
    }
    const { applications } = useApplicationTreeStore.getState();
    const all = worksheetFolders(applications.find((entry) => entry.label === node.applicationName));
    if (!all.length) {
      toast.warning('No folders found. Please expand the application node first to load its folders.');
      return;
    }
    const source = all.find((folder) => folder.setName === node.viewerInstanceSetName);
    if (!source) {
      toast.warning(
        `Could not identify the source folder ("${node.viewerInstanceSetName}"). Please re-expand the application and try again.`,
      );
      return;
    }
    const folders = all.filter((folder) => folder.setId !== source.setId);
    if (!folders.length) {
      toast.warning('There are no other folders to move this worksheet into.');
      return;
    }
    setForm({ node, sourceSetId: source.setId, folders, targetSetId: null });
  };

  const submit = async () => {
    if (!form?.targetSetId || !requireUsername(username)) return;
    const { node, sourceSetId, targetSetId } = form;
    setMoving(true);
    try {
      const result = await withLoading(busyMessage('Moving', node.label), () =>
        moveNode({ node, username, sourceSetId, targetSetId }),
      );
      toast.success(result.message || `"${node.label}" moved successfully!`);
      setForm(null);
      refreshAfterAction(node);
    } catch (error) {
      importExportLog.error('MOVE UI FAILED', error, {
        node: node.label,
        nodeType: node.type,
        sourceSetId,
        targetSetId,
      });
      toast.error(errorMessage(error, 'Move failed'));
    } finally {
      setMoving(false);
    }
  };

  return { form, setForm, moving, start, submit, close: () => setForm(null) };
}
