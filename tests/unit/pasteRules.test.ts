import { expect, test } from 'vitest';
import { clipboardFitsPasteAction, pasteMismatchMessage } from '@/constants/pasteRules';

const eq = (actual: unknown, expected: unknown, message?: string) => expect(actual, message).toBe(expected);
const same = (actual: unknown, expected: unknown) => expect(actual).toEqual(expected);

const ALL_COPY_TYPES = [
  'COPY_NODE_TYPE',
  'COPY_ALL_NODE_TYPES',
  'COPY_WORKFLOW_STATE',
  'COPY_NODE_PROPERTIES',
];

test('node-type paste actions accept copied node types only', () => {
  for (const action of [
    'pastenodetypes',
    'pasteallnodetypes',
    'pastetoallworkflowstates',
    'pastenodetypetoallworkflowstates',
  ]) {
    eq(clipboardFitsPasteAction(action, 'COPY_NODE_TYPE'), true, action);
    eq(clipboardFitsPasteAction(action, 'COPY_ALL_NODE_TYPES'), true, action);
    eq(clipboardFitsPasteAction(action, 'COPY_WORKFLOW_STATE'), false, action);
    eq(clipboardFitsPasteAction(action, 'COPY_NODE_PROPERTIES'), false, action);
  }
});

test('Paste Workflow State and Paste Node Properties accept only their own copy', () => {
  same(
    ALL_COPY_TYPES.filter((t) => clipboardFitsPasteAction('pasteworkflowstate', t)),
    ['COPY_WORKFLOW_STATE'],
  );
  same(
    ALL_COPY_TYPES.filter((t) => clipboardFitsPasteAction('pastenodeproperties', t)),
    ['COPY_NODE_PROPERTIES'],
  );
});

test('plain "Paste" keeps accepting whatever was copied', () => {
  for (const type of ALL_COPY_TYPES) eq(clipboardFitsPasteAction('paste', type), true, type);
});

test('the warning names the action, what was copied and what to copy instead', () => {
  const clipboard = { copyType: 'COPY_WORKFLOW_STATE', sourceNode: { label: 'Review' } };
  eq(
    pasteMismatchMessage('Paste NodeTypes', 'pastenodetypes', clipboard),
    '"Paste NodeTypes" can\'t paste a workflow state ("Review"). Copy a node type or all node types first.',
  );
  eq(
    pasteMismatchMessage('Paste Workflow State', 'pasteworkflowstate', { copyType: 'COPY_NODE_TYPE' }),
    '"Paste Workflow State" can\'t paste a node type. Copy a workflow state first.',
  );
});
