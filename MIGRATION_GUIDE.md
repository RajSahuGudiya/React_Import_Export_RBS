# Migration from Vue

## Where things went

| Vue | React |
| --- | --- |
| `views/ImportExportView.vue` | `pages/importExport/` |
| `views/ExportView.vue` | `pages/export/ExportPage.tsx` |
| `views/RoleBasedSecurityView.vue` | `pages/roleSecurity/` |
| Other `views/*.vue` | `pages/status/StatusPages.tsx` |
| `components/ui`, `components/layout` | `components/common`, `components/layout` |
| `GlobalLoading.vue`, `ThemeToggle.vue` | `LoadingOverlay.tsx`, `ThemeToggle.tsx` |
| Element Plus components | `components/base`, with the vendored stylesheet |
| `stores/` (Pinia) | `store/` and the stores in `pages/` (Zustand) |
| `api/` | `services/` (requests and answers) and `api/` (transport) |
| `router/index.js` | `routes/` |
| `composables/` | `hooks/`, `store/` |
| `config/runtimeConfig.js` | `config/runtimeConfig.ts`, `config/appConfig.ts` |
| `logging/`, `utils/`, `constants/`, `styles/` | Same folder names |

## Exact versions

| Package | Version | Used for |
| --- | --- | --- |
| react, react-dom | 19.3.1 | UI |
| react-router | 7.18.8 | Routing |
| zustand | 5.1.1 | State |
| axios | 1.23.0 | HTTP |
| zod | 4.6.7 | Configuration and form validation |
| react-hook-form, @hookform/resolvers | 7.94.0, 7.0.27 | Add Role form |
| @floating-ui/react-dom | 2.1.10 | Popups |
| fflate | 0.8.4 | Demo `.zip` files |
| typescript | 5.9.3 | Strict mode |
| vite, @vitejs/plugin-react | 6.4.6, 4.7.0 | Build |
| tailwindcss, @tailwindcss/vite | 4.3.5 | Styles |
| vitest, jsdom | 3.2.7, 26.1.0 | Tests |
| @testing-library/react, user-event, jest-dom | 16.3.3, 14.6.15, 6.9.1 | Tests |
| msw | 2.15.0 | Servlet mock in tests |
| eslint, typescript-eslint, eslint-plugin-react-hooks | 9.39.5, 8.77.0, 7.1.1 | Lint |
| prettier | 3.10.3 | Formatting |

## Four Vue bugs fixed on request

These change behaviour. The Vue app still has them.

1. **Replacing a workflow copy.** After "already exists", Vue repeated the request with the source application as
   `copyToApplication`. React keeps the chosen application.
2. **Expanding an application with application-only access.** Vue lost that permission when the application was
   expanded. React keeps it.
3. **Failed permission load.** Vue showed an empty role that could be saved over the real one. React shows an error
   and blocks saving.
4. **`ED` in logs.** Vue logged the base64 query string, which contains the session id. React masks it.

## Other differences

- Page changes fade in only; the old page does not fade out first.
- The permissions tree renders only visible rows and has no expand animation.
- The loading overlay also covers the first access check.
- An "Unexpected error" page replaces a blank page when a screen fails.
- Labels for screen readers and keyboard use of trees and tables were added.
- Toasts do not close with Escape.
- A `developerMode` key in `ContextPath.properties` has no effect. Use `VITE_DEVELOPER_MODE`; it skips
  authentication only on the dev server, for links without a session id.
- Demo mode, with its start page at `/`, is new. Without demo mode `/` is "not found", as in Vue.
- The dev proxy forwards `/tabimpl`, the path the app calls. The Vue config forwards `/api`, which it does not call.

## Copied as they are, worth a decision

- The inactivity warning appears after two thirds of `sessionTimeout` and always closes the session 60 seconds later.
  With 30 minutes it appears after 20 minutes and says 10 minutes are left, but only one is.
- Returning to the window while that warning is open stops its countdown, so it then waits for an answer without limit.

## Not in the Vue app, so not here

The brief listed features that the Vue app does not have, and they were not invented: data preview, column mapping,
choice of file format (only `.zip`), row validation, and import or export history.
