import type { ServletNode } from '@/types/servlet';

/** Builds nodes in the exact shape the servlet returns (type, flags, id fields, childsVector). */

let lastId = 1000;
export const nextId = (): number => ++lastId;
/** Continues numbering after the ids of a stored database. */
export const resumeIdsAfter = (id: number): void => {
  lastId = Math.max(lastId, id);
};
export const currentId = (): number => lastId;

export const application = (
  name: string,
  workflowEnabled: boolean,
  childsVector: ServletNode[],
): ServletNode => ({
  nodeName: name,
  type: 'APPLICATION',
  application: true,
  applicationWorkflowEnabled: workflowEnabled,
  object: { APPLICATION_ID: nextId(), APPLICATION_NAME: name },
  childsVector,
});

export const workflowType = (name: string, childsVector: ServletNode[]): ServletNode => ({
  nodeName: name,
  type: 'WORKFLOWTYPE',
  workflowType: true,
  object: { WORKFLOW_TYPE_ID: nextId(), WORKFLOW_TYPE_NAME: name },
  childsVector,
});

export const workflowState = (name: string, childsVector: ServletNode[]): ServletNode => ({
  nodeName: name,
  type: 'WORKFLOWSTATE',
  workflowState: true,
  object: { STATE_ID: nextId(), STATE_NAME: name },
  childsVector,
});

/** The servlet sends these as a positional array: id first, name at index 4. */
export const stateNodeType = (name: string): ServletNode => ({
  nodeName: name,
  type: 'NODETYPESTATE',
  nodeTypeState: true,
  object: [nextId(), 0, 0, 0, name, 0],
});

export const nodeType = (name: string): ServletNode => ({
  nodeName: name,
  type: 'NODETYPEAPPLICATION',
  nodeTypeApplication: true,
  object: { NODETYPE_ID: nextId(), NODETYPE: name, NODE_TYPE_NAME: name },
});

export const nodeGroup = (name: string, childsVector: ServletNode[]): ServletNode => ({
  nodeName: name,
  type: 'NODEGROUP',
  nodeGroup: true,
  object: { NODE_GROUP_NAME: name },
  childsVector,
});

export const viewerSet = (name: string, childsVector: ServletNode[]): ServletNode => ({
  nodeName: name,
  type: 'VIEWERINSTANCESET',
  viewerInstanceSet: true,
  object: { SET_ID: nextId(), SET_NAME: name },
  childsVector,
});

export const viewerInstance = (name: string): ServletNode => ({
  nodeName: name,
  type: 'VIEWERINSTANCE',
  viewerInstance: true,
  object: { VIEWER_INSTANCES_ID: nextId(), FORM_NAME: name },
});

export const queryTemplate = (name: string): ServletNode => ({
  nodeName: name,
  type: 'QUERYTEMPLATE',
  object: { INSTANCE_NAME: name },
});

export const customSet = (name: string): ServletNode => ({
  nodeName: name,
  type: 'CUSTOMSET',
  customSet: true,
  object: { CUSTOM_SET_ID: nextId(), CUSTOM_SET_NAME: name },
});

export const relation = (name: string): ServletNode => ({ nodeName: name, type: 'RELATION', object: {} });
export const compressedPath = (name: string): ServletNode => ({
  nodeName: name,
  type: 'COMPRESSEDPATH',
  object: {},
});
export const attributeSearch = (name: string): ServletNode => ({
  nodeName: name,
  type: 'ATTRIBUTESEARCH',
  object: {},
});

const NAME_FIELDS = [
  'APPLICATION_NAME',
  'WORKFLOW_TYPE_NAME',
  'STATE_NAME',
  'NODETYPE',
  'NODE_TYPE_NAME',
  'NODE_GROUP_NAME',
  'SET_NAME',
  'FORM_NAME',
  'INSTANCE_NAME',
  'CUSTOM_SET_NAME',
];

/** Deep copy with new ids, optionally renamed. */
export function cloneNode(node: ServletNode, name = node.nodeName): ServletNode {
  const copy: ServletNode = { ...node, nodeName: name };
  if (Array.isArray(node.object)) {
    copy.object = node.object.map((value, index) => (index === 0 ? nextId() : index === 4 ? name : value));
  } else if (node.object) {
    copy.object = Object.fromEntries(
      Object.entries(node.object).map(([key, value]) => [
        key,
        key.endsWith('_ID') ? nextId() : NAME_FIELDS.includes(key) ? name : value,
      ]),
    );
  }
  if (node.childsVector) copy.childsVector = node.childsVector.map((child) => cloneNode(child));
  return copy;
}
