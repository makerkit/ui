import { examples } from './catalog';

export const projects = [
  [
    'agentic-coding-agent',
    'Build a coding agent',
    'Inspect a failed test, approve a patch and see the rerun.',
  ],
  [
    'lead-routing',
    'Build a workflow editor',
    'Change a budget rule and watch the same lead take a different path.',
  ],
  [
    'studio-booking',
    'Build a booking app',
    'Reserve a room, a camera and an operator in a single booking.',
  ],
  [
    'kanban-pipeline',
    'Build a sales pipeline',
    'Move a deal to a new stage and see both stage totals update.',
  ],
  [
    'contact-import',
    'Build a CRM importer',
    'Map a CSV, flag duplicates and check revenue changes before saving.',
  ],
].map(([slug, title, detail]) => {
  const entry = examples.find(({ example }) => example.slug === slug);
  if (!entry) throw new Error('Missing featured example ' + slug);
  return { ...entry, title, detail };
});

export const capabilities: Record<string, string> = {
  calendar: 'Show availability and schedule events.',
  'data-table': 'Sort, filter and edit rows of records.',
  editor: 'Write formatted messages and notes.',
  'entity-picker': 'Search for people and related records.',
  filters: 'Define rules and save filtered views.',
  importer: 'Map columns and review proposed changes.',
  inbox: 'Show a team queue, conversations and customer chat.',
  kanban: 'Move records between stages.',
  forms: 'Collect responses in a single page, wizard or conversation.',
  'form-studio': 'Design questions, branching and layout in a live editor.',
  'form-review':
    'Review responses and amendments against the original questions.',
  'file-manager': 'Browse folders and manage file versions.',
  'logic-engine':
    'Route a record to the first matching outcome and inspect the decision.',
  'integration-center': 'Connect apps and review workspace permissions.',
  'document-builder': 'Arrange proposal sections and merge customer details.',
  'global-search': 'Find records and run actions from the keyboard.',
  agentic:
    'Build coding assistants, research workspaces and background operations consoles.',
  approvals: 'Compare a proposed change and approve or reject it.',
  'custom-dashboard': 'Arrange and resize widgets for each team.',
  metrics: 'Compare totals and inspect the underlying records.',
  'money-input': 'Edit amounts with currency-specific precision.',
  'notification-center': 'Read alerts and manage delivery preferences.',
  properties: 'Edit individual fields on a record.',
  timeline: 'Show changes and comments in order.',
  'workflow-builder': 'Connect steps and inspect each branch.',
};

export const integrations: Record<
  string,
  { server: string; test: string; roles: Record<string, string> }
> = {
  'shared-inbox': {
    roles: {
      inbox: 'Give agents a queue and customers a chat window.',
      editor: 'Compose replies and private notes.',
      'entity-picker': 'Assign tickets and choose a reviewer.',
      filters: 'Find tickets by priority or company.',
      properties: 'Show account details and set ticket priority.',
      timeline: 'Show the team’s history with the customer.',
    },
    server:
      'The starter kit identifies each agent and workspace. Use Stack Conversations for messages and Shared Inbox for ticket ownership and replies. Your server checks access and connects your delivery provider.',
    test: 'Assign the ticket to a teammate. Confirm that the customer sees the reply and cannot read the private note.',
  },
  'studio-booking': {
    roles: {
      calendar: 'Show shared availability and alternate times.',
      'entity-picker': 'Choose a service or filter the staff calendar.',
      properties: 'Display the current booking version.',
      timeline: 'Show how the booking changed over time.',
    },
    server:
      'Use the kit’s roles to restrict approvals. Stack Booking checks all three resources together. Your app sets the schedule and decides which requests need approval.',
    test: 'If another booking takes the camera, keep the guest’s answers and leave the room and operator free.',
  },
  'lead-routing': {
    roles: {
      'workflow-builder': 'Connect steps and preview each branch.',
      filters: 'Set the conditions a lead must meet.',
      properties: 'Edit the qualification threshold.',
      'entity-picker': 'Choose a sales rep.',
      editor: 'Write the notification.',
    },
    server:
      'Use the kit’s roles to control who publishes a workflow. Stack Forms saves the enquiry. Stack Workflows runs the published rule to decide whether your app creates a deal or a review task.',
    test: 'Route a $7,500 lead to sales at a $5,000 minimum and to review at $9,000. Replaying the submission must never create a second deal.',
  },
  'contact-import': {
    roles: {
      importer: 'Map columns and preview changes.',
      'data-table': 'Compare new values with existing records.',
      filters: 'Find rows that need review.',
      properties: 'Correct contact details.',
      'entity-picker': 'Match accounts and owners.',
      'money-input': 'Edit revenue in the right currency.',
    },
    server:
      'Scope imports to the signed-in workspace. Use Stack Imports to preview changes and resume a batch. Your app decides how to match contacts and which changes require approval.',
    test: 'Preview a duplicate email and confirm that no contacts change until approval. Retry an interrupted import without creating duplicates.',
  },
  'kanban-pipeline': {
    roles: { kanban: 'Move deals between stages and compare their totals.' },
    server:
      'Load deals for the current workspace. Your API checks who can move a deal, saves its stage and order, and returns updated totals.',
    test: 'Cancel a move to Lost. The deal should stay in its original stage and both totals should remain unchanged.',
  },
};
