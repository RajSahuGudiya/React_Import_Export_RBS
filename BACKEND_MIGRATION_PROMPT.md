# Prompt: Tri2 Import/Export and Role Based Security backend (Spring Boot microservices)

Copy everything below the line into a new Claude Code session opened in an empty backend folder. Give that session
read access to the three folders in section 2.

---

You are a senior Java backend engineer. Replace the legacy servlet `StateGpsServlet` with Spring Boot microservices that
use Spring Data JPA and Hibernate. An existing React application is the client. It must keep working with **no source
change**, only configuration.

Work phase by phase (section 13). Stop at the end of each phase, show the evidence listed there, and wait for my OK.

## 1. Rules that override everything else

1. **The wire contract in sections 5 to 8 is fixed.** Keep every spelling, including mistakes such as
   `opearationsSection`. The React code matches on these exact strings.
2. **Do not invent legacy behaviour or columns.** Where this prompt says "confirm", find the answer by
   observing the running servlet (section 3a), or in the database dictionary. If you cannot, ask me and list it in
   `OPEN_QUESTIONS.md`. Mark every rule in your documents as **observed**, **from the client**, or **assumed**.
3. **Never alter the existing `T_GPS_*` tables.** Other Tri2 products (viewer, FDT, workflow) use them. Use
   `spring.jpa.hibernate.ddl-auto=validate`. Flyway manages only our own new tables, in a separate schema.
4. **Never trust identity sent in JSON.** `userName` and `username` come from the browser. The user is the one in the
   server-side session.
5. No secrets in Git. Read them from environment variables or a secret store.
6. Develop against a local or test database. Never connect to production.

## 2. Inputs

| Input | Use |
| --- | --- |
| `D:\React Import Export Project\React_Import_Export_RBS` | The client. `src/services`, `src/api`, `src/types/servlet.ts` and `src/utils/roleSecurityTree.ts` are the contract. `src/mocks/handlers` is a working model of the backend, but only an approximation of the real rules. `tests/integration` shows expected calls |
| `D:\RoleBased Application` | Older Oracle ADF version of the same screens. Read-only |
| `D:\RoleBased Application\ViewController\public_html\WEB-INF\lib` | Legacy client jars. `tabdataclasses.jar` has the `T_GPS_*` data classes, `api4ImportExport.jar` has `gps.broker.AdminProxy`, the API of the old server. Inspect them with `javap`; do not add them as dependencies |
| `StateGpsServlet` | **The source is not available.** A running test instance is the specification (section 3a). **TEST URL: ______** |
| A valid test session | **HOW TO GET ONE: ______** (I sign in to the main application; never ask me for my password) |
| Database | **TYPE / JDBC URL / SCHEMA: ______** (Oracle is assumed; confirm) |

## 3. What the system does

Users of the Tri2 platform administer *applications*: trees of workflow types, workflow states, node types, folders,
eWorksheets, query templates, custom sets, relations, compressed paths and model search attributes.

| Screen | Route | Purpose |
| --- | --- | --- |
| Import/Export | `/import-export` | Browse the tree; import, export, copy, paste, make a copy, move, delete |
| Export | `/export` | Same tree, export only |
| Role Based Security | `/role-based-security` | Create and delete roles; grant a role access to parts of applications |

The main Tri2 application opens these screens with a link that has `username` or `user`, `SESSION_ID` or `sessionId`,
`applicationname`, and `customlink` or `customSetName`. They are plain parameters, or packed in one base64 parameter
`ED`. The client decodes them before it calls the backend.

## 3a. Working without the servlet source

Treat the servlet as a black box and record what it does. Build a small `legacy-recorder` tool (a test module, never
deployed) before any service:

1. **Record answers.** For every `ws`, send the requests the React client builds and store request, HTTP status, headers
   and JSON as files. Cover success, missing item, existing item, override, missing field, wrong user and no session.
2. **Record database changes.** For each changing operation, compare the affected `T_GPS_*` tables before and after.
   This shows the child tables, id generation, replace versus merge, and what a delete leaves behind. Find candidate
   tables from the dictionary: foreign keys, and columns such as `APPLICATION_ID` or `STATE_ID`.
3. **Record archives.** Export one item of each of the 11 types and document the file format.
4. **Read the hints.** The ADF action handlers show how old screens called `AdminProxy` and read its answers. The
   `AdminProxy` class in `api4ImportExport.jar` shows operations and messages. Both are the *client* side: they do not
   prove what the server does.

