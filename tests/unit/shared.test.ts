import { describe, expect, test } from 'vitest';
import { NODE_TYPE_ALIASES, normalizeNodeType, toApiNodeType } from '@/constants/nodeTypes';
import { parseActionLabels } from '@/constants/actionLabels';
import { busyMessage } from '@/utils/busyMessage';
import { findMissingFields, requireFields } from '@/utils/requireFields';
import { filterApplicationsBySearch, createSearchMatcher, matchesSearchTerm } from '@/utils/searchFilter';
import { buildTreeIconReport } from '@/utils/treeIconReport';
import { decodeAsciiUsername, getUsername, resolveDecodedParams } from '@/utils/urlParams';

interface Row {
  id: string;
  type: string;
  label: string;
  wt?: string;
  children: Row[];
}
const ICONS: Record<string, string> = { WORKFLOWTYPE: 'DataLine', WORKFLOWSTATE: 'Promotion' };
const read = {
  childrenOf: (n: Row) => n.children,
  typeOf: (n: Row) => n.type,
  labelOf: (n: Row) => n.label,
  iconOf: (n: Row) => ICONS[n.type] || 'Document',
  isFallbackIcon: (n: Row) => !(n.type in ICONS),
  detailsOf: (n: Row) => ({ id: n.id, workflowTypeName: n.wt, empty: '' }),
};

describe('tree icon report', () => {
  test('lists every child in tree order with level, icon and details', () => {
    const tree: Row[] = [
      {
        id: '1-0',
        type: 'WORKFLOWTYPE',
        label: 'Support',
        wt: 'Support',
        children: [{ id: '1-0-0', type: 'WORKFLOWSTATE', label: 'Open', wt: 'Support', children: [] }],
      },
      { id: '1-1', type: 'COMPRESSED_PATH', label: 'Path A', children: [] },
    ];
    const { summary, items } = buildTreeIconReport(tree, read);
    expect(items).toEqual([
      {
        level: 1,
        label: 'Support',
        type: 'WORKFLOWTYPE',
        icon: 'DataLine',
        details: { id: '1-0', workflowTypeName: 'Support' },
      },
      {
        level: 2,
        label: 'Open',
        type: 'WORKFLOWSTATE',
        icon: 'Promotion',
        details: { id: '1-0-0', workflowTypeName: 'Support' },
      },
      {
        level: 1,
        label: 'Path A',
        type: 'COMPRESSED_PATH',
        icon: 'Document',
        iconFallback: true,
        details: { id: '1-1' },
      },
    ]);
    expect(summary).toEqual({
      total: 3,
      byType: {
        WORKFLOWTYPE: { count: 1, icon: 'DataLine' },
        WORKFLOWSTATE: { count: 1, icon: 'Promotion' },
        COMPRESSED_PATH: { count: 1, icon: 'Document' },
      },
      fallbackIconTypes: ['COMPRESSED_PATH'],
      maxDepth: 2,
    });
  });

  test('handles an application with no children', () => {
    expect(buildTreeIconReport([], read)).toEqual({
      summary: { total: 0, byType: {}, fallbackIconTypes: [], maxDepth: 0 },
      items: [],
    });
  });
});

describe('search', () => {
  test.each([
    ['Finance App', 'app', true],
    ['Finance App', 'hr', false],
    ['Finance App', 'fin%app', true],
    ['A1B', 'a_b', true],
    ['AB', 'a_b', false],
    ['Sales (EU)', '(eu)', true],
    ['Sales EU', '(eu)', false],
    ['a.b', 'a.b', true],
    ['axb', 'a.b', false],
  ])('%s matches %s: %s', (value, term, expected) => {
    expect(matchesSearchTerm(value, term)).toBe(expected);
  });

  test('an empty search term matches everything, including empty values', () => {
    const matches = createSearchMatcher('  ');
    expect([matches(''), matches(undefined)]).toEqual([true, true]);
  });

  test('the application filter returns the original rows', () => {
    const rows = [{ label: 'HR App' }, { label: 'Finance' }];
    expect(filterApplicationsBySearch(rows, 'hr')[0]).toBe(rows[0]);
    expect(filterApplicationsBySearch(rows, 'zzz')).toEqual([]);
  });
});

test('findMissingFields lists empty values', () => {
  expect(findMissingFields({ a: 'x', b: '', c: null, d: undefined, e: 0 })).toEqual(['b', 'c', 'd', 'e']);
});

test('requireFields names the action, type and every missing field', () => {
  const context = { prefix: '[ImportService]', action: 'copy', nodeType: 'COPY_NODE_TYPE' };
  expect(() => requireFields({ applicationName: '', workflowTypeName: null }, context)).toThrow(
    '[ImportService] Cannot copy "COPY_NODE_TYPE": missing required field(s): applicationName, workflowTypeName.',
  );
  expect(() => requireFields({ a: 'x' }, context)).not.toThrow();
});

test('node type aliases round-trip between the servlet and app spellings', () => {
  for (const [apiType, appType] of Object.entries(NODE_TYPE_ALIASES)) {
    expect(normalizeNodeType(apiType)).toBe(appType);
    expect(toApiNodeType(appType)).toBe(apiType);
  }
  expect([normalizeNodeType('APPLICATION'), toApiNodeType('APPLICATION')]).toEqual([
    'APPLICATION',
    'APPLICATION',
  ]);
});

test('busyMessage formats "<action> <name>..." or "<action>..."', () => {
  expect(busyMessage('Exporting', ' Sales ')).toBe('Exporting Sales...');
  expect(busyMessage('Loading', '')).toBe('Loading...');
});

test('action labels: separators are dropped and unknown labels kept', () => {
  expect(parseActionLabels(['Import Folder', '', '_', 'Something New'])).toEqual([
    { label: 'Import Folder', key: 'importFolder' },
    { label: 'Something New', key: 'Something New' },
  ]);
});

test('URL parameters: plain, base64 ED, character-code usernames, undecodable ED', () => {
  expect(getUsername('?username=117_115_101_114')).toBe('user');
  expect(decodeAsciiUsername('jane.doe')).toBe('jane.doe');
  const ED = btoa('username=jane&SESSION_ID=1');
  expect(resolveDecodedParams(`?ED=${encodeURIComponent(ED)}`)).toEqual({
    username: 'jane',
    SESSION_ID: '1',
  });
  expect(resolveDecodedParams('?ED=%%%')).toBeNull();
});
