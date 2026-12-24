/**
 * Which copied item each Paste action can paste. No imports, so it can be unit-tested
 * (tests/unit/pasteRules.test.ts).
 *
 * The clipboard holds the copyType of the last Copy (store/applicationTreeStore.ts). Without this
 * check, e.g. a copied workflow state + "Paste NodeTypes" sent a PASTE_WORKFLOW_STATE payload.
 */

const NODE_TYPE_COPIES = Object.freeze(['COPY_NODE_TYPE', 'COPY_ALL_NODE_TYPES']);

/** Normalised action key (spaces removed, lower-case) → copyTypes it accepts. Unlisted ("paste") accepts any. */
const PASTE_ACCEPTS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  pastenodetypes: NODE_TYPE_COPIES,
  pasteallnodetypes: NODE_TYPE_COPIES,
  pastetoallworkflowstates: NODE_TYPE_COPIES,
  pastenodetypetoallworkflowstates: NODE_TYPE_COPIES,
  pasteworkflowstate: Object.freeze(['COPY_WORKFLOW_STATE']),
  pastenodeproperties: Object.freeze(['COPY_NODE_PROPERTIES']),
});

/** What the user copied, in words, for the warning. */
export const COPY_TYPE_LABELS: Readonly<Record<string, string>> = Object.freeze({
  COPY_NODE_TYPE: 'a node type',
  COPY_ALL_NODE_TYPES: 'all node types',
  COPY_WORKFLOW_STATE: 'a workflow state',
  COPY_NODE_PROPERTIES: 'node properties',
});

/**
 */
export function clipboardFitsPasteAction(actionKey: string, copyType: string): boolean {
  const accepted = PASTE_ACCEPTS[actionKey];
  return !accepted || accepted.includes(copyType);
}

/**
 * Warning shown instead of sending a mismatched paste, e.g.
 * '"Paste NodeTypes" can't paste a workflow state ("Review"). Copy a node type first.'
 */
export function pasteMismatchMessage(
  actionLabel: string,
  actionKey: string,
  clipboard?: { copyType: string; sourceNode?: { label?: string } } | null,
): string {
  const copied = COPY_TYPE_LABELS[clipboard?.copyType ?? ''] || 'the copied item';
  const source = clipboard?.sourceNode?.label ? ` ("${clipboard.sourceNode.label}")` : '';
  const expected = (PASTE_ACCEPTS[actionKey] || []).map((type) => COPY_TYPE_LABELS[type]).join(' or ');
  return `"${actionLabel}" can't paste ${copied}${source}. Copy ${expected || 'a matching item'} first.`;
}
