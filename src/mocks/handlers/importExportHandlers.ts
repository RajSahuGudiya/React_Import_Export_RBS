import type { ServletNode, ServletResult } from '@/types/servlet';
import { standardApplication } from '../data/applications';
import { createArchive, readArchive, type DemoManifest } from '../demoArchive';
import { demoDatabase } from '../demoDatabase';
import {
  attributeSearch,
  cloneNode,
  compressedPath,
  customSet,
  nextId,
  nodeType,
  queryTemplate,
  relation,
  stateNodeType,
  viewerInstance,
  viewerSet,
  workflowState,
  workflowType,
} from '../nodeFactory';
import {
  DemoRequestError,
  childNamed,
  exists,
  failure,
  mustFind,
  putChild,
  removeChild,
  success,
  type DemoHandler,
  type DemoRequest,
} from './types';

/** Import, export, delete, move, copy, paste and make-a-copy on the demo data. */

const NODE_TYPES = ['NODETYPEAPPLICATION', 'NODETYPESTATE'];

// ─── Locating items ──────────────────────────────────────────────────────────

const applicationOf = (request: DemoRequest) =>
  mustFind(demoDatabase.findApplication(request.applicationName), 'Application', request.applicationName);

const workflowTypeOf = (request: DemoRequest) =>
  mustFind(
    childNamed(applicationOf(request), request.workflowTypeName, 'WORKFLOWTYPE'),
    'Workflow Type',
    request.workflowTypeName,
  );

const workflowStateOf = (request: DemoRequest) =>
  mustFind(
    childNamed(workflowTypeOf(request), request.workflowStateName, 'WORKFLOWSTATE'),
    'Workflow State',
    request.workflowStateName,
  );

/** Where node types live: a workflow state, or the application itself when it has no workflow. */
const nodeTypeParentOf = (request: DemoRequest) =>
  request.workflowStateName ? workflowStateOf(request) : applicationOf(request);

/** Parent of a named node type; without workflow it can also sit inside a node group. */
function nodeTypeOwner(request: DemoRequest): ServletNode {
  const parent = nodeTypeParentOf(request);
  if (childNamed(parent, request.nodeTypeName, ...NODE_TYPES)) return parent;
  const group = parent.childsVector?.find(
    (node) => node.nodeGroup && childNamed(node, request.nodeTypeName, ...NODE_TYPES),
  );
  return group ?? parent;
}

const setId = (node: ServletNode) => String((node.object as Record<string, unknown> | null)?.SET_ID);

// ─── Item kinds: how each one is found, created and named ────────────────────

interface ItemKind {
  label: string;
  parent: (request: DemoRequest) => ServletNode;
  types: string[];
  create: (name: string, parent: ServletNode) => ServletNode;
}

const inApplication = (label: string, type: string, create: (name: string) => ServletNode): ItemKind => ({
  label,
  parent: applicationOf,
  types: [type],
  create,
});

/** Keyed by importType / deleteType. */
const KINDS: Record<string, ItemKind> = {
  WORKFLOW_TYPE: inApplication('Workflow Type', 'WORKFLOWTYPE', (name) =>
    workflowType(name, [
      workflowState('Draft', [stateNodeType('Document')]),
      workflowState('Done', [stateNodeType('Document')]),
    ]),
  ),
  WORKFLOW_STATE: {
    label: 'Workflow State',
    parent: workflowTypeOf,
    types: ['WORKFLOWSTATE'],
    create: (name) => workflowState(name, [stateNodeType('Document')]),
  },
  NODE_TYPE: {
    label: 'Node Type',
    parent: nodeTypeParentOf,
    types: NODE_TYPES,
    create: (name, parent) => (parent.workflowState ? stateNodeType(name) : nodeType(name)),
  },
  FOLDER: inApplication('Folder', 'VIEWERINSTANCESET', (name) => viewerSet(name, [])),
  EWORKSHEET: {
    label: 'eWorksheet',
    parent: (request) => {
      const application = applicationOf(request);
      return mustFind(
        childNamed(application, request.folderName, 'VIEWERINSTANCESET'),
        'Folder',
        request.folderName,
      );
    },
    types: ['VIEWERINSTANCE'],
    create: viewerInstance,
  },
  QUERY_TEMPLATE: inApplication('Query Template', 'QUERYTEMPLATE', queryTemplate),
  CUSTOM_SET: inApplication('Custom Set', 'CUSTOMSET', customSet),
  RELATION: inApplication('Relation', 'RELATION', relation),
  COMPRESSED_PATHS: inApplication('Compressed Path', 'COMPRESSEDPATH', compressedPath),
  MODEL_SEARCH_ATTRIBUTE: inApplication('Model Search Attribute', 'ATTRIBUTESEARCH', attributeSearch),
};

