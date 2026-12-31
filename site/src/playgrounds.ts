const pickers = [
  [
    'entity-picker',
    'Single',
    'Search by company or city. Select a record to see its ID.',
  ],
  ['multiple', 'Multiple', 'Choose participants and apply your changes.'],
  [
    'assignee',
    'Assignee',
    'Assign the ticket to yourself or choose another teammate.',
  ],
  [
    'async-search',
    'Async search',
    'Load another page or search for Sam in the simulated directory.',
  ],
  [
    'disabled',
    'Unavailable',
    'Replace a missing reviewer. Teammates on leave are disabled.',
  ],
  [
    'custom',
    'Custom display',
    'Choose a plan to see its price in the selected value.',
  ],
  [
    'form',
    'Form',
    'Save the form to see the project ID submitted by the field.',
  ],
] as const;

type Variant = readonly [id: string, label: string, hint: string];

// Each public family has a default interactive guide or a list of variants.
export const playgrounds: Record<string, string | readonly Variant[]> = {
  'entity-picker': pickers,
  calendar: 'Select a date with a dot to see its events, then open an event.',
  'data-table': 'Sort customers by seat count or choose which columns to show.',
  editor: 'Format the text to update the published view below.',
  filters: 'Search by company name or show only active accounts.',
  importer:
    'Choose a local CSV file to try the drop zone. Files stay in your browser.',
  inbox:
    'Edit the suggestion, then approve or reject it. No email will be sent.',
  kanban: 'Move Haven to Qualified. Fieldwork is locked.',
  forms: 'Try submitting an empty form, then enter a work email.',
  'form-studio': 'Edit a question and open Preview to try your draft.',
  'form-review':
    'Inspect the answer alongside the question as it appeared when submitted.',
  'file-manager': 'Browse a folder and open a file to see its details.',
  'logic-engine': [
    [
      'logic-engine',
      'Lead routing',
      'Drag Enterprise above High budget and watch the test result change.',
    ],
    [
      'logic-engine/support',
      'Support triage',
      'Unblock the priority customer to route the payment issue to billing.',
    ],
    [
      'logic-engine/expenses',
      'Expense approvals',
      'Attach the sample receipt, then try an expense of $999.99.',
    ],
    [
      'logic-engine/renewals',
      'Renewal outreach',
      'Choose April 16 and raise seat usage to 50% to switch from a call to a reminder.',
    ],
  ],
  'integration-center': 'Reconnect HubSpot and sync the sample account.',
  'document-builder': 'Edit a section and preview the merged proposal.',
  'global-search': 'Open search and use the arrow keys to choose a result.',
  agentic: [
    [
      'agentic/compose',
      'Composer',
      'Attach a source and preview the request sent to your provider.',
    ],
    [
      'agentic/history',
      'Sessions',
      'Pin a handoff, search by team and switch sessions.',
    ],
    [
      'agentic/tools',
      'Tool activity',
      'Open a log, inspect the patch and check the proposed changes.',
    ],
    [
      'agentic/queue',
      'Queue',
      'Edit a photo request, move it ahead of the others and send it to the work list.',
    ],
    [
      'agentic/plan',
      'Plan',
      'Edit the opening checklist. Approve the order and walk through each step.',
    ],
    [
      'agentic/question',
      'Question',
      'Pick two workshops that fit your three-credit pass.',
    ],
    [
      'agentic/tasks',
      'Tasks',
      'Retry the failed export, pause another and advance ten frames.',
    ],
    [
      'agentic/minimal',
      'Edit review',
      'Apply selected edits or simulate a competing change to the draft.',
    ],
    [
      'agentic/evidence',
      'Citations',
      'Inspect a numbered quote, then update the returns guide to see which claim needs review.',
    ],
    [
      'agentic/revisions',
      'Versions',
      'Restore a design or simulate a later edit during confirmation.',
    ],
  ],
  approvals: 'Review the request and record a decision.',
  'custom-dashboard': 'Choose Customize to add a widget or change its size.',
  metrics: 'Select a metric to inspect the change since last month.',
  'money-input':
    'Edit the amount or switch currency to see the stored integer.',
  'notification-center': 'Open the bell and mark a notification as read.',
  properties: 'Rename the customer or change the active status.',
  timeline: 'Switch to comments to filter the history.',
  'workflow-builder': 'Choose a trigger to start an automation.',
};
