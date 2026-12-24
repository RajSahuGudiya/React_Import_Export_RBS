const NODE_TYPE_LABELS: Readonly<Record<string, string>> = {
  APPLICATION: 'Application',
  WORKFLOWTYPE: 'Workflow Type',
  WORKFLOWSTATE: 'Workflow State',
  NODETYPE: 'Node Type',
  NODETYPESTATE: 'Node Type State',
  NODETYPEAPPLICATION: 'Node Type',
  FOLDER: 'Folder',
  NODEGROUP: 'Node Group',
  EWORKSHEET: 'EWorksheet',
  VIEWERINSTANCESET: 'Viewer Instance Set',
  VIEWERINSTANCE: 'Viewer Instance',
  QUERYTEMPLATE: 'Query Template',
  CUSTOMSET: 'Custom Set',
  RELATION: 'Relation',
  COMPRESSED_PATH: 'Compressed Path',
  MODEL_SEARCH_ATTRIBUTE: 'Model Search Attribute',
};

export const nodeTypeLabel = (type: string): string => NODE_TYPE_LABELS[type] ?? (type || 'Configuration');
