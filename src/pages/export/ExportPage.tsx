import { useEffect, useState } from 'react';
import { ApplicationTreeLayout } from '@/components/applicationTree/ApplicationTreeLayout';
import { ActionList } from '@/components/common/ActionList';
import { EmptyState } from '@/components/common/EmptyState';
import { Download } from '@/components/icons';
import { exportLog } from '@/logging';
import { canExport, getExportTypeName } from '@/services/exportService';
import { useApplicationTreeStore } from '@/store/applicationTreeStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import type { AppTreeNode } from '@/types/tree';
import { runExport } from '@/utils/runExport';

/** /export: export only, without asking the server which actions are allowed. */
export function ExportPage() {
  const { selected, select, explode } = useApplicationTreeStore();
  const [exporting, setExporting] = useState(false);
  useEffect(() => exportLog.info('EXPORT VIEW LOADED'), []);

  const handleNodeClick = (node: AppTreeNode) => {
    useStatusMessageStore.getState().clear();
    select(node);
    void explode(node);
  };

  const handleExport = async (node: AppTreeNode) => {
    useStatusMessageStore.getState().clear();
    exportLog.action('EXPORT WEB VIEW EXPORT REQUESTED', { node: node.label, nodeType: node.type });
    setExporting(true);
    await runExport(node);
    setExporting(false);
  };

  return (
    <ApplicationTreeLayout
      onNodeClick={handleNodeClick}
      renderActions={({ beforeAction }) =>
        selected && canExport(selected.type) ? (
          <ActionList
            actions={[
              {
                key: 'export',
                label: `Export ${getExportTypeName(selected.type)}`,
                type: 'success',
                icon: Download,
                loading: exporting,
              },
            ]}
            onSelect={() => {
              beforeAction();
              void handleExport(selected);
            }}
          />
        ) : (
          <EmptyState
            tone="warning"
            title="Export not available"
            description="This item can't be exported. Select an application, workflow, node type, folder or another exportable item."
          />
        )
      }
    />
  );
}
