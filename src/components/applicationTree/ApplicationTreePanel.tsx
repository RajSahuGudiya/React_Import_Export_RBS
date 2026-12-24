import { useMemo, useState } from 'react';
import { Button } from '@/components/base/Button';
import { Panel } from '@/components/common/Panel';
import { SearchInput } from '@/components/common/SearchInput';
import { TreeNodeLabel } from '@/components/common/TreeNodeLabel';
import { TreeView } from '@/components/common/TreeView';
import { List, Refresh } from '@/components/icons';
import { getApplicationIconSrc } from '@/constants/nodeIcons';
import { getWorkflowEnabledFlag } from '@/services/applicationService';
import { useApplicationTreeStore } from '@/store/applicationTreeStore';
import { useStatusMessageStore } from '@/store/statusMessageStore';
import type { AppTreeNode } from '@/types/tree';
import { flattenTree } from '@/utils/flattenTree';
import { filterApplicationsBySearch } from '@/utils/searchFilter';

interface ApplicationTreePanelProps {
  onNodeClick: (node: AppTreeNode) => void;
  onRefresh?: () => void;
  onTitleClick?: () => void;
  titleHint?: string;
}

const iconOf = (node: AppTreeNode) =>
  node.type === 'APPLICATION'
    ? getApplicationIconSrc(node.applicationWorkflowEnabled ?? getWorkflowEnabledFlag(node.label))
    : undefined;

/** Applications panel of the Import/Export and Export screens. */
export function ApplicationTreePanel({
  onNodeClick,
  onRefresh,
  onTitleClick,
  titleHint,
}: ApplicationTreePanelProps) {
  const { applications, loadError, expandedIds, loadingIds, selected, search, toggle, filter, reload } =
    useApplicationTreeStore();
  const [searchText, setSearchText] = useState('');
  /** Only for the Refresh button, not for the first load. */
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(
    () => (search ? filterApplicationsBySearch(applications, search) : applications),
    [applications, search],
  );
  const rows = useMemo(
    () =>
      flattenTree(filtered, {
        childrenOf: (node) => node.children,
        isExpanded: (node) => expandedIds.has(node.id),
      }),
    [filtered, expandedIds],
  );

  const refresh = async () => {
    useStatusMessageStore.getState().clear();
    onRefresh?.();
    setRefreshing(true);
    // No focus: an application the user has closed stays closed
    await reload(null);
    setRefreshing(false);
  };

  return (
    <Panel
      title="Applications"
      icon={List}
      onTitleClick={onTitleClick}
      titleHint={titleHint}
      scroll={false}
      bodyClassName="py-1 pl-1 pr-0"
      actions={
        <>
          <Button
            type="primary"
            size="small"
            icon={Refresh}
            loading={refreshing}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
          <SearchInput
            label="Search applications"
            value={searchText}
            onValueChange={setSearchText}
            onSearch={filter}
            onClear={() => filter('')}
          />
        </>
      }
      footer={
        <>
          Applications: {filtered.length} / {applications.length}
        </>
      }
    >
      <TreeView
        label="Applications"
        rows={rows}
        indent={16}
        scrollbar="overlay"
        currentId={selected?.id ?? null}
        emptyText={loadError ?? 'No applications found'}
        onSelect={(row) => onNodeClick(row.item)}
        onToggle={(row) => toggle(row.id)}
        renderLabel={({ item }) => (
          <TreeNodeLabel
            label={item.label}
            type={item.type}
            imageSrc={iconOf(item)}
            loading={loadingIds.has(item.id)}
          />
        )}
      />
    </Panel>
  );
}
