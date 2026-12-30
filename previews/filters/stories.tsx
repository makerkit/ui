import { Customers } from './customers';
import { Lab } from './lab';
import Minimal from './minimal';
import { Projects } from './projects';
import { Sales } from './sales';

export default [
  {
    name: 'Deals',
    Example: Sales,
    prompt: `Build a sales pipeline with DataTable from @kit/data-table, KanbanBoard from @kit/kanban and SavedViews, ViewSwitcher and useFilters from @kit/filters. Keep a single query and collection above both layouts. Include editable values, stage and owner, pinned company, grouping, totals and personal saved views. Keep filters and edits when switching layouts. Validate URL state and scope saved views to the workspace and user.

Keep AiSearch optional through the SavedViews searchAction slot. Only enable it with an application-supplied onSearch callback. Preview editable conditions before applying. Keep model calls on the server and preserve ordinary search.`,
  },
  {
    name: 'Customers',
    Example: Customers,
    prompt:
      'Use SavedViews and Picker from @kit/filters with DataTable from @kit/data-table for a server-paged customer directory. Serialize and validate the filter query, apply it before pagination, cancel stale searches and handle save conflicts. Scope bulk selection to the current query and distinguish this page from all matching customers.',
  },
  {
    name: 'Projects',
    Example: Projects,
    prompt:
      'Combine SavedViews and defineFilters from @kit/filters with KanbanBoard from @kit/kanban. Filter tasks by owner, priority and status. Keep the board and counts synchronized when edits move tasks out of view. Persist authorized moves with revision checks and roll back rejected changes.',
  },
  {
    name: 'Standalone',
    Example: Minimal,
    prompt:
      'Add search and editable filters to a small directory using only @kit/filters. Define typed fields with defineFilters, share useFilters across FilterSearch, FilterBuilder and ActiveFilters, then apply compileFilters to the complete authorized local list. Keep the existing list layout and add a clear action.',
  },
  {
    name: 'Filter lab',
    Example: Lab,
    prompt:
      'Use FilterBuilder, ActiveFilters and SavedViews from @kit/filters to support a large field catalog. Add searchable values with cancellation, pagination and retry. Respect flat-only query limits where required. Flag unavailable saved fields without silently broadening results. Test slow responses and invalid saved views.',
  },
].map(({ name, Example, prompt }) => ({
  name,
  prompt,
  render: () => (
    <div className="p-5">
      <Example />
    </div>
  ),
}));
