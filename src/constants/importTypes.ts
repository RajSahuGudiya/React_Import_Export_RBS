/**
 * Import action → node type: which upload importType (ws=upload) and import handler (ws=import)
 * an Import action uses. No imports, so it can be unit-tested (tests/unit/importTypes.test.ts).
 */

// ─────────────────────────────────────────────────────────────────────────────
// Upload-type map  (tree node type → multipart upload importType value)
// ─────────────────────────────────────────────────────────────────────────────
export const UPLOAD_TYPE_MAP: Readonly<Record<string, string>> = Object.freeze({
  APPLICATION: 'applications',
  WORKFLOWTYPE: 'workflowtypes',
  WORKFLOWSTATE: 'workflowstates',
  NODETYPE: 'nodetypes',
  NODETYPESTATE: 'nodetypes',
  NODETYPEAPPLICATION: 'nodetypes',
  FOLDER: 'viewerinstanceset',
  NODEGROUP: 'viewerinstanceset',
  EWORKSHEET: 'viewerinstances',
  VIEWERINSTANCESET: 'viewerinstanceset',
  VIEWERINSTANCE: 'viewerinstances',
  QUERYTEMPLATE: 'querytemplates',
  CUSTOMSET: 'customsets',
  RELATION: 'relations',
  COMPRESSED_PATH: 'compressedpaths',
  MODEL_SEARCH_ATTRIBUTE: 'modelsearchattributes',
  CUSTOMMODULE: 'customsets',
});

/**
 * Action names the servlet uses that are not a node type spelling: plurals and the short
 * AttributeSearch name (getItemDetails sends e.g. "Import NodeTypes", "Import CompressedPaths",
 * "Import AttributeSearch"). Keys are the action name after "import", upper-case, no spaces.
 */
const IMPORT_ACTION_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  NODETYPES: 'NODETYPE',
  COMPRESSEDPATHS: 'COMPRESSED_PATH',
  ATTRIBUTESEARCH: 'MODEL_SEARCH_ATTRIBUTE',
  ATTRIBUTESEARCHES: 'MODEL_SEARCH_ATTRIBUTE',
  MODELSEARCHATTRIBUTES: 'MODEL_SEARCH_ATTRIBUTE',
});

/**
 * Node type an Import action is for, from its label ("Import Folder", "Import NodeTypes") or
 * key ("importFolder"). Never falls back to the selected node's type: "Import NodeTypes" on a
 * workflow state must upload node types, not a workflow state.
 */
export function extractNodeTypeKey(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const normalized = input.replace(/\s+/g, '').toLowerCase();
  const match = normalized.match(/^import(.+)$/i);
  if (!match?.[1]) return null;
  const candidate = match[1].toUpperCase();
  if (Object.prototype.hasOwnProperty.call(UPLOAD_TYPE_MAP, candidate)) return candidate;
  const candidateNoUnderscore = candidate.replace(/_/g, '');
  for (const key of Object.keys(UPLOAD_TYPE_MAP)) {
    if (key.replace(/_/g, '') === candidateNoUnderscore) return key;
  }
  // Only reached for names the lookups above do not know, so existing matches are unchanged
  if (Object.prototype.hasOwnProperty.call(IMPORT_ACTION_ALIASES, candidateNoUnderscore)) {
    return IMPORT_ACTION_ALIASES[candidateNoUnderscore];
  }

  return null;
}
