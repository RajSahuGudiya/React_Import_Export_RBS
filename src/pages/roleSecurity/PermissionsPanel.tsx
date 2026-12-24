import { useState } from 'react';
import { Button } from '@/components/base/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Panel } from '@/components/common/Panel';
import { SearchInput } from '@/components/common/SearchInput';
import { TreeNodeLabel } from '@/components/common/TreeNodeLabel';
import { TreeView } from '@/components/common/TreeView';
import { Check, Key } from '@/components/icons';
import { getApplicationIconSrc } from '@/constants/nodeIcons';
import { flattenTree } from '@/utils/flattenTree';
import type { PermissionNode } from '@/utils/roleSecurityTree';
import { roleLabel, useRoleSecurityStore } from './roleSecurityStore';

const visibleRows = (tree: PermissionNode[]) =>
  flattenTree(tree, {
    childrenOf: (node) => node.children,
    isExpanded: (node) => node.expanded,
    isExpandable: (node) => !node.isLeaf,
    isVisible: (node) => node.visible,
  });

export function PermissionsPanel() {
  // The whole store: the nodes change in place, and `revision` renders this panel again
  const {
    selected,
    displayedRole,
    status,
    tree,
    saving,
    loadingPermissions,
    assignedApplications,
    applyFilter,
    save,
    check,
    toggleExpanded,
  } = useRoleSecurityStore();
  const [searchText, setSearchText] = useState('');
  const shown = selected && displayedRole;

  return (
    <Panel
      title="Permissions"
      icon={Key}
      scroll={false}
      bodyClassName="py-1 pl-1 pr-0"
      titleExtra={selected && <Badge text={roleLabel(displayedRole ?? selected.name)} type="danger" />}
      actions={
        <>
          {selected && (
            <Button
              type="success"
              size="small"
              icon={Check}
              loading={saving}
              disabled={loadingPermissions || status === 'failed'}
              onClick={() => void save()}
            >
              Save
            </Button>
          )}
          <SearchInput
            label="Search applications"
            disabled={!selected || !tree.length}
            value={searchText}
            onValueChange={setSearchText}
            onSearch={applyFilter}
            onClear={() => applyFilter('')}
          />
        </>
      }
      footer={shown && status === 'ready' && <>{assignedApplications} Application(s) assigned.</>}
    >
      {!shown ? (
        <EmptyState
          title="No role selected"
          description="Select a role from the list to view and modify permissions"
        />
      ) : status === 'failed' ? (
        <EmptyState
          tone="warning"
          title="Permissions not loaded"
          description="The permissions of this role could not be loaded. Use “Refresh permissions” on the role to try again."
        />
      ) : (
        <TreeView
          label="Permissions"
          rows={visibleRows(tree)}
          indent={18}
          scrollbar="native"
          emptyText="No Data"
          onToggle={({ item }) => void toggleExpanded(item)}
          checkbox={{
            isChecked: ({ item }) => item.checked,
            onChange: ({ item }, checked) => check(item, checked),
            label: ({ item }) => item.label,
          }}
          renderLabel={({ item }) => (
            <TreeNodeLabel
              label={item.label}
              type={item.nodeType}
              strong={item.assigned}
              loading={item.loading}
              imageSrc={
                item.nodeType === 'APPLICATION'
                  ? getApplicationIconSrc(item.rawNode.applicationWorkflowEnabled)
                  : undefined
              }
            />
          )}
        />
      )}
    </Panel>
  );
}