// ─── Upload + import ─────────────────────────────────────────────────────────

/** Uploaded files waiting for their import, like the server's upload folder. */
const uploads = new Map<string, { name: string; manifest: DemoManifest | null }>();

export async function uploadDemoFile(file: File): Promise<ServletResult> {
  try {
    const manifest = readArchive(new Uint8Array(await file.arrayBuffer()));
    const fileId = `demo-${nextId()}`;
    uploads.set(fileId, { name: file.name.replace(/\.zip$/i, ''), manifest });
    return success('File uploaded', { fileId, uploadedfilename: file.name, uploadedpath: '/demo' });
  } catch (error) {
    return failure(error instanceof Error ? error.message : 'The file could not be read.');
  }
}

/** Fits a node type to its new parent: workflow states and applications use different shapes. */
function adaptNodeType(node: ServletNode, parent: ServletNode): ServletNode {
  const name = node.nodeName ?? 'Node Type';
  return parent.workflowState ? stateNodeType(name) : nodeType(name);
}

function importApplication(name: string, manifest: DemoManifest | null, override: boolean): ServletResult {
  const existing = demoDatabase.findApplication(name);
  if (existing && !override)
    return exists(`Application "${name}" already exists. Do you want to override it?`, [name]);
  const imported = manifest ? cloneNode(manifest.node, name) : standardApplication(name, true);
  if (existing) {
    // Keep the application's id: roles refer to it
    imported.object = existing.object;
    demoDatabase.applications[demoDatabase.applications.indexOf(existing)] = imported;
  } else {
    demoDatabase.applications.push(imported);
  }
  demoDatabase.save();
  return success(`Application "${name}" imported successfully`);
}

const importItem: DemoHandler = (request) => {
  const upload = uploads.get(String(request.fileId));
  if (!upload) return failure('The uploaded file is no longer available. Please upload it again.');
  const importType = String(request.importType);
  const { manifest } = upload;
  if (manifest && manifest.importType !== importType) {
    return failure(
      `The file contains a ${manifest.importType} export and cannot be imported as ${importType}.`,
    );
  }
  const name = manifest?.name ?? upload.name;
  const override = request.override === true;
  if (importType === 'APPLICATION') return importApplication(name, manifest, override);

  const kind = KINDS[importType];
  if (!kind) return failure(`Unsupported importType "${importType}".`);
  const parent = kind.parent(request);
  const existing = childNamed(parent, name, ...kind.types);
  if (existing && !override)
    return exists(`${kind.label} "${name}" already exists. Do you want to override it?`, [name]);

  const imported = !manifest
    ? kind.create(name, parent)
    : importType === 'NODE_TYPE'
      ? adaptNodeType(manifest.node, parent)
      : cloneNode(manifest.node, name);
  if (existing) imported.object = existing.object;
  putChild(parent, imported, existing);
  demoDatabase.save();
  return success(`${kind.label} "${name}" imported successfully`);
};

// ─── Export ──────────────────────────────────────────────────────────────────

/** exportType → importType of the same kind, and the request field that names the item. */
const EXPORTS: Record<string, [importType: string, nameField: string]> = {
  Application: ['APPLICATION', 'applicationName'],
  'Workflow Type': ['WORKFLOW_TYPE', 'workflowTypeName'],
  'Workflow State': ['WORKFLOW_STATE', 'workflowStateName'],
  'Node Type': ['NODE_TYPE', 'nodeTypeName'],
  Folder: ['FOLDER', 'folderName'],
  EWorksheet: ['EWORKSHEET', 'path'],
  'Query Template': ['QUERY_TEMPLATE', 'queryTemplateName'],
  'Custom Set': ['CUSTOM_SET', 'customSetName'],
  Relation: ['RELATION', 'relationName'],
  CompressedPaths: ['COMPRESSED_PATHS', 'compressedPathName'],
  ModelSearchAttribute: ['MODEL_SEARCH_ATTRIBUTE', 'attributeSearchName'],
};

