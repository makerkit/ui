import { Pipeline } from './crm';
import Minimal from './minimal';
import { Ledger, Accounts, Lab, CrmToolbar } from './operations';

export default [
  {
    name: 'Deals',
    Example: Pipeline,
    prompt:
      'Use DataTable and TableSelect from @kit/data-table for a sales pipeline. Add text search, stage and owner dropdowns, a high-value toggle and Clear. Keep these quick filters and grouping in app state. Share the filtered records with a KanbanBoard from @kit/kanban when switching to the board. Keep this workflow independent of saved views.',
  },
  {
    name: 'Transactions',
    Example: Ledger,
    prompt:
      'Build a transaction ledger with DataTable from @kit/data-table. Format currencies, dates and statuses consistently. Support sorting, pagination, selection of eligible transactions and expandable details. Keep amounts precise and guard bulk actions against stale selection.',
  },
  {
    name: 'Customers',
    Example: Accounts,
    prompt:
      'Build a server-paged customer directory with DataTable from @kit/data-table. Use stable row IDs, server totals and scoped bulk selection. Protect read-only records, distinguish the current page from all matching rows and provide a retry action for failed requests.',
  },
  {
    name: 'CRM toolbar',
    Example: CrmToolbar,
    prompt:
      'Use DataTable from @kit/data-table with renderDefaultTools to replace the default menus with CRM sort and layout actions. Keep sortable headers, keyboard resize, narrow layout switching, offset destinations and selection scoped to the authorized query. Sort before pagination on the server.',
  },
  {
    name: 'Scenarios',
    Example: Lab,
    prompt:
      'Use DataTable from @kit/data-table to harden an existing list. Cover empty, loading, failed and read-only states, long values, dense rows and narrow layouts. Add regression tests for retry, keyboard navigation and overflow using test fixtures.',
  },
  {
    name: 'Minimal',
    Example: Minimal,
    prompt:
      'Render a minimal DataTable from @kit/data-table for a small collection. Pass typed data, columns with accessorKey and a stable getRowId. Set controls and pagination to false. Preserve the existing page layout and avoid adding extra actions.',
  },
].map(({ name, Example, prompt }) => ({
  name,
  prompt,
  render: () => (
    <div className="p-4">
      <Example />
    </div>
  ),
}));
