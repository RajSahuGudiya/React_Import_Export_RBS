import { useEffect, useState, type ReactNode } from 'react';
import { ActionSheet } from '@/components/common/ActionSheet';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Panel } from '@/components/common/Panel';
import { SplitLayout } from '@/components/common/SplitLayout';
import { Setting } from '@/components/icons';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useApplicationTreeStore } from '@/store/applicationTreeStore';
import type { AppTreeNode } from '@/types/tree';
import { ApplicationTreePanel } from './ApplicationTreePanel';

interface ApplicationTreeLayoutProps {
  onNodeClick: (node: AppTreeNode) => void;
  onRefresh?: () => void;
  onTitleClick?: () => void;
  titleHint?: string;
  /** Actions of the selected item. `beforeAction` closes the phone sheet, so dialogs open on top of the page. */
  renderActions: (options: { isMobile: boolean; beforeAction: () => void }) => ReactNode;
}

/** Tree next to an Actions panel; on phones the actions open in a bottom sheet. */
export function ApplicationTreeLayout({ onNodeClick, renderActions, ...panel }: ApplicationTreeLayoutProps) {
  const selected = useApplicationTreeStore((state) => state.selected);
  const open = useApplicationTreeStore((state) => state.open);
  const isMobile = useIsMobile();
  const [sheetOpen, setSheetOpen] = useState(false);
  if (sheetOpen && (!isMobile || !selected)) setSheetOpen(false);

  useEffect(() => void open(), [open]);

  const handleNodeClick = (node: AppTreeNode) => {
    onNodeClick(node);
    if (isMobile) setSheetOpen(true);
  };
  const actions = renderActions({ isMobile, beforeAction: () => setSheetOpen(false) });

  return (
    <>
      <SplitLayout
        main={<ApplicationTreePanel {...panel} onNodeClick={handleNodeClick} />}
        aside={
          !isMobile && (
            <Panel
              title="Actions"
              icon={Setting}
              titleExtra={selected && <Badge text={selected.label} type="success" />}
            >
              {selected ? (
                actions
              ) : (
                <EmptyState
                  title="No item selected"
                  description="Select an item from the tree to view available actions"
                />
              )}
            </Panel>
          )
        }
      />
      {isMobile && (
        <ActionSheet open={sheetOpen} onOpenChange={setSheetOpen} title={selected?.label ?? ''}>
          {actions}
        </ActionSheet>
      )}
    </>
  );
}