Safety: changing operations run only on a **test** system, with my OK for that system, only on applications and roles
the tool created itself (names start with `ZZ_MIG_`), and with a backup or restore point. ACL mail must go to a mail
trap first. Remove session ids and personal data before a recording is stored in Git.

The recordings become the contract tests. A rule that was never observed is not known: list it with its risk. If there is
no test database access, step 2 is impossible; then stop and tell me, because `import`, `paste`, `makeacopy`,
`delete` and role saving cannot be rebuilt safely. Keep those on the legacy servlet and build only the read operations.

## 4. Architecture

```
React app ── /tabimpl/** ──> api-gateway ──┬─> access-service    session check, identity
                                           ├─> catalog-service   application trees and every change to them
                                           ├─> import-service    upload, validate, import
                                           ├─> export-service    build and serve .zip files
                                           ├─> role-service      roles, grants, ACL mail
                                           └─> legacy servlet    any ws value not migrated yet

import-service ──(validated document)──> catalog-service ──(snapshot)──> export-service
catalog-service <──(what may this user do?)── role-service
catalog-service ──(application deleted / copied event)──> role-service
```

| Service | Owns | `ws` operations |
| --- | --- | --- |
| `api-gateway` | Routing, CORS, size limits, correlation id. No business logic, no database | – |
| `access-service` | Sessions | `validateCustomPages` |
| `catalog-service` | Application definition tables (`T_GPS_APPLICATION`, workflow, node type, viewer, custom set, relation, ...) | `getAllApplicationsName`, `explodeApplication`, `getItemDetails`, `explodeRBSApplication`, `delete`, `moveTo`, `copy`, `paste`, `makeacopy` |
| `import-service` | Uploaded files, import jobs | `upload`, `import` |
| `export-service` | Export jobs, generated files | `export`, and the file download |
| `role-service` | `T_GPS_ROLES`, `T_GPS_ROLE_*`; reads user-role tables | `getRoles`, `getApplicationsForRBS`, `getRoleApplicationsForGivenRole`, `saveRolesAndSendACLMail`, `deleteRoles` |

Decisions, with reasons. Challenge one only if a recording or the schema contradicts it:

- **Only `catalog-service` writes definition tables.** An import changes many tables and must succeed or fail as a whole.
  `import-service` parses and validates, then sends one document that `catalog-service` applies in **one local
  transaction**. This avoids distributed transactions and sagas.
- **One database, one owner per table.** The legacy schema is shared, so start with one database and a separate database
  user per service, with write grants only on its own tables. Splitting the database is out of scope.
- **`getApplicationsForRBS`** is answered by `role-service`, which asks `catalog-service` for the list.
- **Events:** RabbitMQ with a transactional outbox and idempotent consumers, for "application deleted / copied" and ACL
  mail. If the schema has foreign keys from `T_GPS_ROLE_*` to application tables, a delete cannot wait for an event.
  In that case tell me and propose the order of deletion.
- **No Eureka and no config server.** Docker Compose and Kubernetes already provide service names and configuration.
- **Service-to-service calls** use Spring `RestClient` HTTP interfaces with timeouts and a Resilience4j circuit breaker.
  Retry only reads. Pass the user in a short-lived signed internal JWT. `/internal/**` is never routed by the gateway.

### Two API layers in each service

1. `LegacyServletController`: thin, serves `/tabimpl/StateGpsServlet` for the `ws` values the service owns, for example
   `@RequestMapping(path = "/tabimpl/StateGpsServlet", params = "ws=import")`. It only translates JSON to commands.
2. `/api/v1/**`: a clean REST API (section 9) over the **same** application services.

The gateway routes on the `ws` query parameter. A `ws` value that is not migrated goes to the legacy servlet, so we can
switch over, and back, one operation at a time by configuration.

### Package layout of a service

```
com.triniti.tri2.<service>
  api/legacy      servlet-compatible controllers and DTOs
  api/rest        /api/v1 controllers and DTOs
  application     use cases, transactions, commands
  domain          rules, enums, ports (interfaces)
  infrastructure  persistence (entities, repositories), clients, messaging, files
  config
```

Entities never leave `infrastructure`. Keep it plain: no interface that has one implementation and no test need.

## 5. Transport contract

URL: `/tabimpl/StateGpsServlet?ws=<operation>`

| Kind | Request | Operations |
| --- | --- | --- |
| form | `POST`, `application/x-www-form-urlencoded`, field `jsonRequest` with a JSON string | All others |
| configurable | As form, **or** `GET` with `jsonRequest` in the URL; the client's `httpRequestType` decides | `import`, `export`, `delete`, `moveTo`, `copy`, `paste`, `makeacopy` |
| multipart | `POST`, part `file`, and `jsonRequest` in the **URL** | `upload` |

