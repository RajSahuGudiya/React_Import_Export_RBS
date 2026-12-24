# Components

Props are typed in each file; this lists what exists and when to use it.

## `components/base` – controls

| Component | Purpose |
| --- | --- |
| `Button`, `Input`, `FormItem`, `Icon` | Basic controls |
| `Select` | Single choice; optional typing to filter, optional clear; arrow keys, Enter, Escape |
| `Dialog`, `Drawer` | Modal dialog and bottom sheet: focus kept inside and restored, page scroll locked |
| `MessageBox`, `ConfirmHost` | Question from `confirmAction()`; the host is rendered once, in the layout |
| `Dropdown`, `Popper`, `Tooltip` | Floating layers |
| `FileDrop` | Drop zone and file picker |
| `ToastHost` | Shows `toast.*()` messages; rendered once, in the layout |
| `VirtualList` | Fixed-height rows, only visible ones rendered |
| `ProgressBar`, `Skeleton` | Progress and placeholder |

## `components/common` – building blocks

| Component | Purpose |
| --- | --- |
| `Panel` | Card with title, tools, content, footer |
| `SplitLayout` | Two panes, stacked on phones |
| `TreeView`, `TreeNodeLabel` | Virtualized tree and its row label. The owner keeps data and expanded rows |
| `SearchInput` | Filters on Enter; `%` and `_` are wildcards |
| `ActionList`, `ActionSheet` | Action buttons; bottom sheet on phones |
| `ConfirmDialog` | Question that continues a running operation |
| `Badge`, `Ellipsis`, `EmptyState`, `IconButton`, `Spinner` | Small display parts |
| `LoadingOverlay` | Full-screen loading, driven by `loadingStore` |
| `StatusPage` | Layout of the status pages |
| `ErrorBoundary` | Message instead of a blank page |

## `components/applicationTree`

`ApplicationTreePanel` is the tree with search and refresh. `ApplicationTreeLayout` puts it next to the actions.
Import/Export and Export share both.

## `components/layout`

`RootLayout`, `AppHeader`, `StatusMessage`, `ThemeToggle`, `UserMenu`, `LogLevelMenu` (developer mode only).

## Screens

| Folder | Main parts |
| --- | --- |
| `pages/importExport` | `ImportExportPage`; `useImportFlow`, `usePasteFlow`, `useMakeCopyFlow`, `useMoveFlow`, `runDelete`; `ImportDialog`, `MakeCopyDialog`, `MoveDialog`; `clipboardStore` |
| `pages/export` | `ExportPage` |
| `pages/roleSecurity` | `RoleSecurityPage`, `RolesTable`, `PermissionsPanel`, `AddRoleDialog`, `MobileTabs`, `roleSecurityStore`, `permissionTree` |
| `pages/status` | Status pages, `UnexpectedError` |

## Hooks

| Hook | Purpose |
| --- | --- |
| `useIsMobile`, `useMediaQuery`, `useElementSize` | Layout |
| `useModal`, `useDismiss`, `usePresence`, `useRetained` | Dialog and popup behaviour, transitions |
| `useSessionCheck` | Leaves the screen after a logout in the main application |
| `useSessionInactivity` | Inactivity warning |

## Stores

`applicationTreeStore`, `loadingStore`, `statusMessageStore`, `toastStore`, `confirmStore`, `themeStore`, and per screen
`clipboardStore` and `roleSecurityStore`.