const exportedFiles = new Map<string, { filename: string; bytes: Uint8Array<ArrayBuffer> }>();

export const takeExportedFile = (exportUrl: string) => exportedFiles.get(exportUrl);

function findExported(importType: string, name: string, request: DemoRequest): ServletNode {
  if (importType === 'APPLICATION') return applicationOf(request);
  if (importType === 'NODE_TYPE')
    return mustFind(childNamed(nodeTypeOwner(request), name, ...NODE_TYPES), 'Node Type', name);
  if (importType === 'EWORKSHEET') {
    // "Folder/Worksheet": either name may itself contain a slash
    for (const folder of applicationOf(request).childsVector ?? []) {
      const prefix = `${folder.nodeName}/`;
      const found =
        folder.viewerInstanceSet && name.startsWith(prefix) && childNamed(folder, name.slice(prefix.length));
      if (found) return found;
    }
    throw new DemoRequestError(`eWorksheet "${name}" was not found.`);
  }
  const kind = KINDS[importType];
  const types = importType === 'FOLDER' ? [...kind.types, 'NODEGROUP'] : kind.types;
  return mustFind(childNamed(kind.parent(request), name, ...types), kind.label, name);
}

const exportItem: DemoHandler = (request) => {
  const [importType, nameField] = EXPORTS[String(request.exportType)] ?? [];
  if (!importType || !nameField) return failure(`Unsupported exportType "${String(request.exportType)}".`);
  const node = findExported(importType, String(request[nameField]), request);
  const name = node.nodeName ?? 'export';
  const exportUrl = `demo-export/${nextId()}`;
  exportedFiles.set(exportUrl, {
    filename: `${name.replace(/[\\/:*?"<>|]+/g, '_')}.zip`,
    bytes: createArchive({ format: 'tri2-demo-export', importType, name, node }),
  });
  return success('Export completed', { exportUrl });
};

// ─── Delete + move ───────────────────────────────────────────────────────────

const DELETE_NAME_FIELDS: Record<string, string> = Object.fromEntries(Object.values(EXPORTS));

const deleteItem: DemoHandler = (request) => {
  const deleteType = String(request.deleteType);
  if (deleteType === 'APPLICATION') {
    demoDatabase.removeApplication(applicationOf(request));
  } else {
    const kind = KINDS[deleteType];
    if (!kind) return failure(`Unsupported deleteType "${deleteType}".`);
    const name = request[DELETE_NAME_FIELDS[deleteType]];
    const parent = deleteType === 'NODE_TYPE' ? nodeTypeOwner(request) : kind.parent(request);
    removeChild(parent, mustFind(childNamed(parent, name, ...kind.types), kind.label, name));
  }
  demoDatabase.save();
  return success('Deleted successfully');
};

const moveItem: DemoHandler = ({
  viewerInstanceName,
  sourceViewerInstanceSetId,
  targetViewerInstanceSetId,
}) => {
  const folders = demoDatabase.applications
    .flatMap((entry) => entry.childsVector ?? [])
    .filter((node) => node.viewerInstanceSet);
  const folder = (id: unknown) =>
    mustFind(
      folders.find((node) => setId(node) === id),
      'Folder',
      id,
    );
  const source = folder(sourceViewerInstanceSetId);
  const target = folder(targetViewerInstanceSetId);
  const worksheet = mustFind(childNamed(source, viewerInstanceName), 'eWorksheet', viewerInstanceName);
  if (childNamed(target, viewerInstanceName)) {
    return failure(`"${String(viewerInstanceName)}" already exists in folder "${target.nodeName}".`);
  }
  removeChild(source, worksheet);
  putChild(target, worksheet);
  demoDatabase.save();
  return success(`"${String(viewerInstanceName)}" moved to "${target.nodeName}"`);
};

