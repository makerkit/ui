# Advanced Data Table

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** TanStack Table (`@tanstack/react-table`) manages columns, row models, sorting, pagination and selection. React and `@kit/ui` render the table controls.

Use this editable React 19 component for lists of business records. Use Kanban for ordering records within stages. Run `npx @makerkit/cli plugins add data-table` at the kit root to install the source in `packages/ui/src/plugins/data-table`.

The host supplies React, React DOM, Tailwind 4 scanning packages, and public @kit/ui/button, @kit/ui/select, @kit/ui/popover and @kit/ui/dialog. The package declares TanStack React Table 8.21.3 directly. Define action and column functions inside a client boundary. Keep one stable, unique string ID per record across pages. Avoid prototype property names and IDs that collide with synthetic group IDs.

Try the full-page [budget requests example](https://ui.makerkit.dev/screens/budgets). Choose a request, compare the limits and confirm a decision. The queue, reserve and decision history update together.

In the [production run sheet](https://ui.makerkit.dev/screens/studio#run-sheet), choose **To do**, select activities and mark them complete together. The schedule and crew totals share those records. The [ticket queue](https://ui.makerkit.dev/screens/support#triage) pairs suggested owners with a per-row assignment action.

The [email marketing example](https://ui.makerkit.dev/screens/email-marketing#audience) lets you filter subscribers and see how audience changes affect draft campaigns.

## Start local

```tsx
'use client';
import { DataTable } from '@kit/data-table';

export default function Customers() {
  return (
    <DataTable
      caption="Customers"
      getRowId={(customer) => customer.id}
      data={[{ id: 'org_1', name: 'Fjord Labs', seats: 12 }]}
      columns={[
        { accessorKey: 'name', header: 'Customer', enableHiding: false },
        {
          accessorKey: 'seats',
          header: 'Seats',
          meta: { makerkit: { numeric: true } },
        },
      ]}
    />
  );
}
```

## Build an editable pipeline

This client example owns the records, validation and search. The revenue aggregate covers all filtered local deals for the owner. Keep cell components stable so a new function identity does not remount an active editor.

```tsx
'use client';
import { useState } from 'react';

import {
  DataTable,
  EditableCell,
  PersonCell,
  ValueCell,
  type ColumnDef,
} from '@kit/data-table';

type Deal = {
  id: string;
  company: string;
  owner: string;
  stage: string;
  amount: number;
};
const deals: Deal[] = [
  {
    id: 'a',
    company: 'Fjord Labs',
    owner: 'Ada Lin',
    stage: 'Lead',
    amount: 18000,
  },
  {
    id: 'b',
    company: 'Northstar',
    owner: 'Ada Lin',
    stage: 'Won',
    amount: 42000,
  },
];

export default function Sales() {
  const [rows, setRows] = useState(deals);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState(false);
  const [columns] = useState<ColumnDef<Deal>[]>(() => [
    { accessorKey: 'company', header: 'Company', enableHiding: false },
    {
      accessorKey: 'owner',
      header: 'Owner',
      cell: (c) => <PersonCell name={c.row.original.owner} />,
    },
    {
      accessorKey: 'stage',
      header: 'Stage',
      cell: ({ row }) => (
        <EditableCell
          label="Stage"
          value={row.original.stage}
          options={['Lead', 'Won']}
          commit={async (stage) => {
            setRows((old) =>
              old.map((r) => (r.id === row.id ? { ...r, stage } : r)),
            );
          }}
        />
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Revenue',
      aggregationFn: 'sum',
      meta: { makerkit: { numeric: true } },
      cell: (c) => (
        <ValueCell
          value={c.getValue()}
          format={{ type: 'currency', currency: 'USD' }}
        />
      ),
      aggregatedCell: (c) => (
        <ValueCell
          value={c.getValue()}
          format={{ type: 'currency', currency: 'USD' }}
        />
      ),
    },
  ]);
  return (
    <DataTable
      data={rows}
      columns={columns}
      caption="Opportunities"
      getRowId={(r) => r.id}
      preferences={{
        key: 'demo.actor.workspace.sales',
        defaults: { columnPinning: { left: ['company'] } },
      }}
      search={search}
      grouping={group ? ['owner'] : []}
      toolbar={
        <>
          <input
            aria-label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button onClick={() => setGroup(!group)}>Group by owner</button>
        </>
      }
      selection={{
        scope: JSON.stringify(['sales', search]),
        label: (r) => r.company,
        renderActions: (picked, clear) => (
          <button
            onClick={() => {
              if (picked.mode === 'ids')
                setRows((old) =>
                  old.map((r) =>
                    picked.ids.includes(r.id)
                      ? { ...r, owner: 'Otis Cole' }
                      : r,
                  ),
                );
              clear();
            }}
          >
            Assign to Otis
          </button>
        ),
      }}
      renderExpandedRow={(r) => (
        <p>
          {r.company} · {r.stage}
        </p>
      )}
    />
  );
}
```

To add Kanban, keep rows and filters above the layout switch. Derive both visible records and lanes from that same source. Apply accepted board moves by record ID, stage and validated neighbor gap. Keep separate display keys. A table sort does not change board rank.

## Navigate server results

```tsx
'use client';
import {
  DataTable,
  type SortingState,
  type BulkSelection,
} from '@kit/data-table';
import { Button } from '@kit/ui/button';

type Account = { id: string; email: string; seats: number; locked: boolean };
export function Directory(props: {
  rows: Account[];
  scope: string;
  eligible: number;
  next?: string;
  pending: boolean;
  sorting: SortingState;
  sort: (next: SortingState) => void;
  review: (scope: string, selection: BulkSelection) => void;
}) {
  return (
    <DataTable
      data={props.rows}
      getRowId={(r) => r.id}
      loading={props.pending}
      columns={[
        { accessorKey: 'email', header: 'Email' },
        { accessorKey: 'seats', header: 'Seats' },
      ]}
      className="rounded-xl border p-3"
      renderDefaultTools={(table, defaults, { stacked, toggleLayout }) => {
        const seats = table.getColumn('seats');
        if (!seats) return defaults;

        return (
          <>
            <Button
              type="button"
              disabled={!seats.getCanSort()}
              onClick={() => seats.toggleSorting(true)}
            >
              Most seats
            </Button>
            {toggleLayout && (
              <Button type="button" onClick={toggleLayout}>
                {stacked ? 'Show table' : 'Show cards'}
              </Button>
            )}
          </>
        );
      }}

      renderStackedRow={(_record, { cells }) => (
        <div className="grid gap-2">
          {cells.map((cell) => (
            <div key={cell.id}>
              {cell.label} · {cell.content}
            </div>
          ))}
        </div>
      )}
      renderPager={({ summary, next }) => (
        <>
          {summary}
          {next}
        </>
      )}
      sorting={props.sorting}
      onSortingChange={props.sort}
      pagination={{
        mode: 'cursor',
        ...(props.next ? { next: props.next } : {}),
      }}
      selection={{
        scope: props.scope,
        matching: true,
        eligibleTotal: props.eligible,
        pending: props.pending,
        canSelect: (r) => !r.locked,
        renderActions: (payload) => (
          <button
            disabled={props.pending}
            onClick={() => props.review(props.scope, payload)}
          >
            Review archive
          </button>
        ),
      }}
    />
  );
}
```

Offset and cursor modes both bypass local sorting, filtering and paging. Supply trusted URL strings or callbacks for each available destination. Set page to a zero-based pageIndex and positive pageSize for an offset list. Supply total and estimated when known or summary for custom copy. Supply onSizeChange to enable server page sizes. Use pageLabels for button text. Each table has independent state. Namespace URL keys, reset cursors when queries change and redirect to the preceding page after deleting the last row. Keep the last successful data during loading and pass error and retry for recoverable failures. Use empty for a first-record action or clear-filters button.

## Replace the toolbar without losing table controls

`toolbar` and `renderTools(table)` add content. Use `renderDefaultTools(table, defaults, layout)` to replace just the built-in tools. Return `undefined` for the defaults, include `defaults` to wrap them, or return `null` to hide them. With `controls={false}` the callback is skipped and sorting and resizing stay disabled.

Use the host Button from `@kit/ui/button`. The table provides `toggleLayout` only in automatic layout on narrow screens. Keep server destinations, authorization scope and controlled sorting on the same table. Consult `getCanSort()` before enabling a custom action. The CRM toolbar example keeps keyboard resizing and scoped selection across pages.

Use `TableSelect.trigger` for a custom filter button such as the Dataset control in **Customers**. It accepts the host SelectTrigger’s Base UI `render` element or function. Forward all props, including children, handlers and ref, to one focusable button.

`className` appends to the root. Style the `data-slot` values `data-table`, `data-table-toolbar`, `data-table-viewport` and `data-table-pager`. Supply `translate(label, count?)` for table controls, accessible names and pager summaries. Return the English label for unknown messages. The table fills placeholders such as `{column}` in `Sort {column}` and formats `{count}` in `{count} records` using `locale` (default `en-US`). The count argument supports plural rules. Explicit `pageLabels` and a server `summary` take precedence.

## Compose stacked records and paging

Use `renderStackedRow(record, row)` for a compact card on narrow screens. The table calls it only for stacked data records. It provides `selected`, `expanded` and the visible `cells` in mobile order, each with its column ID, label and already configured content. Return content for one cell. Selection, details, row actions, group toggles and click handling stay on the table. Return `undefined` for the original layout or `null` to omit just the card body. Target `data-slot="data-table-card"` for styling.

Pass `pageSizes={[12, 24, 48]}` for a server's allowed choices, or `[]` to hide the selector. The menu preserves order and ignores duplicates and invalid sizes. The current size stays visible until the owner changes it. Validate sizes at the endpoint. The **CRM toolbar** example keeps selection across sizes and switches between card and table layouts.

`renderPager(pager, defaults)` wraps or replaces the contents of the labeled navigation. Include `defaults` or arrange the provided `first`, `previous`, `next`, `last`, `summary` and `size` controls. They honor supplied URLs, callbacks and loading. The context includes mode, page, total, estimated and loading. Only client mode supplies `pageCount` and a zero-based `goToPage` command. The command ignores invalid indices and expired renders and is omitted during loading. Return `undefined` for the default pager or `null` to keep paging without showing navigation. Setting `pagination={false}` disables paging and skips this renderer.

## Refine the experience

- Use accessorKey or accessorFn with an explicit id. Supply stable IDs and meta.makerkit.label for rich headers. Set size, minSize, maxSize, enableHiding, enablePinning, enableResizing, enableSorting and sortingFn directly on TanStack columns. Use Shift-click for multiple sorts or the Sort menu. Supply sorting with onSortingChange for controlled order.
- Local search and columnFilters feed TanStack. Compose search, active chips, named views and clear actions in toolbar. The application owns URL serialization, relation options, shared views and backend predicates. Grouping uses accessor IDs. Server mode groups only this page. Label server totals separately in footer.
- Use Columns to search, show, pin, drag or move fields using arrows. Pinned sections take precedence over global order. Resize with pointer or arrow keys on a separator. Enter or double-click resets width. Restore defaults resets the whole view. Pinned offsets suspend when fewer than 120 pixels remain. Below 680 pixels the first visible field by ascending mobilePriority becomes the record title. Use Table to scroll horizontally.
- Scope preferences.key by app, actor, workspace and table. Omit it for memory only. Supply preferences.storage for synchronous getItem/setItem and optional subscribe, or preferences.value with onChange for controlled views. The versioned snapshot holds only presentation. Unknown versions fall back to defaults. Add a new key when repurposing IDs.
- Use selection.pageKey for page-local selection. Omit it for cross-page selection. Change scope for any change to tenant, actor, permission revision, search, filters or eligibility snapshot. Preserve scope for sorting or paging when membership stays the same. Controlled callers must clear their stored value on invalidation. Pass the emitted ScopedSelection back unchanged. Matching requires a stable nonempty scope and no pageKey. Omit eligibleTotal when unknown. Reconcile exclusions and removed records against refreshed results before showing exact counts.
- Snapshot the scoped payload for confirmation. Disable actions and set pending while executing. Show job progress and item failures in the application. Resolve matching against the authorized query on the server, recheck eligibility and versions transactionally, and reuse request IDs on retry. Refresh uncertain outcomes and reconcile by revision. Keep failed IDs available for retry.
- EditableCell uses strings, optional number input, options or renderInput. Choose presentation="popover" to anchor the editor to the cell and keep the row height stable. Built-in controls use a compact panel and custom editors have more room. Mount a searchable list directly in renderInput. The footer confirms a changed draft, and Escape or clicking outside discards it. Inline editing remains the default. Return a validation message or throw from commit to retain a draft. Enter saves and Escape cancels. Pass version and reject stale writes on the server. Resolve only after accepting authoritative results. Disabling or unmounting an editor discards local state. Keep drafts above the table for navigation across pages.
- Use ordinary links with target and rel for record navigation. Use renderRowActions for contextual menus and real keyboard controls. Mark custom interactive wrappers data-interactive to suppress onRowClick. Give each table a caption. Preserve native header semantics and test keyboard and screen reader behavior after customizing.
- Keep data and columns immutable and stable. Page large datasets on the server. Expanded groups can render all their children. Use decimal strings for exact money and minorDigits for integer minor units. Use date-only ISO values for calendar days. Timezone-less ISO instants use UTC. Sanitize application rich text before use.
- Keep business logic outside packages/ui/src/plugins/data-table. Review base, installed and incoming files before updating. Preserve local edits, deleted files and missing bases for manual review. Test changes against the other installed packages.

## Header actions and group labels

In [Field dispatch](https://ui.makerkit.dev/examples/entity-picker-field-dispatch), expand a district to inspect visits, or choose **Plan North** to switch to its shift board. `renderGroupActions` reads the same district key as the disclosure and places the planning button beside it. Keep the records and filters above both layouts.

Keep `ColumnDef.header` noninteractive on sortable columns. Supply `renderHeaderActions={({ column, table }) => ...}` for an independent menu or help button beside the heading. It receives TanStack's header context for visible leaf headers in table layout. The existing sort and resize controls stay independent. The Transactions example opens help for Amount without sorting.

Group on a stable ID and use `renderGroupLabel={({ row }) => owners.get(String(row.groupingValue)) ?? 'Unavailable'}` to display its name. Return undefined to use the raw key or null to omit the label. Keep this label noninteractive. Supply `renderGroupActions(context)` for controls beside the expansion button. A group count includes only data records, even when grouping by several columns. The table blocks sorting changes from custom TanStack controls while loading.

For a textarea or another custom input that uses Enter itself, pass `submitOnEnter={false}` to `EditableCell`. Use its Save button to commit. Escape still cancels. Pass `translate(label)` to localize editor controls and default errors. Set `scopeKey` to the record and access session if IDs can repeat. Switching scope or entering read-only mode discards the draft. Keep the record version separate so an incoming update still produces a stale edit warning.

## Public API

Import from @kit/data-table. The root index is the export list.

| Export                                                                     | Purpose                                                                                |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| DataTable, DataTableProps, ColumnDef, CellContext, Table, TableTranslate   | Generic table, column and callback types. renderTools receives the underlying instance |
| SortingState, ColumnFiltersState, PaginationState, Pagination, Destination | Query controls. Set pagination to false to show all supplied rows                      |
| StackedRow, TablePager                                                     | Context for compact card content and paging controls                                   |
| TableView, Preferences, ViewStorage                                        | Presentation state, defaults and persistence                                           |
| Selection, ScopedSelection, BulkSelection, SelectionState                  | Application selection contract and wire payload                                        |
| selectionReducer, NOTHING_SELECTED, isSelected, toBulkSelection            | Immutable selection updates, membership and serialization                              |
| TableSelect                                                                | Labeled choices using the host Select trigger and portal                               |
| EditableCell, EditProps                                                    | Draft, validation, focus and asynchronous commit                                       |
| ValueCell, ValueFormat, formatValue                                        | Localized number, currency, percent via number options, date, boolean and text         |
| PersonCell, TextCell, CopyCell, StatusCell, LinkCell, ProgressCell         | Avatar, inspection, identifier, optional badge, email or web link and progress         |
