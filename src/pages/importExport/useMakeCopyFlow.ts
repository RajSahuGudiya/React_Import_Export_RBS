import { useState } from 'react';
import { importExportLog } from '@/logging';
import { makeCopy, type MakeCopyRequest } from '@/services/importService';
import { refreshAfterAction } from '@/store/applicationTreeStore';
import { withLoading } from '@/store/loadingStore';
import { toast } from '@/store/toastStore';
import type { AppTreeNode } from '@/types/tree';
import { busyMessage } from '@/utils/busyMessage';
import { errorMessage } from '@/utils/errors';
import { requireUsername } from './requireUsername';

export interface CopyForm {
  node: AppTreeNode;
  name: string;
  /** Workflow types only: the application that receives the copy. */
  targetApplication: string;
}

interface PendingReplace {
  request: MakeCopyRequest;
  message: string;
}

/**
 * Some finished copies are reported with a non-SUCCESS status and a success message.
 * "unsuccessful", "not successful" and anything mentioning a failure stay errors.
 */
export function isSuccessMessage(message: string): boolean {
  const text = message.replace(/^Make a Copy failed:\s*/i, '');
  return /\bsuccess/i.test(text) && !/unsuccess|not\s+success|fail|error/i.test(text);
}

/** "Make a Copy" of an application or a workflow type. */
export function useMakeCopyFlow(username: string) {
  const [form, setForm] = useState<CopyForm | null>(null);
  const [pending, setPending] = useState<PendingReplace | null>(null);
  const [replacing, setReplacing] = useState(false);

  const start = (node: AppTreeNode) => {
    const isWorkflowType = node.type === 'WORKFLOWTYPE';
    const label = node.label.trim();
    setForm({
      node,
      name: isWorkflowType ? label : label && `${label}_Copy`,
      targetApplication: isWorkflowType ? (node.applicationName ?? '') : '',
    });
  };

  const submit = async () => {
    if (!form) return;
    const { node } = form;
    const isWorkflowType = node.type === 'WORKFLOWTYPE';
    const copyName = form.name.trim();
    const targetApplicationName = isWorkflowType ? form.targetApplication.trim() : null;
    if (!isWorkflowType && node.type !== 'APPLICATION') {
      toast.warning('Make a Copy is only available for Applications and Workflow Types.');
      return;
    }
    if (!copyName) {
      toast.warning('Please enter a name for the copy.');
      return;
    }
    if (isWorkflowType && !targetApplicationName) {
      toast.warning('Please select the target application for the copied workflow type.');
      return;
    }
    if (!requireUsername(username)) return;

    const request: MakeCopyRequest = { node, copyName, username, targetApplicationName };
    const askToReplace = (message = '') =>
      setPending({
        // The chosen target application stays part of the request
        request,
        message: message.includes(copyName)
          ? message
          : `Workflow Type "${copyName}" already exists. Do you want to replace it?`,
      });
    const succeed = (message?: string) => {
      toast.success(message || `Copy of "${node.label}" created successfully!`);
      refreshAfterAction(node);
    };

    setForm(null);
    try {
      const result = await withLoading(busyMessage('Creating copy of', node.label), () => makeCopy(request));
      if (result.status === 'SUCCESS') succeed(result.message);
      else if (isWorkflowType) askToReplace(result.message);
      else toast.warning(result.message || `"${copyName}" already exists.`);
    } catch (error) {
      importExportLog.error('MAKE COPY UI FAILED', error, {
        node: node.label,
        nodeType: node.type,
        copyName,
      });
      const message = errorMessage(error, 'Make a Copy failed');
      if (isSuccessMessage(message)) succeed(message);
      else if (isWorkflowType && message.toLowerCase().includes('already exist')) askToReplace(message);
      else toast.error(message);
    }
  };

  const confirmReplace = async () => {
    if (!pending) return;
    const { request } = pending;
    setReplacing(true);
    try {
      const result = await withLoading(busyMessage('Overriding copy of', request.node.label), () =>
        makeCopy({ ...request, override: true }),
      );
      if (result.status === 'SUCCESS') {
        toast.success(result.message || `Workflow Type "${request.copyName}" replaced successfully.`);
        refreshAfterAction(request.node);
      } else {
        toast.warning(result.message || `Workflow Type "${request.copyName}" already exists.`);
      }
    } catch (error) {
      importExportLog.error('MAKE COPY OVERRIDE FAILED', error, {
        node: request.node.label,
        copyName: request.copyName,
      });
      toast.error(errorMessage(error, 'Override failed'));
    } finally {
      setReplacing(false);
      setPending(null);
    }
  };

  return {
    form,
    setForm,
    start,
    submit,
    close: () => setForm(null),
    pending,
    replacing,
    confirmReplace,
    cancelReplace: () => setPending(null),
  };
}
