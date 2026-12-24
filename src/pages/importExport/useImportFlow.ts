import { useState } from 'react';
import { nodeTypeLabel } from '@/constants/nodeTypeLabels';
import { importExportLog } from '@/logging';
import { importNode, overrideImport, uploadFile, type ImportRequest } from '@/services/importService';
import { refreshAfterAction, useApplicationTreeStore } from '@/store/applicationTreeStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode } from '@/types/tree';
import { errorMessage } from '@/utils/errors';
import { requireUsername } from './requireUsername';

export interface ImportState {
  file: File | null;
  step: 'select' | 'uploading' | 'uploaded' | 'importing';
  /** Set by a successful upload. */
  fileId: string;
  failed: boolean;
  progress: number;
  message: string;
}

const INITIAL: ImportState = {
  file: null,
  step: 'select',
  fileId: '',
  failed: false,
  progress: 0,
  message: '',
};

interface ImportTarget {
  node: AppTreeNode;
  /** Action label, e.g. "Import Folder": decides what is imported. */
  action: string;
}

type PendingOverride = ImportRequest & { overrideData: unknown; message: string };

/** Upload a .zip, import it, and confirm an override when the item exists. */
export function useImportFlow(username: string) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<ImportTarget | null>(null);
  const [state, setState] = useState(INITIAL);
  const [override, setOverride] = useState<PendingOverride | null>(null);
  const [overriding, setOverriding] = useState(false);

  /** `action` missing: the "Applications" title was clicked. */
  const start = (action?: string) => {
    // Without a selection there is no node to name; the action label alone says "Application"
    const placeholder: AppTreeNode = {
      id: '',
      type: 'APPLICATION',
      label: 'APPLICATION',
      applicationName: '',
      children: [],
    };
    const node = useApplicationTreeStore.getState().selected ?? placeholder;
    setTarget({ node, action: action ?? `Import ${nodeTypeLabel('APPLICATION')}` });
    setState(INITIAL);
    setOpen(true);
  };

  const upload = async () => {
    const { file } = state;
    if (!file || !target || !requireUsername(username)) return;
    setState({ ...INITIAL, file, step: 'uploading', progress: 10, message: `Uploading "${file.name}"…` });
    try {
      const result = await uploadFile(file, username, target.action);
      setState({
        file,
        step: 'uploaded',
        fileId: result.fileId ?? '',
        failed: false,
        progress: 100,
        message: 'File uploaded successfully. Click Import to proceed.',
      });
      toast.success(`File "${result.uploadedfilename ?? file.name}" uploaded. You can now Import.`);
    } catch (error) {
      importExportLog.error('UPLOAD UI FAILED', error, {
        node: target.node.label,
        nodeType: target.node.type,
        fileName: file.name,
      });
      const message = errorMessage(error, 'Upload failed');
      setState({ ...INITIAL, file, failed: true, progress: 10, message });
      toast.error(message);
    }
  };

  const runImport = async () => {
    if (!state.fileId || !target || !requireUsername(username)) return;
    const { node, action } = target;
    const request: ImportRequest = { node, fileId: state.fileId, actionKey: action };
    setState((current) => ({
      ...current,
      step: 'importing',
      failed: false,
      progress: 60,
      message: 'Importing…',
    }));
    try {
      const result = await importNode(request);
      setOpen(false);
      if (result.status === 'ALREADY_EXISTS') {
        importExportLog.warning('IMPORT OVERRIDE REQUIRED', {
          node: node.label,
          nodeType: node.type,
          message: result.message,
        });
        setOverride({ ...request, overrideData: result.overrideData, message: result.message ?? '' });
        return;
      }
      setState((current) => ({ ...current, progress: 100 }));
      toast.success(result.message || `"${node.label}" imported successfully!`);
      refreshAfterAction(node);
    } catch (error) {
      importExportLog.error('IMPORT UI FAILED', error, {
        node: node.label,
        nodeType: node.type,
        fileId: request.fileId,
      });
      const message = errorMessage(error, 'Import failed');
      setState((current) => ({ ...current, step: 'uploaded', failed: true, message }));
      toast.error(message);
    }
  };

  const confirmOverride = async () => {
    if (!override) return;
    const { node } = override;
    setOverriding(true);
    try {
      const result = await overrideImport(override);
      toast.success(result.message || 'Override import successful!');
      importExportLog.action('IMPORT OVERRIDE CONFIRMED', { node: node.label, nodeType: node.type });
      refreshAfterAction(node);
    } catch (error) {
      importExportLog.error('IMPORT OVERRIDE UI FAILED', error, { node: node.label, nodeType: node.type });
      toast.error(errorMessage(error, 'Override import failed.'));
    } finally {
      setOverriding(false);
      setOverride(null);
    }
  };

  const cancelOverride = () => {
    importExportLog.action('IMPORT OVERRIDE CANCELLED', {
      node: override?.node.label,
      nodeType: override?.node.type,
    });
    setOverride(null);
  };

  return {
    open,
    target,
    state,
    start,
    upload,
    runImport,
    close: () => setOpen(false),
    reset: () => setState(INITIAL),
    chooseFile: (file: File | null) => setState({ ...INITIAL, file }),
    override,
    overriding,
    confirmOverride,
    cancelOverride,
  };
}
