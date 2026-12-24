import type { ServletNode } from '@/types/servlet';
import {
  application,
  compressedPath,
  customSet,
  nodeGroup,
  nodeType,
  queryTemplate,
  relation,
  attributeSearch,
  stateNodeType,
  viewerInstance,
  viewerSet,
  workflowState,
  workflowType,
} from '../nodeFactory';

/** Demo applications in the shape of explodeApplication. Ids are assigned by the factory. */

const helpDesk = (): ServletNode =>
  application('Help Desk', true, [
    workflowType('Incident', [
      workflowState('New', [stateNodeType('Incident Header'), stateNodeType('Attachment')]),
      workflowState('In Progress', [stateNodeType('Incident Header'), stateNodeType('Work Log')]),
      workflowState('Resolved', [stateNodeType('Incident Header'), stateNodeType('Resolution')]),
    ]),
    workflowType('Service Request', [
      workflowState('Submitted', [stateNodeType('Request Header'), stateNodeType('Approval')]),
      workflowState('Fulfilled', [stateNodeType('Request Header')]),
    ]),
    viewerSet('Incident Reports', [viewerInstance('Open Incidents'), viewerInstance('SLA Breaches')]),
    viewerSet('Service Reports', [viewerInstance('Requests by Team')]),
    viewerSet('Archive', []),
    queryTemplate('Incidents by Priority'),
    customSet('Priority Codes'),
    relation('Incident to Problem'),
    compressedPath('Incident / Work Log'),
    attributeSearch('Incident Number'),
  ]);

const financeLedger = (): ServletNode =>
  application('Finance Ledger', false, [
    nodeType('Journal Entry'),
    nodeType('Cost Centre'),
    nodeType('Period Close'),
    nodeGroup('1st Level', [nodeType('Ledger Account')]),
    viewerSet('Month End', [viewerInstance('Trial Balance'), viewerInstance('Unposted Journals')]),
    viewerSet('Audit', [viewerInstance('Manual Adjustments')]),
    queryTemplate('Journals by Period'),
    customSet('Currency Codes'),
    relation('Journal to Cost Centre'),
  ]);

/** Contents for every other application, and for demo imports that carry no content of their own. */
export function standardApplication(name: string, workflowEnabled: boolean): ServletNode {
  const document = `${name} Document`;
  const items: ServletNode[] = workflowEnabled
    ? [
        workflowType(`${name} Workflow`, [
          workflowState('Draft', [stateNodeType(document), stateNodeType('Comment')]),
          workflowState('Review', [stateNodeType(document), stateNodeType('Checklist')]),
          workflowState('Approved', [stateNodeType(document)]),
        ]),
      ]
    : [nodeType(document), nodeType('Comment')];
  return application(name, workflowEnabled, [
    ...items,
    viewerSet('Reports', [viewerInstance('Summary'), viewerInstance('Details')]),
    viewerSet('Shared', [viewerInstance('Overview')]),
    queryTemplate(`Find ${document}`),
    customSet('Status Codes'),
    relation(`${document} to Comment`),
  ]);
}

const OTHER_APPLICATIONS = [
  'Asset Management',
  'Budget Planning',
  'Change Control',
  'Claims Processing',
  'Compliance Register',
  'Contract Library',
  'Customer Onboarding',
  'Data Quality',
  'Defect Tracking',
  'Document Control',
  'Employee Records',
  'Expense Claims',
  'Facilities',
  'Field Service',
  'Fleet Operations',
  'Grants',
  'Inventory',
  'Knowledge Base',
  'Leave Requests',
  'Maintenance Planning',
  'Meeting Rooms',
  'Order Management',
  'Payroll Exceptions',
  'Policy Library',
  'Procurement',
  'Project Portfolio',
  'Quality Audits',
  'Recruitment',
  'Release Planning',
  'Risk Register',
  'Sales Pipeline',
  'Security Requests',
  'Supplier Portal',
  'Test Management',
  'Training',
  'Travel Requests',
  'Vendor Reviews',
  'Visitor Log',
];

export const seedApplications = (): ServletNode[] => [
  helpDesk(),
  financeLedger(),
  ...OTHER_APPLICATIONS.map((name, index) => standardApplication(name, index % 4 !== 3)),
];
