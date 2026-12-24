import { useState } from 'react';
import { clipboardFitsPasteAction, pasteMismatchMessage } from '@/constants/pasteRules';
import { importExportLog } from '@/logging';
import { copyNode, pasteNode, type CopyType, type PasteType } from '@/services/importService';
import { refreshAfterAction } from '@/store/applicationTreeStore';
import { withLoading } from '@/store/loadingStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode, NodeAction } from '@/types/tree';
import { workflowStatesOf } from '@/utils/applicationTree';
import { busyMessage } from '@/utils/busyMessage';
import { errorMessage } from '@/utils/errors';
import { getClipboard, storeCopy } from './clipboardStore';

/** "Paste to all workflow states" runs state by state; `remaining` are the states still to do. */
interface StateSequence {
  workflowType: AppTreeNode;
  remaining: AppTreeNode[];
}

interface PendingPaste {
  node: AppTreeNode;
  pasteType: PasteType;
  overrideData: unknown;
  message: string;
  sequence?: StateSequence;
}

const describe = (node: AppTreeNode) => ({ node: node.label, nodeType: node.type });

export async function copyToClipboard(copyType: CopyType, node: AppTreeNode): Promise<void> {
  try {
    const result = await withLoading(busyMessage('Copying', node.label), () => copyNode(copyType, node));
    storeCopy(copyType, result.data, node);
    toast.success(result.message || `"${node.label}" copied successfully.`);
  } catch (error) {
    importExportLog.error('COPY UI FAILED', error, { ...describe(node), copyType });
    toast.error(errorMessage(error, 'Copy failed'));
  }
}

/** Paste, with a question for every item that exists already. */
export function usePasteFlow() {
  const [pending, setPending] = useState<PendingPaste | null>(null);
  const [replacing, setReplacing] = useState(false);

  const fail = (node: AppTreeNode, error: unknown, fallback: string) => {
    importExportLog.error('PASTE UI FAILED', error, describe(node));
    toast.error(errorMessage(error, fallback));
  };

  /** Sends one paste; true when done, false when the user has to decide first. */
  const send = async (node: AppTreeNode, pasteType: PasteType, sequence?: StateSequence) => {
    const result = await pasteNode({ pasteType, node, copiedData: getClipboard()?.data });
    if (result.status === 'SUCCESS') return result;
    importExportLog.warning('PASTE OVERRIDE REQUIRED', {
      ...describe(node),
      pasteType,
      message: result.message,
    });
    setPending({
      node,
      pasteType,
      overrideData: result.overrideData,
      message: result.message ?? '',
      sequence,
    });
    return null;
  };

  const pasteInto = async (node: AppTreeNode, pasteType: PasteType, verb: string) => {
    try {
      const result = await withLoading(busyMessage(verb, node.label), () => send(node, pasteType));
      if (!result) return;
      toast.success(result.message || 'Pasted successfully.');
      refreshAfterAction();
    } catch (error) {
      fail(node, error, 'Paste failed');
    }
  };

  /** Stops at the first state that needs an answer; the answer continues with the states after it. */
  const pasteIntoStates = async ({ workflowType, remaining }: StateSequence) => {
    try {
      const finished = await withLoading(
        busyMessage('Pasting to all states of', workflowType.label),
        async () => {
          for (const [index, state] of remaining.entries()) {
            const rest = { workflowType, remaining: remaining.slice(index + 1) };
            if (!(await send(state, 'PASTE_NODE_TYPES_TO_ALL_STATES', rest))) return false;
          }
          return true;
        },
      );
      if (!finished) return;
      toast.success('Pasted to all workflow states successfully.');
      refreshAfterAction(workflowType);
    } catch (error) {
      fail(workflowType, error, 'Paste failed');
    }
  };

  const paste = async ({ label }: NodeAction, normalizedKey: string, node: AppTreeNode) => {
    const clipboard = getClipboard();
    if (!clipboard) {
      toast.warning('Nothing to paste — please copy an item first.');
      return;
    }
    if (!clipboardFitsPasteAction(normalizedKey, clipboard.copyType)) {
      importExportLog.warning('PASTE BLOCKED: CLIPBOARD DOES NOT MATCH ACTION', {
        ...describe(node),
        action: label,
        copyType: clipboard.copyType,
      });
      toast.warning(pasteMismatchMessage(label, normalizedKey, clipboard));
      return;
    }
    switch (normalizedKey) {
      case 'pasteallnodetypes':
        await pasteInto(node, 'PASTE_ALL_NODE_TYPES', 'Pasting to all states of');
        return;
      case 'pastenodetypetoallworkflowstates':
      case 'pastetoallworkflowstates': {
        const remaining = workflowStatesOf(node);
        if (!remaining.length) {
          toast.warning(
            'No workflow states are loaded for this workflow. Expand the workflow and try again.',
          );
          return;
        }
        await pasteIntoStates({ workflowType: node, remaining });
        return;
      }
      default:
        await pasteInto(node, clipboard.pasteType, 'Pasting into');
    }
  };

  const confirmReplace = async () => {
    if (!pending) return;
    const { node, pasteType, overrideData, sequence } = pending;
    setReplacing(true);
    try {
      const result = await withLoading(busyMessage('Overriding paste into', node.label), () =>
        pasteNode({ pasteType, node, copiedData: getClipboard()?.data, override: { data: overrideData } }),
      );
      // The servlet may answer an override with ALREADY_EXISTS again
      if (result.status !== 'SUCCESS') throw new Error(result.message || 'Paste override was not applied.');
      toast.success(result.message || 'Paste override successful.');
      importExportLog.action('PASTE OVERRIDE CONFIRMED', describe(node));
    } catch (error) {
      fail(node, error, 'Paste override failed.');
      return;
    } finally {
      setReplacing(false);
      setPending(null);
    }
    if (sequence) await pasteIntoStates(sequence);
    else refreshAfterAction(node);
  };

  /** Skips this item; a paste to all states goes on with the next state. */
  const cancelReplace = async () => {
    if (!pending) return;
    importExportLog.action('PASTE OVERRIDE CANCELLED', describe(pending.node));
    setPending(null);
    if (pending.sequence) await pasteIntoStates(pending.sequence);
  };

  return { paste, pending, replacing, confirmReplace, cancelReplace };
}
