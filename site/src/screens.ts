import { pluginIds } from '../../previews/explorer/install';
import { catalog, plugins } from './catalog';

const shared =
  'Use a responsive MakerKit team workspace layout with a floating sidebar, breadcrumbs, workspace switching, settings and members. Wire @kit/global-search to page and record navigation, @kit/notification-center to scoped alerts, @kit/properties to settings and @kit/data-table to members.';

export const screens = [
  {
    slug: 'email-marketing',
    highlights: ['editor', 'filters', 'metrics'],
    task: 'Edit the Dolomites campaign and simulate a send.',
    outcome: 'Send simulated',
    build: 'Let team members draft campaigns and restrict who can send them.',
    name: 'Email marketing',
    workspace: 'Fieldnotes',
    team: 'Marketing',
    category: 'Sales & marketing',
    description:
      'Build a newsletter, test engagement rules against subscribers and preview the recipients before a simulated send.',
    prompt:
      'Build an email marketing workspace with @kit/metrics and @kit/metrics/charts for delivery and engagement, @kit/data-table for campaigns and subscribers, RichTextEditor from @kit/editor for drafts and RichText from @kit/editor/render for previews. Use @kit/filters for subscriber views and @kit/logic-engine to preview engagement segments before applying them to eligible recipients. Store validated editor JSON per revision. Show the final audience count before sending. Enforce consent and suppressions on the server, queue delivery once per approved campaign revision and retain the original delivery totals.',
  },
  {
    slug: 'client-portal',
    highlights: ['approvals', 'file-manager', 'timeline'],
    task: 'Approve Sola’s packaging to unlock the print handoff.',
    outcome: 'Artwork approved',
    build:
      'Use team permissions to control who reviews artwork and releases files.',
    name: 'Client portal',
    workspace: 'Forma Studio',
    team: 'Client services',
    category: 'Customer service',
    description:
      'Review packaging artwork, request changes and confirm the delivery address before releasing the files for print.',
    prompt:
      'Create a client project portal with ProgressMetric from @kit/metrics for milestones, @kit/approvals for versioned design reviews, @kit/file-manager for shared deliverables and @kit/timeline for project history. Use @kit/data-table and @kit/filters for the handoff checklist, gating final release on approval and the delivery address. Pair Composer from @kit/editor with RichText from @kit/editor/render for feedback. Keep decisions, project progress and activity consistent. Recheck the project membership, file version and client visibility on every read and write. Require a note for changes and reconcile decisions by request ID.',
  },
  {
    slug: 'agentic-workspace',
    highlights: ['agentic', 'metrics', 'data-table'],
    task: 'Explore partner orders and save the chart as a report.',
    outcome: 'Report saved',
    build: 'Scope each analysis and saved report to the signed-in team.',
    name: 'AI sales analyst',
    workspace: 'Prism',
    team: 'AI analyst',
    category: 'AI & analytics',
    description:
      'Find out which channels drove revenue growth, model a change in orders and draft a team update with a simulated sales analyst.',
    prompt:
      'Build a sales analysis workspace using AgentWorkspace, AgentTranscript, AgentComposer, ToolCall and SessionNavigation from @kit/agentic. Show progress with AgentPlan. Use AgentQuestion to confirm the channel and percentage before modeling a change in order volume. Keep projections separate from recorded sales and let the user edit a team update before saving a snapshot. Connect the existing AI provider through an authorized server adapter. Keep drafts, cancellation, event cursors and pending tools isolated per session. Render weekly comparisons from authorized aggregates with TimeSeriesChart from @kit/metrics/charts and expose the matching ledger in @kit/data-table. Use Citation and EvidencePanel from @kit/agentic with exact versioned passages. Confirm saving a report through Approval, capture the source revisions and allow CSV download of authorized results. Recheck access on every tool, export and report write. Keep model instructions separate from untrusted records.',
  },
  {
    slug: 'neobank',
    highlights: ['approvals', 'money-input', 'data-table'],
    task: 'Approve a supplier payment and check the balance.',
    outcome: 'Payment approved',
    build: 'Separate requesters and reviewers with team roles.',
    name: 'Business banking',
    workspace: 'Aster Studio',
    team: 'Neobank',
    category: 'Finance',
    description:
      'Move money between business accounts, review supplier payments and control team card spending in Meridian’s simulated banking workspace.',
    prompt:
      'Build a business neobank workspace using @kit/metrics/charts for daily balances, UsageMeter from @kit/metrics for team card limits, and @kit/data-table with @kit/filters for a searchable, exportable transaction history. Use @kit/money-input for integer USD cents and ApprovalReview from @kit/approvals for supplier payments. Keep pending payments separate from posted entries. Post both sides of an internal transfer atomically. Enforce reviewer separation, current balances, frozen cards, remaining limits and record versions on the server. Use idempotent requests and reconcile uncertain outcomes against the banking provider before retrying. Use only masked card details and simulated operations in the demo.',
  },
  {
    slug: 'accounting',
    highlights: ['money-input', 'data-table', 'metrics'],
    task: 'Match three bank transactions to balance the books.',
    outcome: 'Books balanced',
    build: 'Use workspace roles to control who can reconcile the books.',
    name: 'Accounting',
    workspace: 'Daybook',
    team: 'Finance',
    category: 'Finance',
    description:
      'Create invoices and bills, record partial payments and reconcile bank transactions. Track overdue balances and compare cash flow with profit and loss.',
    prompt:
      'Build an accounting workspace with @kit/data-table for invoices, supplier bills and bank transactions. Use @kit/filters for saved views, @kit/money-input for USD line rates and payments in integer cents, and @kit/metrics/charts for monthly cash flow. Calculate balances from confirmed allocations. Exclude drafts from outstanding totals. Match or undo a statement allocation without changing cash twice. Preserve an audit trail and use authorized, versioned, idempotent writes with transactional checks on the account, currency, amount and remaining balance. Show profit and loss by issue date for approved entries and cash flow by statement date. Export only the selected reporting period.',
  },
  {
    slug: 'analytics',
    highlights: ['custom-dashboard', 'metrics', 'integration-center'],
    task: 'Rearrange a chart or export high-traffic days.',
    outcome: 'Dashboard task complete',
    build: 'Give each team a private dashboard and gate exports by plan.',
    name: 'Growth dashboard',
    workspace: 'Pulse',
    team: 'Analytics',
    category: 'AI & analytics',
    description:
      'Rearrange charts, filter high-traffic days and export the matching rows with your choice of columns.',
    prompt:
      'Combine @kit/custom-dashboard and @kit/metrics with a shared date range. Use @kit/metrics/charts for traffic by device, trial conversion and daily revenue, @kit/data-table for daily totals, ColumnSelector from @kit/importer for CSV exports and @kit/integration-center for data sources. Share saved @kit/filters views across the daily chart, table and exported rows. Save layouts by revision and authorize reports and exports.',
  },
  {
    slug: 'support',
    highlights: ['inbox', 'editor', 'logic-engine'],
    task: 'Reply to Lena and resolve her ticket.',
    outcome: 'Ticket resolved',
    build: 'Use team permissions to give agents access to the right queues.',
    name: 'Support desk',
    workspace: 'Relay Support',
    team: 'Support',
    category: 'Customer service',
    description:
      'Triage unassigned tickets, test routing rules and assign a suggested owner. Reply to customers and resolve conversations.',
    prompt:
      'Use @kit/inbox for the staff desk, @kit/entity-picker for eligible agents, and @kit/editor for scoped replies. Add a triage queue with @kit/data-table, saved views from @kit/filters and suggested owners from @kit/logic-engine. Require a staff action to assign an eligible owner. Keep drafts per conversation. Connect the team, assigned and resolved queues to the same tickets. Reauthorize messages and assignments on the server.',
  },
  {
    slug: 'clinic',
    highlights: ['calendar', 'entity-picker', 'timeline'],
    task: 'Check in the 11 AM patient and watch the waiting room.',
    outcome: 'Patient checked in',
    build: 'Give each clinic its own team and restrict access by staff role.',
    name: 'Clinic appointments',
    team: 'Healthcare',
    category: 'Scheduling',
    workspace: 'Willow Clinic',
    description:
      'Book and move appointments across three clinicians, check patients in and fill openings from the waitlist.',
    prompt:
      'Build a clinic front desk with ResourceCalendar from @kit/calendar/scheduling and TimeSlotPicker from @kit/calendar/booking. Use the clinic time zone and authoritative availability for each clinician, patient and visit duration. Use @kit/entity-picker for patient selection, @kit/data-table with @kit/filters for appointment and patient views, @kit/metrics for daily counts and @kit/timeline for patient activity. Support registration, waitlisting, booking, rescheduling, cancellation, arrival, start and completion. Validate every transition and recheck clinician and patient conflicts, permissions and versions in the same transaction. Remove a waitlist entry only on successful booking or explicit removal. Restrict records to authorized staff, keep patient data out of analytics and use fictional demo records.',
  },
  {
    slug: 'booking',
    highlights: ['calendar', 'filters', 'properties'],
    task: 'Book a room and see it on the staff calendar.',
    outcome: 'Room booked',
    build:
      'Use team roles to separate guests from staff who manage availability.',
    preview: '#new-booking',
    name: 'Room bookings',
    workspace: 'Harbour Rooms',
    team: 'Scheduling',
    category: 'Scheduling',
    description:
      'Compare room layouts and available times. Book a slot, find reservations by guest or date and manage opening hours.',
    prompt:
      'Build a meeting-room desk with ResourceCalendar, AvailabilityEditor and ScheduleOverrides from @kit/calendar/scheduling, a BookingWidget from @kit/calendar/booking, @kit/metrics for daily utilization and @kit/data-table for reservations. Use @kit/filters for saved reservation views, guest search and date conditions. Show room layouts, capacities, equipment and available slot counts for the selected day. Preserve the date and time zone when switching rooms. Use the same inventory for room comparisons and booking. Implement BookingAdapter against the booking service, check permissions and versions, revalidate each exact slot transactionally, and reconcile reservations by request key. Never infer availability from a gap in the staff calendar.',
  },
  {
    slug: 'pipeline',
    highlights: ['kanban', 'data-table', 'filters'],
    task: 'Move Summit to Won and check the forecast.',
    outcome: 'Deal won',
    build: 'Give each sales team its own deals, contacts and forecast.',
    name: 'Sales pipeline',
    workspace: 'Summit CRM',
    team: 'Sales',
    category: 'Sales & marketing',
    description:
      'Save a view of high-value deals. Move a card or edit the table and see the close calendar and forecast update.',
    prompt:
      'Compose a sales pipeline with @kit/kanban and @kit/data-table over one ordered collection. Use a single @kit/filters query for both views and the stage totals. Use @kit/calendar to inspect closing dates and @kit/metrics for a probability-weighted forecast including won deals. Add personal saved views with @kit/filters and retain the query when switching layouts. Open an @kit/properties inspector from either view. Validate amounts, stage changes, neighbors and record versions on the server.',
  },
  {
    slug: 'studio',
    highlights: ['calendar', 'entity-picker', 'file-manager'],
    task: 'Reassign the creative kickoff to a new crew member.',
    outcome: 'Crew updated',
    build: 'Organize each production around its own team, files and roles.',
    name: 'Production studio',
    workspace: 'Daylight Studio',
    team: 'Creative operations',
    category: 'Scheduling',
    description:
      'Schedule a shoot, assign crew and complete activities in bulk from the run sheet. Edit the brief and review production files.',
    prompt:
      'Build a campaign workspace with @kit/calendar for shoots, @kit/entity-picker for crew assignments, @kit/properties for dates and completion, @kit/document-builder for a creative brief with the launch date merged in, AgentPlan from @kit/agentic for the proposed production tasks and @kit/file-manager for the latest files. Pair the calendar with an @kit/data-table run sheet, @kit/filters saved views and scoped bulk completion. Check record revisions before saving.',
  },
  {
    slug: 'intake',
    highlights: ['forms', 'logic-engine', 'workflow-builder'],
    task: 'Pause the 25-seat rule and compare the routes.',
    outcome: 'Lead routing updated',
    build: 'Route enquiries to the right team and control who edits the rules.',
    name: 'Lead intake',
    workspace: 'Atlas Intake',
    team: 'Operations',
    category: 'Sales & marketing',
    description:
      'Filter leads by team size, inspect the answers behind a proposed route and adjust the rules and follow-up workflow.',
    prompt:
      'Connect @kit/forms to @kit/form-review for versioned enquiries. Combine saved views from @kit/filters with selectable @kit/metrics route totals on @kit/data-table. Use @kit/filters fields and @kit/logic-engine to calculate proposed routes. Keep an editable @kit/workflow-builder draft separate from published follow-up automation. Include @kit/editor and @kit/timeline for the form and review dependencies.',
  },
  {
    slug: 'budgets',
    highlights: ['approvals', 'money-input', 'logic-engine'],
    task: 'Approve the $8,500 request and check the reserve.',
    outcome: 'Request approved',
    build: 'Use team permissions to separate spending requests from approvals.',
    name: 'Budget requests',
    workspace: 'Ledger',
    team: 'Finance',
    category: 'Finance',
    description:
      'Test approval thresholds on pending requests, compare proposed limits and reconcile approved spending with the ledger.',
    prompt:
      'Pair a selectable @kit/data-table queue with ApprovalReview from @kit/approvals. Use @kit/money-input for new requests in USD minor units. Define quarterly USD limits with @kit/properties. Show pending, approved and available amounts. Use @kit/filters for saved request views. Preview reviewer recommendations with @kit/logic-engine while keeping approvals manual. Require a note to decline. Keep reviewed requests and their history accessible. Check the subject version, revision and remaining reserve atomically when recording each idempotent decision.',
  },
  {
    slug: 'account',
    highlights: ['metrics', 'properties', 'timeline'],
    task: 'Add the follow-up, then raise the seat limit to 120.',
    outcome: 'Seat limit updated',
    build: 'Connect team membership and billing to your seat policy.',
    name: 'Customer account',
    workspace: 'Orbit Success',
    team: 'Customer success',
    category: 'Customer service',
    description:
      'Track seat usage and account health. Test renewal rules, schedule a follow-up and record the outcome in account history.',
    prompt:
      'Show a customer record with weekly seat usage, a @kit/metrics UsageMeter and inline renewal, seat limit, health and plan edits using @kit/properties. Combine changes and internal notes in a filterable ActivityTimeline from @kit/timeline. Use Composer from @kit/editor and render validated JSON with @kit/editor/render. Turn @kit/logic-engine renewal recommendations based on @kit/filters fields into explicit follow-up tasks with history. Expose authorized notes in @kit/file-manager. Scope drafts by customer and access revision. Confirm notes by request ID and restrict the activity to authorized staff.',
  },
].map((screen) => ({
  ...screen,
  href: '/screens/' + screen.slug + (screen.preview ?? ''),
  prompt: screen.prompt + ' ' + shared,
  components: pluginIds(screen.prompt + ' ' + shared, plugins).map((id) =>
    catalog.find((c) => c.id === id)!,
  ),
}));
