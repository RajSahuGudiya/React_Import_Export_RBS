import type { NodeAction } from '@/types/tree';

/** Labels of getItemDetails → internal action keys. */
const ACTION_LABEL_TO_KEY: Readonly<Record<string, string>> = {
  // ── Move To ───────────────────────────────────────────────────────────────
  'Move To': 'moveTo',

  // ── Make a copy ──────────────────────────────────────────────────────────
  'Make a copy': 'makeACopy',

  // ── Export ───────────────────────────────────────────────────────────────
  'Export Application': 'exportApplication',
  'Export Folder': 'exportFolder',
  'Export NodeTypes': 'exportNodeTypes',
  'Export CompressedPaths': 'exportCompressedPaths',
  'Export ModelSearchAttribute': 'exportModelSearchAttribute',
  'Export Relation': 'exportRelation',
  'Export Custom Module': 'exportCustomModule',
  'Export QueryTemplate': 'exportQueryTemplate',
  'Export WorkflowType': 'exportWorkflowType',
  'Export WorkflowState': 'exportWorkflowState',
  'Export ViewerInstanceSet': 'exportViewerInstanceSet',
  'Export ViewerInstance': 'exportViewerInstance',
  'Export NodeTypeState': 'exportNodeTypeState',
  'Export AttributeSearch': 'exportAttributeSearch',
  'Export CompressedPath': 'exportCompressedPath',

  // ── Import ───────────────────────────────────────────────────────────────
  'Import Application': 'importApplication',
  'Import Folder': 'importFolder',
  'Import NodeTypes': 'importNodeType',
  'Import CompressedPaths': 'importCompressedPath',
  'Import ModelSearchAttribute': 'importModelSearchAttribute',
  'Import Relation': 'importRelation',
  'Import Custom Module': 'importCustomSet',
  'Import QueryTemplate': 'importQueryTemplate',
  'Import WorkflowType': 'importWorkflowType',
  'Import WorkflowState': 'importWorkflowState',
  'Import ViewerInstanceSet': 'importViewerInstanceSet',
  'Import ViewerInstance': 'importViewerInstance',
  'Import NodeTypeState': 'importNodeTypeState',
  'Import AttributeSearch': 'importAttributeSearch',
  'Import CompressedPath': 'importCompressedPath',

  // ── Delete ───────────────────────────────────────────────────────────────
  'Delete Application': 'deleteApplication',
  Delete: 'delete',

  // ── Copy ─────────────────────────────────────────────────────────────────
  'Copy all NodeTypes': 'copyAllNodeTypes',
  'Copy NodeType': 'copyNodeType',
  'Copy Workflow State': 'copyWorkflowState',
  'Copy Node Properties': 'copyNodeProperties',

  // ── Paste ─────────────────────────────────────────────────────────────────
  'Paste NodeTypes': 'pasteNodeTypes',
  'Paste all NodeTypes': 'pasteAllNodeTypes',
  Paste: 'paste',
  'Paste to All Workflow States': 'pasteToAllWorkflowStates',
};

const SEPARATORS = new Set(['', '_']);

/** Actions for the panel: separators dropped, unknown labels kept with the label as key. */
export const parseActionLabels = (labels: string[]): NodeAction[] =>
  labels
    .filter((label) => !SEPARATORS.has(label))
    .map((label) => ({ label, key: ACTION_LABEL_TO_KEY[label] ?? label }));

/** "Copy NodeTypes" and "copyNodeTypes" → "copynodetypes": handlers match on this form. */
export const normalizeActionKey = (key: string): string => key.replace(/\s+/g, '').toLowerCase();
