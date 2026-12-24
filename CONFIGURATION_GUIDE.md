# Configuration

There are two kinds of settings: `VITE_*` variables, fixed when the app is built, and `.properties` files, read each
time the app loads.

## Build-time: `.env`

Copy `.env.example` to `.env`. Restart the dev server or rebuild after a change.

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_DEVELOPER_MODE` | `false` | Detailed logging, log-level menu, Download LOG |
| `VITE_LOCAL_DEMO_MODE` | `false` | Demo data instead of the servlet |
| `VITE_API_BASE_URL` | empty | Origin of the servlet, e.g. `https://server`. Empty = same origin as the app |
| `VITE_DEV_PROXY_TARGET` | empty | Dev server and `npm run preview` only: forwards `/tabimpl` to this server |

The two switches accept only `true` or `false`, in any case. Any other text stops the app with a message.

`VITE_API_BASE_URL` on another origin needs CORS on that server. The proxy avoids this during development.

`npm run dev:demo` and `npm run build:demo` also read `.env.demo`, which sets `VITE_LOCAL_DEMO_MODE=true`.

### Mode combinations

| Developer mode | Demo mode | Result |
| --- | --- | --- |
| `false` | `false` | Production: real servlet, no debug logging |
| `true` | `false` | Real servlet with detailed logging |
| `false` | `true` | Demonstration: demo data, no debug logging |
| `true` | `true` | Demo data with detailed logging |

Authentication and authorization run in all four, except for `?user=` links on the dev server (see below). In demo mode the demo provider answers the check.

### Developer mode

- On, with `npm run dev`: `/import-export?user=first.last` is enough; without a session id the session and access checks
  are skipped. A link with a session id is checked as usual. Builds always need the full link.
- On: all levels are logged. `?html_logger_level=debug` in the URL sets the start level.
- Off: debug and verbose entries are never written, whatever `loggerLevel` says. Info, warnings and errors remain.
- Sensitive values are masked in both cases.

### Demo mode

- No servlet call is made. The app still loads its own files, including the two `.properties` files.
- Data is kept in `localStorage` under `tri2-demo-database`. "Reset demo data" on the start page restores it.
- Export creates a real `.zip` with one `manifest.json`. Such a file can be imported again.
- Any other valid `.zip` is accepted and creates sample content. A file that is not a `.zip` is refused.
- Demo exports cannot be imported into the real server.

## Runtime: `public/ContextPath.properties`

| Key | Required | Meaning |
| --- | --- | --- |
| `servleturl` | yes | Servlet path, `/tabimpl/StateGpsServlet` |
| `fdtServerURL`, `viewerServerURL` | yes | Must be present, as in the Vue app; not used by these screens |

A `developerMode` key in this file is ignored.

## Runtime: `public/import-export.properties`

| Key | Default | File value | Meaning |
| --- | --- | --- | --- |
| `concurrencyLimit` | 3 | 3 | `explodeRBSApplication` calls at once |
| `connectTimeout` | 20 | 20 | Minutes before a call is abandoned |
| `uploadTimeout` | 20 | 20 | Minutes for a `.zip` upload |
| `showMessageTime` | 1 | 1 | Minutes a header message stays |
| `sessionTimeout` | 5 | 30 | Inactivity in minutes. The warning appears after two thirds of it; the session ends 60 seconds later |
| `httpRequestType` | `GET` | `POST` | Method of import, delete, moveTo, copy, paste, makeacopy and export |

A key in both files keeps its `ContextPath.properties` value. The second file may be missing; then the defaults apply.

Optional logger keys: `loggerLevel`, `loggerConsoleEnabled`, `loggerStorageEnabled`, `loggerRemoteEnabled`,
`loggerRemoteEndpoint`, `loggerMaxStoredEntries`, `loggerMaxStoredEntryChars`, `loggerRetentionDays`,
`loggerBatchSize`, `loggerRetryBaseDelayMs`, `loggerMaxRetries`, `loggerFlushEveryMs`.
