# Architecture

## Layers

```
pages  →  stores / flow hooks  →  services  →  DataProvider  →  restProvider (axios → StateGpsServlet)
                                                             →  demoProvider (demo database)
```

- **Services** (`src/services`) build every request and interpret every answer. They are the same in both modes.
- **DataProvider** (`src/api/dataProvider.ts`) only transports: `send`, `upload`, `download`.
- The provider is chosen once at startup from `VITE_LOCAL_DEMO_MODE`. Nothing switches provider later, so a failing
  server is always shown as an error and never replaced by demo data.

## Folders

| Folder | Contents |
| --- | --- |
| `src/api` | Operation list, axios instance, interceptors, REST provider |
| `src/services` | Authentication, applications, import/copy/paste/move/delete, export, roles |
| `src/mocks` | Demo provider, handlers per operation, seed data, demo `.zip` format, demo start page |
| `src/config` | `appConfig.ts` (build-time `VITE_*`), `runtimeConfig.ts` (`.properties` files) |
| `src/store` | Zustand stores: application tree, loading, header message, toasts, confirmation, theme |
| `src/pages` | One folder per screen, with its own flows, dialogs and store |
| `src/components` | `base` (controls), `common` (app building blocks), `applicationTree`, `layout`, `icons` |
| `src/hooks`, `src/utils`, `src/constants`, `src/types` | Shared code |
| `src/logging` | Logger, outputs, redaction |
| `src/routes` | Route table, access check, navigation effects |
| `src/styles` | Themes, app styles, vendored Element Plus CSS (MIT, licence included) |
| `tests` | `unit`, `integration`, `helpers` |

## Startup (`src/main.tsx`)

1. Parse and validate the `VITE_*` values. An invalid value stops the app with a message on the page.
2. Apply the saved theme.
3. Load `ContextPath.properties` and `import-export.properties`.
4. Start the logger, select the data provider, render the router.

## Access check (`src/routes/requireAccess.ts`)

Runs before each of the three screens. Only exception: on the dev server with developer mode on, a link with a user
and no session id opens the screen after step 1. Builds never skip the check.

1. Runtime configuration loaded, otherwise `/properties-not-found`.
2. `username` (or `user`), `SESSION_ID` (or `sessionId`), `applicationname` and `customlink` (or `customSetName`)
   present, plain or inside the base64 `ED` parameter, otherwise `/missing-params`.
3. Session key present in `localStorage`, otherwise `/invalid-session`.
4. `validateCustomPages` answers SUCCESS for authentication and authorization, otherwise `/access-denied`.

While a screen is open, a logout in the main application (`useSessionCheck`) or inactivity (`useSessionInactivity`)
leaves it.

## State

- Server data and view state of a screen live in a Zustand store; dialogs and flows use local state.
- The application tree is shared by Import/Export and Export. After a change the list reloads and the applications
  that were open are opened again.
- The Role Based Security store cancels running requests when another role is selected. At most `concurrencyLimit`
  `explodeRBSApplication` calls run at once.

## User interface

Components render the class names of Element Plus, whose stylesheet is vendored, together with the Vue project's own
Tailwind styles. That keeps the look identical without a React UI library. Trees and tables render only visible rows.
Screens and providers load on demand.

## Errors

| Error | Shown as |
| --- | --- |
| Server or network error | Message with the reason; the current data stays |
| Failed permission load | Error panel; Save is blocked |
| Rendering or loading a screen fails | "Unexpected error" page |
| Invalid `VITE_*` value | Plain message, app does not start |

## Security

- Developer mode changes logging and, on the dev server only, accepts links with just `?user=`.
- Passwords, tokens, cookies, session ids, the `ED` parameter, e-mail addresses, and card and phone numbers are masked
  before anything is logged.
- Uploaded file contents are never logged.
- Export download links must be `http` or `https`.
- There are no secrets in the project. Everything in a `VITE_*` variable is visible to users of the build.
