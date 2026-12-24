import { expect, test } from 'vitest';
import { UPLOAD_TYPE_MAP, extractNodeTypeKey } from '@/constants/importTypes';

const eq = (actual: unknown, expected: unknown, message?: string) => expect(actual, message).toBe(expected);
const ok = (value: unknown, message?: string) => expect(value, message).toBeTruthy();
const typeOf = (input: unknown) => extractNodeTypeKey(input) ?? '';

// The resolver before the alias fix, verbatim: every action it resolved must resolve the same now
function legacyExtractNodeTypeKey(input: unknown): string | null {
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
  return null;
}

// Import labels from ACTION_LABEL_TO_KEY (constants/actionLabels.ts) → their mapped keys,
// plus labels the servlet sends that are not in that map (seen in getItemDetails responses)
const LABEL_TO_KEY = {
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
};
const UNMAPPED_LABELS = ['Import Workflow State', 'Import Workflow Type', 'Import Custom Set'];
const ALL_INPUTS = [...Object.keys(LABEL_TO_KEY), ...Object.values(LABEL_TO_KEY), ...UNMAPPED_LABELS];

// Node types buildImportPayload (services/importService.ts) has an import handler for
const PAYLOAD_TYPES = new Set([
  'APPLICATION',
  'WORKFLOWTYPE',
  'WORKFLOWSTATE',
  'NODETYPE',
  'NODETYPEAPPLICATION',
  'NODETYPESTATE',
  'FOLDER',
  'NODEGROUP',
  'VIEWERINSTANCESET',
  'EWORKSHEET',
  'VIEWERINSTANCE',
  'QUERYTEMPLATE',
  'CUSTOMMODULE',
  'CUSTOMSET',
  'RELATION',
  'COMPRESSED_PATH',
  'MODEL_SEARCH_ATTRIBUTE',
]);

test('every import action that resolved before resolves to the same node type', () => {
  for (const input of ALL_INPUTS) {
    const before = legacyExtractNodeTypeKey(input);
    if (before !== null) eq(extractNodeTypeKey(input), before, input);
  }
});

test('the labels that used to fail now resolve (they threw before any request was sent)', () => {
  eq(legacyExtractNodeTypeKey('Import NodeTypes'), null);
  eq(extractNodeTypeKey('Import NodeTypes'), 'NODETYPE');
  eq(extractNodeTypeKey('Import CompressedPaths'), 'COMPRESSED_PATH');
  eq(extractNodeTypeKey('Import AttributeSearch'), 'MODEL_SEARCH_ATTRIBUTE');
  eq(extractNodeTypeKey('importAttributeSearch'), 'MODEL_SEARCH_ATTRIBUTE');
});

test('every known import label and key resolves to a type with an upload type and an import handler', () => {
  for (const input of ALL_INPUTS) {
    const type = typeOf(input);
    ok(type, `${input} did not resolve`);
    ok(UPLOAD_TYPE_MAP[type], `${input} → ${type} has no upload importType`);
    ok(PAYLOAD_TYPES.has(type), `${input} → ${type} has no import handler`);
  }
});

// importType that buildImportPayload sends for each node type (ws=import)
const IMPORT_TYPE: Record<string, string> = {
  APPLICATION: 'APPLICATION',
  WORKFLOWTYPE: 'WORKFLOW_TYPE',
  WORKFLOWSTATE: 'WORKFLOW_STATE',
  NODETYPE: 'NODE_TYPE',
  NODETYPEAPPLICATION: 'NODE_TYPE',
  NODETYPESTATE: 'NODE_TYPE',
  FOLDER: 'FOLDER',
  NODEGROUP: 'FOLDER',
  VIEWERINSTANCESET: 'FOLDER',
  EWORKSHEET: 'EWORKSHEET',
  VIEWERINSTANCE: 'EWORKSHEET',
  QUERYTEMPLATE: 'QUERY_TEMPLATE',
  CUSTOMMODULE: 'CUSTOM_SET',
  CUSTOMSET: 'CUSTOM_SET',
  RELATION: 'RELATION',
  COMPRESSED_PATH: 'COMPRESSED_PATHS',
  MODEL_SEARCH_ATTRIBUTE: 'MODEL_SEARCH_ATTRIBUTE',
};

test('a label and its mapped key send the same upload and import types', () => {
  // e.g. "Import Custom Module" → CUSTOMMODULE and importCustomSet → CUSTOMSET: both customsets / CUSTOM_SET
  for (const [label, key] of Object.entries(LABEL_TO_KEY)) {
    const [a, b] = [typeOf(label), typeOf(key)];
    eq(UPLOAD_TYPE_MAP[a], UPLOAD_TYPE_MAP[b], `${label} upload`);
    eq(IMPORT_TYPE[a], IMPORT_TYPE[b], `${label} import`);
  }
});

test('upload importType sent for the fixed labels (unchanged values from UPLOAD_TYPE_MAP)', () => {
  eq(UPLOAD_TYPE_MAP[typeOf('Import NodeTypes')], 'nodetypes');
  eq(UPLOAD_TYPE_MAP[typeOf('Import CompressedPaths')], 'compressedpaths');
  eq(UPLOAD_TYPE_MAP[typeOf('Import AttributeSearch')], 'modelsearchattributes');
});

test('never guesses: non-import and unknown actions stay unresolved', () => {
  for (const input of [
    'Export Folder',
    'Delete',
    'Import',
    'Import Something Else',
    '',
    null,
    undefined,
    42,
  ]) {
    eq(extractNodeTypeKey(input), null, String(input));
  }
});
