import Expense from './expense';
import Finance from './finance';
import { pipeline } from './index';
import { Lab } from './lab';
import { Task } from './task';
import { Workspace } from './workspace';
export default [
  {
    name: 'Pipeline inspector',
    href: '/properties#deals',
    render: () => (
      <div className="h-full min-w-0 overflow-auto [contain:layout]">
        <Workspace {...pipeline} />
      </div>
    ),
    prompt:
      'Use @kit/properties to edit a deal with @kit/entity-picker relationships. Share app mutations and version checks across ' +
      ('Table' in pipeline ? '@kit/data-table, ' : '') +
      '@kit/filters and @kit/kanban.',
  },
  {
    name: 'Task sidebar',
    href: '/properties#task',
    render: Task,
    prompt:
      'Use compact @kit/properties with status, estimate and multiple assignees via @kit/entity-picker.',
  },
  {
    name: 'Invoice review',
    href: '/properties#invoice',
    render: Finance,
    prompt:
      'Use @kit/properties PropertyForm with MoneyInput, CurrencySelect and a PropertyChanges confirmation dialog. Validate currency precision before saving.',
  },
  {
    name: 'Editing scenarios',
    href: '/properties#playground',
    render: Lab,
    prompt:
      'Add typed @kit/properties editors. Test failures, version conflicts, authorization changes and uncertain outcomes.',
  },
  {
    name: 'Team meal',
    href: '/properties#expense',
    render: Expense,
    prompt:
      'Build a @kit/properties expense editor. Calculate a per-person limit from the visible receipt draft, fill the claim on request, review changes and enforce the limit again on the server.',
  },
];
