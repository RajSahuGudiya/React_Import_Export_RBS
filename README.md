# Tri2 Import/Export – React

React version of the Tri2 Import/Export and Role Based Security screens. It is a separate project: it does not need
the Vue project, and the Vue project was not changed.

## Start

Node 20.9 or newer (developed on 20.18.0) and npm.

```
npm install
npm run dev:demo
```

Open http://localhost:3000. Demo mode needs no backend; the start page links to every screen.

To use the real servlet:

1. Copy `.env.example` to `.env` and set `VITE_DEV_PROXY_TARGET` to the server that hosts `/tabimpl/StateGpsServlet`.
2. Run `npm run dev`.
3. Open a screen with the parameters the main application passes, for example
   `/import-export?username=…&SESSION_ID=…&applicationname=…&customlink=…`.

With `VITE_DEVELOPER_MODE=true`, `npm run dev` needs only the user; the session and access checks are skipped:

- http://localhost:3000/import-export?user=first.last
- http://localhost:3000/export?user=first.last
- http://localhost:3000/role-based-security?user=first.last

A build (`npm run build`) always needs the full link, whatever the developer mode.

With a full link, the session is checked. The main application marks a session as active by storing its id as a key in `localStorage`. On another origin, such as
`localhost:3000`, that key is missing and the app shows "Invalid Session". For development, add it in the browser
console: `localStorage.setItem('<SESSION_ID>', 'active')`. The server still checks the session itself.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server, using `.env` |
| `npm run dev:demo` | Dev server with demo data |
| `npm run build` | Production build in `dist/` |
| `npm run build:demo` | Production build with demo data |
| `npm run preview` | Serve `dist/` locally |
| `npm run typecheck` / `lint` / `format:check` | Static checks |
| `npm test` | All tests |

## Deploy

Copy the contents of `dist/` to the web server.

- For a sub-folder, build with its path: `npm run build -- --base=/tab/tie/`.
- The server must return `index.html` for unknown paths below that folder, because the app uses normal URLs.
- `ContextPath.properties` and `import-export.properties` can be edited after the build. See
  [CONFIGURATION_GUIDE.md](CONFIGURATION_GUIDE.md).

## Screens

| Path | Screen |
| --- | --- |
| `/import-export` | Import, export, copy, paste, move, make a copy, delete |
| `/export` | Export only |
| `/role-based-security` | Roles and their permissions |
| `/missing-params`, `/invalid-session`, `/page-expired`, `/access-denied`, `/properties-not-found`, any other path | Status pages |

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) – structure and data flow
- [CONFIGURATION_GUIDE.md](CONFIGURATION_GUIDE.md) – every setting and the four mode combinations
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) – servlet operations
- [COMPONENT_DOCUMENTATION.md](COMPONENT_DOCUMENTATION.md) – components, hooks and stores
- [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) – where each Vue file went, and every difference
- [MIGRATION_STATUS.md](MIGRATION_STATUS.md) – what was verified, and what was not

## Known install warning

On Node 20.18 `npm install` prints `EBADENGINE` for `eslint-visitor-keys`, which asks for Node 20.19 or newer.
Installation, lint and build work on 20.18.0.
