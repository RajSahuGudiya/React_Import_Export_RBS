# API

One servlet, `servleturl` from `ContextPath.properties`, selected by `?ws=`. The request is JSON in a parameter named
`jsonRequest`. Contracts were taken from the Vue source. The servlet's own source was not available, so answers are
described only as far as the frontend uses them.

## Transport (`src/api/endpoints.ts`)

| Kind | Request |
| --- | --- |
| form | POST, `application/x-www-form-urlencoded`, `jsonRequest` as a field |
| configurable | As form when `httpRequestType=POST`; otherwise GET with `jsonRequest` in the URL |
| multipart | POST, `file` in the body, `jsonRequest` in the URL |

## Operations

| `ws` | Kind | `jsonRequest` | Answer used |
| --- | --- | --- | --- |
| `validateCustomPages` | form | `userName`, `applicationName`, `sessionId`, `customLink` | `AUTHENTICATION`, `AUTHORIZATION` = `SUCCESS` |
| `getAllApplicationsName` | form | `{}` | List of applications |
| `explodeApplication` | form | `applicationName` | List of child nodes |
| `getItemDetails` | form | `nodeName`, `nodeType` | Action labels in `actionCommands`, `statusMessages` or `items` |
| `upload` | multipart | `userName`, `importType` | `status`, `fileId` |
| `import` | configurable | see below | `status`, `message`, `overrideData` |
| `export` | configurable | see below | `status`, `exportUrl` |
| `delete` | configurable | `deleteType`, `applicationName`, names of the item; `userName` for applications | `status`, `message` |
| `moveTo` | configurable | `viewerInstanceName`, `userName`, `sourceViewerInstanceSetId`, `targetViewerInstanceSetId` | `status`, `message` |
| `copy` | configurable | `copyType`, `applicationName`, names of the item | `status`, `data` |
| `paste` | configurable | `pasteType`, `applicationName`, target names, `copiedData`, `override` | `status`, `overrideData` |
| `makeacopy` | configurable | see below | `status`, `message` |
| `getRoles` | form | `username` | Rows whose first value is the role name |
| `getApplicationsForRBS` | form | `username` | List, or `applications` / `data` |
| `getRoleApplicationsForGivenRole` | form | `role` | List, or `t_gps_role_applications` / `data` |
| `explodeRBSApplication` | form | `applicationName` | List of nodes, or `error` |
| `saveRolesAndSendACLMail` | form | `userName`, `roleObjectsVector` | Message per role name, or `error` |
| `deleteRoles` | form | `roleNames` (list) | `status`, `message` |

`status` is `SUCCESS`, `ALREADY_EXISTS` (import, paste, makeacopy) or a failure with `message`.

### import

`fileId`, `importType` and, except for applications, `applicationName`.

| `importType` | Extra fields |
| --- | --- |
| `APPLICATION`, `WORKFLOW_TYPE`, `FOLDER`, `QUERY_TEMPLATE`, `CUSTOM_SET`, `RELATION`, `COMPRESSED_PATHS`, `MODEL_SEARCH_ATTRIBUTE` | – |
| `WORKFLOW_STATE` | `workflowTypeName` |
| `NODE_TYPE` | `workflowTypeName`, `workflowStateName` when the node has them |
| `EWORKSHEET` | `folderName` when known |

After `ALREADY_EXISTS` and the user's yes, the call is repeated with `override: true` and the returned `overrideData`.

### export

`exportType`, `applicationName` and the name of the item: `workflowTypeName`, `workflowStateName`, `nodeTypeName`,
`folderName`, `path` (`Folder/Worksheet`), `queryTemplateName`, `customSetName`, `relationName`, `compressedPathName`
or `attributeSearchName`. The app then checks `exportUrl` with HEAD, or a one-byte GET, every 2 seconds for up to
2 minutes, and starts the download.

### paste

`pasteType` is `PASTE_NODE_TYPES`, `PASTE_ALL_NODE_TYPES`, `PASTE_NODE_TYPES_TO_ALL_STATES`, `PASTE_WORKFLOW_STATE` or
`PASTE_NODE_PROPERTIES`. A confirmed replacement sends the returned `overrideData` as `copiedData`, with
`override: true`.

### makeacopy

- Application: `makeType: "Make a copy"`, `applicationName`, `makeaCopyName`, `userName`.
- Workflow type: `makeType: "Make a Copy Workflow Type"`, `copyToApplication`, `applicationName`, `workflowTypeName`,
  `makeaCopyName`.
- Replacing adds `override: true`. A `FAILURE` whose message contains "already exist" counts as `ALREADY_EXISTS`.

### saveRolesAndSendACLMail

`roleObjectsVector: [{ USER_NAME, ROLE_NAME, t_gps_role_applications }]`. Types: `src/types/servlet.ts`.

## Open questions for the servlet's owner

1. Is the session checked on every call, or only by `validateCustomPages`?
2. Does saving a role replace its permissions or merge them? Demo mode replaces them.
3. What does `getRoleApplicationsForGivenRole` answer for a role that was never saved?