- Support both GET and POST for the configurable group. We will run the client with `httpRequestType=POST`.
  GET changes data here, so answer with `Cache-Control: no-store`, and never let the gateway retry these calls.
- Answers are JSON with HTTP **200**, also for business failures. The client shows `message` only from a 200 answer; for
  other codes the user sees a generic HTTP error. Use 401 for no session, 403 for not allowed, 400 for malformed JSON,
  413 for a file that is too large and 500 for unexpected errors.
- Result object: `{ "status", "message", "error"?, "data"?, "overrideData"?, "fileId"?, "exportUrl"? }`.
  `status` is `SUCCESS`, `ALREADY_EXISTS` or `FAILURE`, in upper case.
- List operations return a **bare JSON array**. On failure return `{ "error": "text" }`, never an empty array: the client
  would show an empty role and could then save it over the real one.
- The client waits up to 20 minutes. Gateway and proxy timeouts must not be shorter for `import`, `export` and
  `makeacopy`. Measure these; report anything over 30 seconds.
- Send ids as whole numbers (`4850`, not `4850.0`). Never send 0 as an id; the client reads it as missing.

## 6. Operations

### Access and tree

| `ws` | Request | Answer |
| --- | --- | --- |
| `validateCustomPages` | `userName`, `applicationName`, `sessionId`, `customLink` | `{ "AUTHENTICATION": "SUCCESS", "AUTHORIZATION": "SUCCESS" }`; any other value denies access |
| `getAllApplicationsName` | `{}` | Array of application nodes without children. `applicationWorkflowEnabled` is required |
| `explodeApplication` | `applicationName` | Array of the application's children, with the full depth in `childsVector` |
| `getItemDetails` | `nodeName`, `nodeType` | `{ "actionCommands": ["Import Folder", "", "Delete"] }`; `""` is a separator |

`getItemDetails` receives no parent names, so it cannot identify a nested item for certain. Decide by node type,
application mode and the user's rights. **Every changing operation must check rights again.**

### Import

1. `upload`: `userName`, `importType` (the *upload type* of section 7). Answer: `status`, `fileId`, `uploadedfilename`.
2. `import`: `fileId`, `importType`, and `applicationName` except for applications. Extra fields:

| `importType` | Extra |
| --- | --- |
| `WORKFLOW_STATE` | `workflowTypeName` |
| `NODE_TYPE` | `workflowTypeName` and `workflowStateName`, only when the target is a workflow state |
| `EWORKSHEET` | `folderName`, when known |

3. If the item exists: `ALREADY_EXISTS`, a question as `message`, and `overrideData`. After the user agrees, the client
   repeats the call with `override: true` and the same `overrideData`. The uploaded file must still be there.

### Export

`exportType` and `applicationName`, plus the name field of section 7. A node type also has `workflowTypeName` and
`workflowStateName` when it is inside a workflow. An eWorksheet is named by `path` = `Folder/Worksheet`; either name can
contain `/`, so match against real folders instead of splitting.

Answer: `status` and `exportUrl`. Then the client:

- resolves `exportUrl` against the page, so return a path that starts with `/`;
- sends `HEAD`, then `GET` with `Range: bytes=0-0`, every 2 seconds for at most 2 minutes;
- opens the link in the same tab.

So: write the file completely **before** answering SUCCESS. Return `/tabimpl/exports/{randomId}/{fileName}.zip`; it must
stay under `/tabimpl`, the only path the client's development proxy forwards. Support `HEAD` with `Content-Length`,
`Range` (206), `Content-Type: application/zip` and `Content-Disposition: attachment`. Only the user who exported may
download. Unknown or expired files answer 404.

### Delete, move, copy, paste, make a copy

| `ws` | Request |
| --- | --- |
| `delete` | `deleteType`, `applicationName`, the name field of section 7. For `WORKFLOW_STATE` also `workflowTypeName`; for `NODE_TYPE` the workflow names when present; for `APPLICATION` also `userName` |
| `moveTo` | `viewerInstanceName`, `userName`, `sourceViewerInstanceSetId`, `targetViewerInstanceSetId` (ids as strings) |
| `copy` | `copyType`, `applicationName`, then `nodeTypeName` or `workflowStateName`, workflow names, `nodeGroupName` when present. Answer has `data` |
| `paste` | `pasteType`, `applicationName`, target names, `copiedData`, `override` (boolean). `PASTE_NODE_PROPERTIES` also has `nodeTypeName` |
| `makeacopy`, application | `makeType: "Make a copy"`, `applicationName`, `makeaCopyName`, `userName` |
| `makeacopy`, workflow type | `makeType: "Make a Copy Workflow Type"`, `copyToApplication`, `applicationName`, `workflowTypeName`, `makeaCopyName`, `override: true` after confirmation |

