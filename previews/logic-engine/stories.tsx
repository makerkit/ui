import Expenses from './expenses';
import Routing from './index';
import Renewals from './renewals';
import Support from './support';

const setup =
  ' Use LogicEngine from @kit/logic-engine and defineFilters from @kit/filters. Use compileLogic from @kit/logic-engine/model on the server with authorized fields and outcomes. Keep drafts scoped to the workspace and revision. Test overlapping rules, a paused rule and fallback. Do not run actions while previewing.';
export default [
  {
    name: 'Lead routing',
    render: Routing,
    prompt: 'Build lead routing by budget and seat count.' + setup,
  },
  {
    name: 'Support triage',
    render: Support,
    prompt:
      'Route tickets to incident response for outages or blocked priority customers. Otherwise route payment failures to billing. Test nested AND and OR groups.' +
      setup,
  },
  {
    name: 'Expense approvals',
    render: Expenses,
    prompt:
      'Route expense claims for review. Require receipts from $75 and finance review from $1,000. Use decimal USD strings. Test both boundaries and recheck attachments on the server before routing.' +
      setup,
  },
  {
    name: 'Renewal outreach',
    render: Renewals,
    prompt:
      'Plan renewal calls for low usage in the next 30 days and reminders in the next seven. Supply a fixed clock and an explicit workspace time zone. Test the date boundaries and deduplicate any scheduled outreach.' +
      setup,
  },
];
