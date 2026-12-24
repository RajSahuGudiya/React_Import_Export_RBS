/** The demo user's session. Demo mode uses the normal sign-in check, answered by the demo handlers. */
export const DEMO_SESSION_ID = 'DEMO-SESSION';

/** What the main application does at login: its session key in localStorage marks the session active. */
export const startDemoSession = (): void => localStorage.setItem(DEMO_SESSION_ID, 'active');

const demoLink = (path: string, applicationname = 'Tri2 Demo') =>
  `${path}?${new URLSearchParams({ username: 'demo.user', SESSION_ID: DEMO_SESSION_ID, applicationname, customlink: 'Demo' })}`;

/** Links in the format the main application uses to open each screen. */
export const DEMO_LINKS = [
  {
    title: 'Import/Export',
    description: 'Import, export, copy, paste, move and delete items',
    to: demoLink('/import-export'),
  },
  { title: 'Export', description: 'Export items from the application tree', to: demoLink('/export') },
  {
    title: 'Role Based Security',
    description: 'Manage roles and their permissions',
    to: demoLink('/role-based-security'),
  },
  {
    title: 'Access Denied',
    description: 'See what a user without access gets',
    to: demoLink('/import-export', 'No Access'),
  },
];