- `copyType`: `COPY_NODE_TYPE`, `COPY_ALL_NODE_TYPES`, `COPY_WORKFLOW_STATE`, `COPY_NODE_PROPERTIES`.
- `pasteType`: `PASTE_NODE_TYPES`, `PASTE_ALL_NODE_TYPES`, `PASTE_NODE_TYPES_TO_ALL_STATES`, `PASTE_WORKFLOW_STATE`,
  `PASTE_NODE_PROPERTIES`.
- `PASTE_NODE_TYPES_TO_ALL_STATES` arrives **once per state**; the client loops. Do not loop again in the server.
- `data` of a copy is opaque to the client and comes back as `copiedData`. Return a small reference,
  `{ "copyId": "<uuid>" }`, to a snapshot stored for that user. Do not accept definitions from the browser. It must
  never be empty.
- When a paste answers `ALREADY_EXISTS`, `overrideData` must not be null. The client sends it back **as `copiedData`**
  with `override: true`, so return the same kind of reference.
- `makeacopy` for an existing application name: answer `ALREADY_EXISTS`. The client never offers to replace an application.
- Moving an eWorksheet to a folder that already has one with that name: `FAILURE` with a message.

**Replacing keeps the id of the existing item.** Roles refer to ids; a new id silently removes permissions.

### Roles

| `ws` | Request | Answer |
| --- | --- | --- |
| `getRoles` | `username` | `[["Administrator"], ["Auditor"]]`: an array of rows, role name first |
| `getApplicationsForRBS` | `username` | Array of application nodes the user may grant |
| `getRoleApplicationsForGivenRole` | `role` | Array of role applications (below); `[]` for a role that has none |
| `explodeRBSApplication` | `applicationName` | Array of everything that can be granted, or `{ "error" }` |
| `saveRolesAndSendACLMail` | `userName`, `roleObjectsVector: [{ USER_NAME, ROLE_NAME, t_gps_role_applications }]` | `{ "<role name>": "Role definitions successfully saved" }`, or `{ "error" }` |
| `deleteRoles` | `roleNames` (array) | `status`, `message` |

```
t_gps_role_applications: [{
  APPLICATION_ID, APPLICATION_NAME,
  t_gps_role_categories:     [{ CATEGORY_ID, CATEGORY_NAME }],
  t_gps_role_nodetypes:      [{ NODETYPE_ID, NODETYPE }],
  t_gps_role_workflow_types: [{ WORKFLOW_TYPE_ID, WORKFLOW_TYPE_NAME,
    t_gps_role_states: [{ FROM_STATE_ID, STATE_NAME,
      t_gps_role_nodetype_states: [{ NODETYPE_ID, NODETYPE }],
      t_gps_role_operations:      [{ OPERATION_ID, OPERATION_NAME }] }] }],
  t_gps_role_app_operations: [{ OPERATION_ID, OPERATION_NAME }],
  t_gps_role_custom_sets:    [{ CUSTOM_SET_ID, CUSTOM_SET_NAME }],
  t_gps_role_viewer_sets:    [{ VIEWERSET_ID, VIEWERSET_NAME,
    t_gps_role_viewer_instances: [{ VIEWER_INSTANCE_ID, VIEWER_INSTANCE_NAME }] }],
  t_gps_menuconfig:          [{ MENU_ID, modeId, MENU_NAME }]
}]
```

- There is no "create role" call. Saving an unknown role name creates it. The client collects a description but does
  not send it.
- The client reads a success message as a failure if it contains `fail`, `error`, `unable`, `not saved`, `unsuccess` or
  `exception`. Do not put the role name in the text.
- A save contains every application that is **checked**. Treat it as "replace", with one protection: the user only sees
  applications from `getApplicationsForRBS`. Keep the role's grants on applications this user cannot see.
  Confirm replace versus merge with a recorded save (section 3a).
- Validate that every id exists and belongs to the given application, and use ids, not the names sent along.
- Two people can edit one role. Without a version in the contract the last save wins; write an audit entry with the
  grants before and after. `/api/v1` uses an `ETag`.
