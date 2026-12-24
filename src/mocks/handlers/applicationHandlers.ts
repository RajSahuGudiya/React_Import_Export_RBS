import type { ServletNode } from '@/types/servlet';
import { DEMO_SESSION_ID } from '../demoSession';
import { demoDatabase } from '../demoDatabase';
import type { DemoHandler } from './types';

/** Session check, application lists and the actions offered per item. */

/** An application row without its contents, as the list calls return it. */
const listRow = ({ childsVector, ...row }: ServletNode): ServletNode => row;

const NODE_TYPE_ACTIONS = [
  'Export NodeTypes',
  '',
  'Copy NodeType',
  'Copy Node Properties',
  'Paste Node Properties',
  '',
  'Delete',
];

const ACTIONS: Record<string, string[]> = {
  WORKFLOWTYPE: [
    'Import WorkflowState',
    'Export WorkflowType',
    '',
    'Make a Copy Workflow Type',
    'Paste Workflow State',
    'Paste NodeType To AllWorkflow States',
    '',
    'Delete',
  ],
  WORKFLOWSTATE: [
    'Import NodeTypes',
    'Export WorkflowState',
    '',
    'Copy Workflow State',
    'Copy all NodeTypes',
    'Paste NodeTypes',
    'Paste all NodeTypes',
    '',
    'Delete',
  ],
  NODETYPESTATE: NODE_TYPE_ACTIONS,
  NODETYPEAPPLICATION: NODE_TYPE_ACTIONS,
  NODEGROUP: ['Export Folder'],
  VIEWERINSTANCESET: ['Import ViewerInstance', 'Export ViewerInstanceSet'],
  VIEWERINSTANCE: ['Move To', 'Export ViewerInstance'],
  QUERYTEMPLATE: ['Export QueryTemplate', 'Delete'],
  CUSTOMSET: ['Export Custom Module'],
  RELATION: ['Export Relation', 'Delete'],
  COMPRESSEDPATH: ['Export CompressedPath', 'Delete'],
  ATTRIBUTESEARCH: ['Export AttributeSearch', 'Delete'],
};

const applicationActions = (application: ServletNode | undefined): string[] => [
  ...(application?.applicationWorkflowEnabled ? ['Import WorkflowType'] : ['Import NodeTypes']),
  'Import Folder',
  'Import QueryTemplate',
  'Import Custom Module',
  'Import Relation',
  'Import CompressedPaths',
  'Import ModelSearchAttribute',
  '',
  'Export Application',
  'Make a copy',
  '',
  ...(application?.applicationWorkflowEnabled ? [] : ['Copy all NodeTypes', 'Paste NodeTypes', '']),
  'Delete Application',
];

export const applicationHandlers: Record<string, DemoHandler> = {
  validateCustomPages: ({ sessionId, applicationName }) => ({
    AUTHENTICATION: sessionId === DEMO_SESSION_ID ? 'SUCCESS' : 'FAILURE',
    AUTHORIZATION: applicationName === 'No Access' ? 'FAILURE' : 'SUCCESS',
  }),

  getAllApplicationsName: () => demoDatabase.applications.map(listRow),

  explodeApplication: ({ applicationName }) =>
    demoDatabase.findApplication(applicationName)?.childsVector ?? {
      error: `Application "${String(applicationName)}" was not found`,
    },

  getItemDetails: ({ nodeName, nodeType }) => ({
    actionCommands:
      nodeType === 'APPLICATION'
        ? applicationActions(demoDatabase.findApplication(nodeName))
        : (ACTIONS[String(nodeType)] ?? []),
  }),
};
