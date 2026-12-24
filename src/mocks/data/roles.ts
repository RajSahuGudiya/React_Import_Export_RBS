/** Demo roles. `applications` is granted in full; `emptyApplications` as the application only. */
export interface RoleSeed {
  name: string;
  applications?: string[];
  emptyApplications?: string[];
}

export const seedRoles = (): RoleSeed[] => [
  { name: 'Administrator', applications: ['Help Desk', 'Finance Ledger', 'Document Control'] },
  { name: 'Help Desk Agent', applications: ['Help Desk'], emptyApplications: ['Knowledge Base'] },
  { name: 'Finance Controller', applications: ['Finance Ledger', 'Budget Planning', 'Expense Claims'] },
  { name: 'Auditor', emptyApplications: ['Finance Ledger', 'Compliance Register', 'Risk Register'] },
  { name: 'Project Manager', applications: ['Project Portfolio', 'Release Planning'] },
  { name: 'Recruiter', applications: ['Recruitment'] },
  { name: 'Read Only' },
  ...[
    'Asset Coordinator',
    'Change Manager',
    'Claims Handler',
    'Compliance Officer',
    'Contract Owner',
    'Data Steward',
    'Developer',
    'Facilities Manager',
    'Field Engineer',
    'Fleet Manager',
    'Grant Reviewer',
    'HR Partner',
    'Inventory Clerk',
    'Knowledge Editor',
    'Maintenance Planner',
    'Payroll Specialist',
    'Policy Author',
    'Procurement Lead',
    'Quality Lead',
    'Release Manager',
    'Risk Analyst',
    'Sales Manager',
    'Security Analyst',
    'Supplier Manager',
    'Support Manager',
    'Test Lead',
    'Trainer',
    'Travel Approver',
  ].map((name) => ({ name })),
];