- Send ACL mail after the commit, through the outbox. A mail failure never undoes or fails a save.

## 7. Type names

One concept has up to five spellings. Model it as **one enum** with these values, not as strings through the code.

| Tree `type` | `importType` / `deleteType` | Upload type | `exportType` | Name field |
| --- | --- | --- | --- | --- |
| `APPLICATION` | `APPLICATION` | `applications` | `Application` | `applicationName` |
| `WORKFLOWTYPE` | `WORKFLOW_TYPE` | `workflowtypes` | `Workflow Type` | `workflowTypeName` |
| `WORKFLOWSTATE` | `WORKFLOW_STATE` | `workflowstates` | `Workflow State` | `workflowStateName` |
| `NODETYPESTATE`, `NODETYPEAPPLICATION`, `NODETYPE` | `NODE_TYPE` | `nodetypes` | `Node Type` | `nodeTypeName` |
| `VIEWERINSTANCESET`, `NODEGROUP`, `FOLDER` | `FOLDER` (import only) | `viewerinstanceset` | `Folder` | `folderName` |
| `VIEWERINSTANCE`, `EWORKSHEET` | `EWORKSHEET` (import only) | `viewerinstances` | `EWorksheet` | `path` |
| `QUERYTEMPLATE` | `QUERY_TEMPLATE` | `querytemplates` | `Query Template` | `queryTemplateName` |
| `CUSTOMSET` | `CUSTOM_SET` (import only) | `customsets` | `Custom Set` | `customSetName` |
| `RELATION` | `RELATION` | `relations` | `Relation` | `relationName` |
| `COMPRESSEDPATH` | `COMPRESSED_PATHS` | `compressedpaths` | `CompressedPaths` | `compressedPathName` |
| `ATTRIBUTESEARCH` | `MODEL_SEARCH_ATTRIBUTE` | `modelsearchattributes` | `ModelSearchAttribute` | `attributeSearchName` |

`NODEGROUP` and `VIEWERINSTANCESET` both export as `Folder` with only a name. Confirm how the servlet tells them apart.

Action labels the client understands:

- Import: `Import Application`, `Import WorkflowType`, `Import WorkflowState`, `Import NodeTypes`, `Import Folder`,
  `Import ViewerInstance`, `Import QueryTemplate`, `Import Custom Module`, `Import Relation`, `Import CompressedPaths`,
  `Import ModelSearchAttribute`
- Export: `Export Application`, `Export WorkflowType`, `Export WorkflowState`, `Export NodeTypes`, `Export Folder`,
  `Export ViewerInstanceSet`, `Export ViewerInstance`, `Export QueryTemplate`, `Export Custom Module`,
  `Export Relation`, `Export CompressedPath`, `Export AttributeSearch`
- Copy: `Copy NodeType`, `Copy all NodeTypes`, `Copy Workflow State`, `Copy Node Properties`, `Make a copy`,
  `Make a Copy Workflow Type`
- Paste: `Paste NodeTypes`, `Paste all NodeTypes`, `Paste Workflow State`, `Paste Node Properties`,
  `Paste NodeType To AllWorkflow States`
- Other: `Move To`, `Delete`, `Delete Application`

`src/mocks/handlers/applicationHandlers.ts` shows which labels fit which type.

## 8. Tree node JSON

```json
{
  "nodeName": "Orders", "type": "WORKFLOWTYPE", "workflowType": true,
  "object": { "WORKFLOW_TYPE_ID": 10, "WORKFLOW_TYPE_NAME": "Orders" },
  "childsVector": []
}
```

The Role Based Security screen reads the **boolean flag**, the Import/Export screen reads `type`. Send both.

| `type` | Flag | `object` |
| --- | --- | --- |
| `APPLICATION` | `application` | `APPLICATION_ID`, `APPLICATION_NAME`; plus `applicationWorkflowEnabled` on the node |
| `WORKFLOWTYPE` | `workflowType` | `WORKFLOW_TYPE_ID`, `WORKFLOW_TYPE_NAME` |
| `WORKFLOWSTATE` | `workflowState` | `STATE_ID`, `STATE_NAME` |
| `NODETYPESTATE` | `nodeTypeState` | **Positional array**: id at index 0, name at index 4, at least 5 entries |
| `NODETYPEAPPLICATION` | `nodeTypeApplication` | `NODETYPE_ID`, `NODETYPE`, `NODE_TYPE_NAME` |
| `CUSTOMNODETYPEAPPLICATION` | `customNodeTypeApplication` | As above |
| `NODEGROUP` | `nodeGroup` | `NODE_GROUP_NAME` |
| `VIEWERINSTANCESET` | `viewerInstanceSet` | `SET_ID`, `SET_NAME` |
| `VIEWERINSTANCE` | `viewerInstance` | `VIEWER_INSTANCES_ID`, `FORM_NAME` |
| `CUSTOMSET` | `customSet` | `CUSTOM_SET_ID`, `CUSTOM_SET_NAME` |
| `QUERYTEMPLATE` | – | `INSTANCE_NAME` |
| `RELATION`, `COMPRESSEDPATH`, `ATTRIBUTESEARCH` | – | `{}` |

