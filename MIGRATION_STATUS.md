# Migration status

Checked on 24 December 2026, Windows 11, Node 20.18.0.

## Modules

| Module | Vue.js Status | React.js Status | UI Match | API Integration | Testing |
| --- | --- | --- | --- | --- | --- |
| Import/Export: tree, search, actions | Existing | Done | Same, dark and light | Same requests | Unit, integration |
| Import (upload, override) | Existing | Done | Same, dark and light | Same requests | Unit, integration |
| Export | Existing | Done | Same, dark and light | Same request; download checked in demo mode | Unit, integration |
| Copy and paste | Existing | Done | Messages not compared | Same requests (node types) | Unit, integration |
| Make a copy | Existing, with a bug | Done, bug fixed | Same, dark and light | Same, except the fix | Integration |
| Move eWorksheet | Existing | Done | Same, dark only | Same request | Integration |
| Delete | Existing | Done | Same, dark and light | Same request (application) | Unit, integration |
| Export screen | Existing | Done | Same, dark and light | Shared with Import/Export | Integration |
| Role Based Security | Existing, with two bugs | Done, bugs fixed | Same, dark and light | Same requests; Delete Role not compared | Unit, integration |
| Phone layouts | Existing | Done | Same | – | Integration |
| Access check and session | Existing | Done | Status pages same, except as noted | Check request covered by tests | Integration |
| Inactivity warning | Existing | Done | Not compared | – | Unit (timer) |
| Logging | Existing, with a bug | Done, bug fixed | Log-level menu button only | – | Unit, integration |
| Demo mode | Not present | New | – | No servlet call | Integration, real browser |

## How it was checked

- **UI:** both apps ran in headless Chrome against the same mock servlet, with the same clicks at the same window size.
  Screenshots were compared pixel by pixel. Most were identical. The rest differed by at most about 2,000 of 1,024,000
  pixels, in the smoothing of text edges; positions, fonts and colours of the text were equal.
- **Requests:** the same clicks were made in both apps and method, URL and body compared. Import/Export: 43 requests,
  one different, which is the workflow-copy fix. Role Based Security: 16 requests, all equal. This used
  `httpRequestType=POST`, the value in the file; GET is covered by tests.
- **Demo mode in a real browser:** no servlet or external request by the page, a valid `.zip` was downloaded, and a
  deleted application was still gone after a refresh.

| Check | Result |
| --- | --- |
| `npm install` | Works; one engine warning, see README |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run format:check` | Passed |
| `npm test` | 15 files, 130 tests passed |
| `npm run build` | Passed |
| Vue project | All 90 files unchanged (SHA-256) |

## Not verified

- **The real `StateGpsServlet`.** It was not available. All API checks used mock servers built from the Vue code.
- Opening the screens from the real main application, and a deployment to a real web server.
- Browsers other than Chrome, and real phones.
- The status pages "Page Expired", "Missing Parameters", "Properties Not Found", "Access Denied" and 404 were compared;
  "Invalid Session" and the new "Unexpected error" page were not.
- Screens marked "not compared" above.
