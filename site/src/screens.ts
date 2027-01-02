import { pluginIds } from '../../previews/explorer/install';
import { catalog, plugins } from './catalog';

const shared =
  'Use a responsive MakerKit team workspace layout with a floating sidebar, breadcrumbs, workspace switching, settings and members. Wire @kit/global-search to page and record navigation, @kit/notification-center to scoped alerts, @kit/properties to settings and @kit/data-table to members.';

export const screens = [
  {
    slug: 'email-marketing',
    name: 'Email marketing',
    workspace: 'Fieldnotes',
    team: 'Marketing',
    description:
      'Build a newsletter, test engagement rules against subscribers and preview the recipients before a simulated send.',
    prompt:
      'Build an email marketing workspace with @kit/metrics and @kit/metrics/charts for delivery and engagement, @kit/data-table for campaigns and subscribers, RichTextEditor from @kit/editor for drafts and RichText from @kit/editor/render for previews. Use @kit/filters for subscriber views and @kit/logic-engine to preview engagement segments before applying them to eligible recipients. Store validated editor JSON per revision. Show the final audience count before sending. Enforce consent and suppressions on the server, queue delivery once per approved campaign revision and retain the original delivery totals.',
  },
  {
    slug: 'client-portal',
    name: 'Client portal',
    workspace: 'Forma Studio',
    team: 'Client services',
    description:
      'Review packaging artwork, request changes and confirm the delivery address before releasing the files for print.',
    prompt:
      'Create a client project portal with ProgressMetric from @kit/metrics for milestones, @kit/approvals for versioned design reviews, @kit/file-manager for shared deliverables and @kit/timeline for project history. Use @kit/data-table and @kit/filters for the handoff checklist, gating final release on approval and the delivery address. Pair Composer from @kit/editor with RichText from @kit/editor/render for feedback. Keep decisions, project progress and activity consistent. Recheck the project membership, file version and client visibility on every read and write. Require a note for changes and reconcile decisions by request ID.',
  },
  {
    slug: 'analytics',
    name: 'Growth dashboard',
    workspace: 'Pulse',
    team: 'Analytics',
    description:
      'Rearrange charts, filter high-traffic days and export the matching rows with your choice of columns.',
    prompt:
      'Combine @kit/custom-dashboard and @kit/metrics with a shared date range. Use @kit/metrics/charts for traffic by device, trial conversion and daily revenue, @kit/data-table for daily totals, ColumnSelector from @kit/importer for CSV exports and @kit/integration-center for data sources. Share saved @kit/filters views across the daily chart, table and exported rows. Save layouts by revision and authorize reports and exports.',
  },
  {
    slug: 'support',
    name: 'Support desk',
    workspace: 'Relay Support',
    team: 'Support',
    description:
      'Triage unassigned tickets, test routing rules and assign a suggested owner. Reply to customers and resolve conversations.',
    prompt:
      'Use @kit/inbox for the staff desk, @kit/entity-picker for eligible agents, and @kit/editor for scoped replies. Add a triage queue with @kit/data-table, saved views from @kit/filters and suggested owners from @kit/logic-engine. Require a staff action to assign an eligible owner. Keep drafts per conversation. Connect the team, assigned and resolved queues to the same tickets. Reauthorize messages and assignments on the server.',
  },
  {
    slug: 'booking',
    preview: '#new-booking',
    name: 'Room bookings',
    workspace: 'Harbour Rooms',
    team: 'Scheduling',
    description:
      'Compare room layouts and available times. Book a slot, find reservations by guest or date and manage opening hours.',
    prompt:
      'Build a meeting-room desk with ResourceCalendar, AvailabilityEditor and ScheduleOverrides from @kit/calendar/scheduling, a BookingWidget from @kit/calendar/booking, @kit/metrics for daily utilization and @kit/data-table for reservations. Use @kit/filters for saved reservation views, guest search and date conditions. Show room layouts, capacities, equipment and available slot counts for the selected day. Preserve the date and time zone when switching rooms. Use the same inventory for room comparisons and booking. Implement BookingAdapter against the booking service, check permissions and versions, revalidate each exact slot transactionally, and reconcile reservations by request key. Never infer availability from a gap in the staff calendar.',
  },
  {
    slug: 'pipeline',
    name: 'Sales pipeline',
    workspace: 'Summit CRM',
    team: 'Sales',
    description:
      'Save a view of high-value deals. Move a card or edit the table and see the close calendar and forecast update.',
    prompt:
      'Compose a sales pipeline with @kit/kanban and @kit/data-table over one ordered collection. Use a single @kit/filters query for both views and the stage totals. Use @kit/calendar to inspect closing dates and @kit/metrics for a probability-weighted forecast including won deals. Add personal saved views with @kit/filters and retain the query when switching layouts. Open an @kit/properties inspector from either view. Validate amounts, stage changes, neighbors and record versions on the server.',
  },
  {
    slug: 'studio',
    name: 'Production studio',
    workspace: 'Daylight Studio',
    team: 'Creative operations',
    description:
      'Schedule a shoot, assign crew and complete activities in bulk from the run sheet. Edit the brief and review production files.',
    prompt:
      'Build a campaign workspace with @kit/calendar for shoots, @kit/entity-picker for crew assignments, @kit/properties for dates and completion, @kit/document-builder for a creative brief with the launch date merged in, AgentPlan from @kit/agentic for the proposed production tasks and @kit/file-manager for the latest files. Pair the calendar with an @kit/data-table run sheet, @kit/filters saved views and scoped bulk completion. Check record revisions before saving.',
  },
  {
    slug: 'intake',
    name: 'Lead intake',
    workspace: 'Atlas Intake',
    team: 'Operations',
    description:
      'Filter leads by team size, inspect the answers behind a proposed route and adjust the rules and follow-up workflow.',
    prompt:
      'Connect @kit/forms to @kit/form-review for versioned enquiries. Combine saved views from @kit/filters with selectable @kit/metrics route totals on @kit/data-table. Use @kit/filters fields and @kit/logic-engine to calculate proposed routes. Keep an editable @kit/workflow-builder draft separate from published follow-up automation. Include @kit/editor and @kit/timeline for the form and review dependencies.',
  },
  {
    slug: 'budgets',
    name: 'Budget requests',
    workspace: 'Ledger',
    team: 'Finance',
    description:
      'Test approval thresholds on pending requests, compare proposed limits and reconcile approved spending with the ledger.',
    prompt:
      'Pair a selectable @kit/data-table queue with ApprovalReview from @kit/approvals. Use @kit/money-input for new requests in USD minor units. Define quarterly USD limits with @kit/properties. Show pending, approved and available amounts. Use @kit/filters for saved request views. Preview reviewer recommendations with @kit/logic-engine while keeping approvals manual. Require a note to decline. Keep reviewed requests and their history accessible. Check the subject version, revision and remaining reserve atomically when recording each idempotent decision.',
  },
  {
    slug: 'account',
    name: 'Customer account',
    workspace: 'Orbit Success',
    team: 'Customer success',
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