Only in `explodeRBSApplication`:

| Node | Flag | `object` |
| --- | --- | --- |
| Model categories (container) | `modelCategories` | null |
| `CATEGORY` | `category` | `categoryId`, `categoryName` |
| `OPERATIONS` (container; in the application and in each state) | `opearationsSection` | null |
| `OPERATION` | `operation` | `OPERATION_ID`, `OPERATION_NAME` |
| `MENUCONFIG` (container) | `menuConfig` | null |
| Build / view mode, viewer mode (containers) | `buildViewMode`, `viewerMode` | null |
| `MENU` (can be nested) | `menu` | `MENU_ID`, `MENU_NAME`, `modeId` |

The client opens every application a role has when the role is selected, three at a time. Load a tree with a fixed number
of queries by application id and assemble it in memory. Prove with a test that the query count does not grow with the tree.

## 9. REST API `/api/v1`

For future clients; document it with springdoc-openapi. Errors use RFC 9457 `ProblemDetail`.

| Method and path | Purpose |
| --- | --- |
| `GET /applications`, `GET /applications/{id}/tree`, `GET /applications/{id}/grantable-tree` | Lists and trees |
| `DELETE /applications/{id}`, `DELETE /applications/{id}/items/{type}/{itemId}` | Delete |
| `POST /applications/{id}/copies`, `POST /workflow-types/{id}/copies` | Make a copy |
| `POST /clipboard`, `POST /clipboard/{copyId}/paste` | Copy, paste |
| `POST /worksheets/{id}/move` | Move to a folder |
| `POST /uploads`, `POST /imports`, `GET /imports/{jobId}` | Import; answers 202 with a job; 409 when the item exists |
| `POST /exports`, `GET /exports/{jobId}`, `GET /exports/{jobId}/file` | Export job and file |
| `GET /roles`, `GET`, `PUT` and `DELETE /roles/{roleId}` | Roles; `PUT` needs `If-Match` |

## 10. Security

**The gap to close:** the client sends the session id **only** in `validateCustomPages`. `getAllApplicationsName` sends
`{}`, and `copy` and `export` send no user at all. The server must therefore remember who is calling:

1. `validateCustomPages` checks `sessionId` and `userName` with a `SessionValidator` port. The first adapter calls the
   legacy servlet; replace it when we know where the main application stores sessions (confirm; `T_GPS_APP_TOKEN_INFO`
   is a candidate).
2. On success, store the session in Redis and set a cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, path `/tabimpl`.
3. The gateway asks for the session on every other call, answers 401 without one, and adds the internal JWT.
4. When the JSON has a user name that differs from the session's, answer 403 and write an audit entry.

Consequences:

- Client and gateway must share **one origin**: the client does not send cookies to another origin. Set
  `servleturl=/tabimpl/StateGpsServlet` in `ContextPath.properties`, not an absolute address.
- State changes also check the `Origin` or `Sec-Fetch-Site` header, because the client sends no CSRF token and some
  changes can be GET.
- The client's developer mode opens screens with only `?user=` and skips `validateCustomPages`. Support it with a fixed
  test user in the Spring profile `local` only. Fail startup if `local` is combined with any other environment.

Authorization: check in the application service with method security, on every operation, against the user's role grants.
Confirm which operations (`Import`, `Export`, `Administer`, ...) and which users may manage roles. Until confirmed,
deny. Prevent a user from granting rights they do not have themselves, unless recordings show the servlet allows it and I agree.

Uploaded archives are untrusted: only `.zip`, checked by content; limits for file size, number of entries and unpacked
size; reject entries with `..` or absolute paths; disable external entities in XML; random server-side names; delete after
a configurable time. **Never use Java deserialization** (`ObjectInputStream`, `XMLDecoder`) on an uploaded file. If legacy
archives need it, stop and tell me.