// ─── Copy + paste ────────────────────────────────────────────────────────────

/** `data` of a copy is opaque to the client, which sends it back as copiedData. */
const copyItem: DemoHandler = (request) => {
  const nodes = (() => {
    switch (request.copyType) {
      case 'COPY_WORKFLOW_STATE':
        return [workflowStateOf(request)];
      case 'COPY_ALL_NODE_TYPES':
        return (nodeTypeParentOf(request).childsVector ?? []).filter((node) =>
          NODE_TYPES.includes(node.type ?? ''),
        );
      default:
        return [
          mustFind(
            childNamed(nodeTypeOwner(request), request.nodeTypeName, ...NODE_TYPES),
            'Node Type',
            request.nodeTypeName,
          ),
        ];
    }
  })();
  if (!nodes.length) return failure('There is nothing to copy here.');
  return success(nodes.length === 1 ? `"${nodes[0].nodeName}" copied` : `${nodes.length} node types copied`, {
    data: nodes,
  });
};

const pasteItem: DemoHandler = (request) => {
  const copied = (Array.isArray(request.copiedData) ? request.copiedData : []) as ServletNode[];
  if (!copied.length) return failure('Nothing to paste.');

  if (request.pasteType === 'PASTE_NODE_PROPERTIES') {
    // Demo node types carry no properties; the target only has to exist
    mustFind(
      childNamed(nodeTypeOwner(request), request.nodeTypeName, ...NODE_TYPES),
      'Node Type',
      request.nodeTypeName,
    );
    return success(
      `Node properties of "${copied[0].nodeName}" pasted into "${String(request.nodeTypeName)}"`,
    );
  }

  const isState = request.pasteType === 'PASTE_WORKFLOW_STATE';
  const parent = isState ? workflowTypeOf(request) : nodeTypeParentOf(request);
  const duplicates = copied.filter((node) => childNamed(parent, node.nodeName));
  if (duplicates.length && request.override !== true) {
    const names = duplicates.map((node) => `"${node.nodeName}"`).join(', ');
    return exists(`${names} already exists in "${parent.nodeName}". Do you want to replace it?`, copied);
  }
  for (const node of copied) {
    const replaced = childNamed(parent, node.nodeName);
    const pasted = isState ? cloneNode(node) : adaptNodeType(node, parent);
    if (replaced) pasted.object = replaced.object;
    putChild(parent, pasted, replaced);
  }
  demoDatabase.save();
  return success(`Pasted into "${parent.nodeName}" successfully`);
};

const makeCopy: DemoHandler = (request) => {
  const name = String(request.makeaCopyName);
  if (request.makeType === 'Make a copy') {
    const source = applicationOf(request);
    if (demoDatabase.findApplication(name)) return exists(`Application "${name}" already exists.`, [name]);
    demoDatabase.applications.push(cloneNode(source, name));
    demoDatabase.save();
    return success(`Application "${name}" created successfully`);
  }

  const source = workflowTypeOf(request);
  const target = mustFind(
    demoDatabase.findApplication(request.copyToApplication),
    'Application',
    request.copyToApplication,
  );
  if (!target.applicationWorkflowEnabled)
    return failure(`Application "${target.nodeName}" does not use workflows.`);
  const existing = childNamed(target, name, 'WORKFLOWTYPE');
  if (existing && request.override !== true) {
    return exists(
      `Workflow Type "${name}" already exists in "${target.nodeName}". Do you want to replace it?`,
      [name],
    );
  }
  const copy = cloneNode(source, name);
  if (existing) copy.object = existing.object;
  putChild(target, copy, existing);
  demoDatabase.save();
  return success(`Workflow Type "${name}" ${existing ? 'replaced' : 'created'} in "${target.nodeName}"`);
};

export const importExportHandlers: Record<string, DemoHandler> = {
  import: importItem,
  export: exportItem,
  delete: deleteItem,
  moveTo: moveItem,
  copy: copyItem,
  paste: pasteItem,
  makeacopy: makeCopy,
};
