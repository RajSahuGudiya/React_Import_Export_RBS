import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { ApplicationTreeLayout } from '@/components/applicationTree/ApplicationTreeLayout';
import { Skeleton } from '@/components/base/Skeleton';
import { ActionList } from '@/components/common/ActionList';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { normalizeActionKey } from '@/constants/actionLabels';
import { useRetained } from '@/hooks/useRetained';
import { importExportLog } from '@/logging';
import { useApplicationTreeStore } from '@/store/applicationTreeStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import type { AppTreeNode, NodeAction } from '@/types/tree';
import { runExport } from '@/utils/runExport';
import { getUsername } from '@/utils/urlParams';
import { toActionItem } from './actionAppearance';
import { ImportDialog } from './ImportDialog';
import { MakeCopyDialog } from './MakeCopyDialog';
import { MoveDialog } from './MoveDialog';
import { runDelete } from './runDelete';
import { useImportFlow } from './useImportFlow';
import { useMakeCopyFlow } from './useMakeCopyFlow';
import { useMoveFlow } from './useMoveFlow';
import { copyToClipboard, usePasteFlow } from './usePasteFlow';

/** /import-export: the server decides which actions an item offers; this screen runs them. */
export function ImportExportPage() {
  const username = getUsername(useLocation().search);
  const { applications, selected, actions, loadingActions, select, loadActions, explode } =
    useApplicationTreeStore();
  const imports = useImportFlow(username);
  const pastes = usePasteFlow();
  const copies = useMakeCopyFlow(username);
  const moves = useMoveFlow(username);
  const importOverride = useRetained(imports.override);
  const pasteOverride = useRetained(pastes.pending);
  const copyOverride = useRetained(copies.pending);

  useEffect(() => importExportLog.info('IMPORT EXPORT VIEW LOADED', { username }), [username]);

  const handleNodeClick = (node: AppTreeNode) => {
    useStatusMessageStore.getState().clear();
    if (select(node)) {
      importExportLog.action('NODE SELECTED', { node: node.label, nodeType: node.type, username });
      void loadActions(node);
    }
    // Also for a second click, which retries an application that failed to load
    void explode(node);
  };

  const handleAction = (action: NodeAction, node: AppTreeNode) => {
    useStatusMessageStore.getState().clear();
    importExportLog.action('ACTION SELECTED', {
      action: action.label,
      actionKey: action.key,
      node: node.label,
      nodeType: node.type,
    });
    const key = normalizeActionKey(action.key);

    if (key.startsWith('import')) return imports.start(action.label);
    if (key.startsWith('export')) return void runExport(node);
    if (key.startsWith('delete')) return void runDelete(node, username);
    switch (key) {
      case 'copyallnodetypes':
        return void copyToClipboard('COPY_ALL_NODE_TYPES', node);
      case 'copynodetype':
      case 'copynodetypes':
        return void copyToClipboard('COPY_NODE_TYPE', node);
      case 'copyworkflowstate':
        return void copyToClipboard('COPY_WORKFLOW_STATE', node);
      case 'copynodeproperties':
        return void copyToClipboard('COPY_NODE_PROPERTIES', node);
      case 'paste':
      case 'pastenodetypes':
      case 'pasteworkflowstate':
      case 'pastenodeproperties':
      case 'pasteallnodetypes':
      case 'pastenodetypetoallworkflowstates':
      case 'pastetoallworkflowstates':
        return void pastes.paste(action, key, node);
      case 'makeacopy':
      case 'makeacopyworkflowtype':
        return copies.start(node);
      case 'moveto':
        return moves.start(node);
      default:
        return importExportLog.warning('UNHANDLED ACTION', { action: action.label, key });
    }
  };

  const importTarget = imports.target;
  const importTargetName =
    importTarget && importTarget.node.id && !/^import\s*application/i.test(importTarget.action)
      ? importTarget.node.label
      : '';

  return (
    <div className="h-full">
      <ApplicationTreeLayout
        onNodeClick={handleNodeClick}
        onTitleClick={() => imports.start()}
        titleHint="Click to Import Application"
        onRefresh={() => importExportLog.action('TREE REFRESH REQUESTED', { username })}
        renderActions={({ isMobile, beforeAction }) => {
          if (loadingActions)
            return (
              <div className={isMobile ? 'p-4' : 'p-3'}>
                <Skeleton rows={isMobile ? 3 : 5} />
              </div>
            );
          if (!selected || !actions.length) {
            return (
              <EmptyState
                tone="warning"
                title="No actions available"
                description="No actions are available for the selected item."
              />
            );
          }
          return (
            <ActionList
              actions={actions.map(toActionItem)}
              onSelect={(action) => {
                beforeAction();
                handleAction(action, selected);
              }}
            />
          );
        }}
      />

      <ImportDialog
        open={imports.open}
        label={importTarget?.action ?? ''}
        targetName={importTargetName}
        state={imports.state}
        onFile={imports.chooseFile}
        onUpload={() => void imports.upload()}
        onImport={() => void imports.runImport()}
        onClose={imports.close}
        onClosed={imports.reset}
      />
      <ConfirmDialog
        open={imports.override !== null}
        title="Item Already Exists"
        message={importOverride?.message ?? ''}
        confirmText="Override"
        loading={imports.overriding}
        onConfirm={() => void imports.confirmOverride()}
        onCancel={imports.cancelOverride}
      />
      <MakeCopyDialog
        form={copies.form}
        applications={applications.map((application) => application.label)}
        onChange={copies.setForm}
        onSubmit={() => void copies.submit()}
        onClose={copies.close}
      />
      <ConfirmDialog
        open={copies.pending !== null}
        title={copyOverride?.request.node.label ?? ''}
        message={copyOverride?.message ?? ''}
        confirmText="Yes"
        cancelText="No"
        confirmType="primary"
        width="420px"
        loading={copies.replacing}
        onConfirm={() => void copies.confirmReplace()}
        onCancel={copies.cancelReplace}
      />
      <MoveDialog
        form={moves.form}
        moving={moves.moving}
        onChange={moves.setForm}
        onSubmit={() => void moves.submit()}
        onClose={moves.close}
      />
      <ConfirmDialog
        open={pastes.pending !== null}
        title="Item Already Exists"
        message={pasteOverride?.message ?? ''}
        confirmText="Replace"
        loading={pastes.replacing}
        onConfirm={() => void pastes.confirmReplace()}
        onCancel={() => void pastes.cancelReplace()}
      />
    </div>
  );
}