Never log session ids, cookies, the `ED` parameter, `jsonRequest` in URLs or file contents. Gateway access logs must drop
the query string except `ws`.

## 11. Persistence

These are fields of the legacy **data classes**. They are a strong hint, not the schema. In phase 0 read the real columns,
keys, sequences and triggers from the database dictionary, and correct this list.

| Table | Fields of interest |
| --- | --- |
| `T_GPS_APPLICATION` | `APPLICATION_ID`, `APPLICATION_NAME`, `DESCRIPTION`, `IMAGE_FILE`, `DEFAULT_GETCONTROLLERS`, `DEFAULT_PUTCONTROLLERS` |
| `T_GPS_WORKFLOW_TYPES` | `WORKFLOW_TYPE_ID`, `APPLICATION_ID`, `WORKFLOW_TYPE_NAME`, `DESCRIPTION`, `FROZEN_FLAG`, `CYCLE_TIME*`, `SUBWORKFLOW_ID`, `VISIBLE_FLAG` |
| `T_GPS_WORKFLOW_STATES` | `STATE_ID`, `WORKFLOW_TYPE_ID`, `STATE_NAME`, controllers, `AND_STATE`, `OR_STATE`, `X`, `Y`, effective dates |
| `T_GPS_STATE_OPERATIONS` | `OPERATION_ID`, `WORKFLOW_TYPE_ID`, `FROM_STATE_ID`, `OPERATION_NAME`, `PUT_CONTROLLER_NAME`; children `T_GPS_OPERATION_TO_STATES`, notifications, algorithm |
| `T_GPS_WF_DISABLED_OPERATIONS` | Operations of applications without workflow |
| `T_GPS_NODETYPES`, `T_GPS_NODETYPE_STATES` | `NODETYPE_ID`, `NODETYPE`, ...; `NODETYPE_STATE_ID`, `NODETYPE_ID`, `STATE_ID`, `APPLICATION_ID`, `NODETYPE_ORDER` |
| `T_GPS_NODEGROUPS`, `T_GPS_NODEGROUP_CHILDS` | `GROUP_ID`, `GROUP_NAME`, `STATE_ID`, `APPLICATION_ID` |
| `T_GPS_VIEWER_INSTANCES_SET`, `T_GPS_VIEWER_INSTANCES` | `SET_ID`, `SET_NAME`, `APPLICATION_ID`, ...; instance id, name, link |
| `T_GPS_CUSTOM_SETS`, `T_GPS_RELATIONS`, `T_GPS_COMPRESSED_PATHS`, `T_GPS_MODEL_SEARCH_ATTRIBUTES` | Id, name, `APPLICATION_ID`, and their class tables |
| `T_GPS_ROLES` | `ROLE_ID`, `ROLE_NAME`, `DESCRIPTION` |
| `T_GPS_ROLE_APPLICATIONS` | `ROLE_APP_ID`, `ROLE_ID`, `APPLICATION_ID` |
| `T_GPS_ROLE_CATEGORIES`, `_NODETYPES`, `_APP_OPERATIONS`, `_CUSTOM_SETS`, `_MENUCONFIG` | Own id where present, `ROLE_APP_ID`, id of the granted item (`_MENUCONFIG`: `MENU_ID`, `MODE_ID`) |
| `T_GPS_ROLE_WORKFLOW_TYPES`, then `T_GPS_ROLE_STATES` | `ROLE_WORKFLOW_TYPE_ID`, `ROLE_APP_ID`, `WORKFLOW_TYPE_ID`; then `ROLE_STATE_ID`, `FROM_STATE_ID`, `TO_STATE_ID` |
| `T_GPS_ROLE_NODETYPE_STATES`, `T_GPS_ROLE_OPERATIONS` | Children of `ROLE_STATE_ID` |
| `T_GPS_ROLE_VIEWER_SETS`, then `T_GPS_ROLE_VIEWER_INSTANCES` | `ROLE_VIEWERSET_ID`, `ROLE_APP_ID`, `VIEWERSET_ID`; then `VIEWER_INSTANCE_ID` |
| `T_GPS_USER_ROLES` | Which user has which role |

- Map ids as `Long`, although the legacy classes use `Double`. Find out how ids are generated before the first insert.
- All associations are lazy; `spring.jpa.open-in-view=false`. Do not map a whole application as one entity graph.
- Read trees with projections and queries per table. Write imports with JDBC batching.
- In import, paste, copy and delete, lock the application row first, so that two changes to one application do not mix.
- A tree operation must cover **all** child tables of an item, also those the client never shows (properties,
  notifications, mappings). Produce a table inventory per item type from the recorded database changes and the schema before writing it.
- New tables, in our schema: `import_job`, `export_job`, `clipboard_snapshot`, `outbox_event`, `audit_log`.
- Files go through a `FileStorage` port: local disk in development, a shared volume or object storage otherwise.

### Archive format

Users have existing export files. The legacy jars contain an `eDynamo.classes.import_export` package (`*_WFE` classes) and
use `.xml`, so the archives are probably zipped XML. **Confirm with real samples**, which I will supply. Requirements:

- Files exported by the old system can be imported by the new one.
- While both systems run, the old system can import files exported by the new one.
- Read the format with explicit DTOs and a mapper, never by loading legacy classes.

## 12. Technology and quality

- Java 21, Maven multi-module, latest stable Spring Boot and the matching Spring Cloud release train. Check the current
  versions and their compatibility on start.spring.io; do not rely on memory.
- Spring Web MVC, Data JPA (Hibernate), Validation, Security, Actuator, AMQP, Session Data Redis; Spring Cloud
  Gateway; Flyway; MapStruct; springdoc-openapi. Virtual threads on. Use records for DTOs. No Lombok on entities.
- One shared module `tri2-contract` with only DTOs, the type enum and event records. No shared entities or business code.
- Structured JSON logs with a correlation id, Micrometer metrics, OpenTelemetry traces, health probes per service.
- An audit entry (who, what, target, result, time) for every import, export, delete, move, paste, copy and role change.

Tests:

- **Contract tests** for every `ws`: request as the React code builds it, exact JSON as it reads it. Both GET and POST for
  the configurable group.
- **Recorded comparison**: run the same requests on the legacy servlet and the new services with equal test data, and
  compare the normalized JSON. The answers must match except for listed, approved differences.
- Repository tests with Testcontainers on the **same database product** as production, not H2.
- Import round trip for each of the 11 types: export, delete, import, export again, compare.
- Failure in the middle of an import leaves nothing behind. Override keeps ids. Role save keeps hidden grants.
- Security: no session, other user's name in the JSON, other user's export file, zip bomb, zip path traversal, XML
  external entity.
- ArchUnit rules for the package layout.

Delivery: a Dockerfile per service (non-root), `docker-compose.yml` that starts everything with one command, Kubernetes
manifests, a CI pipeline (build, test, dependency and image scan), and `README.md`, `ARCHITECTURE.md`,
`OPEN_QUESTIONS.md`.

## 13. Phases

| Phase | Content | Evidence before you continue |
| --- | --- | --- |
| 0. Discovery | Build the recorder (section 3a); record the servlet; read client, schema and archives. **No production code** | Table inventory, one page per `ws` with its rules marked observed, from the client or assumed, `OPEN_QUESTIONS.md`, corrected sections of this prompt |
| 1. Skeleton | Modules, gateway routing everything to the legacy servlet, Compose, CI, logging | The React app works through the gateway, unchanged |
| 2. Access | `access-service`, session cookie, internal JWT | Security tests; the three screens open |
| 3. Read | Lists, trees, `getItemDetails`, role reads | Recorded comparison is equal; query count test |
| 4. Export | `export-service`, download | Old system imports the new files |
| 5. Roles | Save, delete, ACL mail | Comparison of stored rows; hidden grants kept |
| 6. Changes | `delete`, `moveTo`, `copy`, `paste`, `makeacopy` | Comparison of stored rows; rollback tests |
| 7. Import | `upload`, `import`, override | Round trip for all types, old files included |
| 8. Switch over | Load test, runbook, rollback by gateway route | All `ws` on new services; the legacy route can be switched back on |

Operations that write move one at a time, and only one system owns an operation at any moment.

## 14. Questions to settle in phase 0

1. Where does the main application keep sessions, and how are they checked and ended?
2. Does a role save replace or merge? What about applications the user cannot see?
3. Which users may manage roles, and which operation right allows each action?
4. How does `getItemDetails` choose labels?
5. How are ids generated: sequence, trigger, or `MAX + 1` in code?
6. Are there foreign keys or triggers between definition, role and running-instance tables?
7. May an application, workflow type or state be deleted or replaced while it has running instances?
8. What is the archive format, and does it carry a version?
9. Who receives the ACL mail, and what is in it?
10. Are name comparisons case-sensitive, and are names unique per application?
11. Do several servers run the legacy servlet, or keep data in its memory (caches) that must be refreshed after we write?

Start with phase 0. First list which inputs of section 2 you can and cannot read.
