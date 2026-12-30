import { useState, useRef } from 'react';

import { TableSelect } from '@kit/data-table';
import {
  DataTable,
  CopyCell,
  ValueCell,
  PersonCell,
  StatusCell,
  LinkCell,
  EditableCell,
  TextCell,
  type ColumnDef,
  type SortingState,
  type BulkSelection,
  type ScopedSelection,
} from '@kit/data-table';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { pick } from '../kanban-preview/fixtures';
import { customer, type Account } from './accounts';
import { field, customers } from './crm';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const numeric = { makerkit: { numeric: true } };

const transactions = Array.from({ length: 94 }, (_, n) => {
  const orderStatus = () => {
    if (n % 9 === 4) return 'Pending';

    if (n % 13 === 5) return 'Failed';

    return 'Paid';
  };

  const settlementStatus = () => {
    if (n % 9 === 4) return 'In transit';

    if (n % 13 === 5) return 'Held';

    return 'Settled';
  };

  return {
    id: 'TRX-' + (89264 - n),
    customer: pick(customers, n).title,
    description: pick(
      ['Subscription', 'Service credit', 'Consulting', 'Seat expansion'],
      n,
    ),
    amount: pick([149, -32, 1800, 320, 289, 49, 675, 2500, 95], n) + (n % 7),
    currency: 'USD',
    status: orderStatus(),
    method: pick(
      ['Visa • 4821', 'ACH debit', 'Amex • 9320', 'Bank transfer'],
      n,
    ),
    date: '2026-12-' + String(28 - Math.floor(n / 4)).padStart(2, '0'),
    settlement: settlementStatus(),
  };
});

type Payment = (typeof transactions)[number];

const ledgerColumns: ColumnDef<Payment>[] = [
  {
    accessorKey: 'id',
    header: 'Transaction',
    size: 145,
    cell: (c) => <CopyCell value={c.row.original.id} />,
  },
  { accessorKey: 'customer', header: 'Customer', size: 164 },
  { accessorKey: 'description', header: 'Category', size: 148 },
  {
    accessorKey: 'amount',
    header: 'Amount',
    meta: numeric,
    aggregationFn: 'sum',
    aggregatedCell: (c) => usd.format(c.getValue<number>()),
    cell: (c) => (
      <strong className="font-medium">
        {usd.format(c.row.original.amount)}
      </strong>
    ),
    size: 120,
  },
  { accessorKey: 'currency', header: 'Currency', size: 92 },
  {
    accessorKey: 'status',
    header: 'Payment',
    size: 116,
    cell: (c) => (
      <StatusCell
        badge
        dot={
          c.row.original.status === 'Paid' ? 'bg-emerald-500' : 'bg-amber-500'
        }
      >
        {c.row.original.status}
      </StatusCell>
    ),
  },
  { accessorKey: 'method', header: 'Method', size: 144 },
  {
    accessorKey: 'date',
    header: 'Date',
    cell: (c) => <ValueCell value={c.getValue()} format={{ type: 'date' }} />,
    size: 132,
  },
  { accessorKey: 'settlement', header: 'Settlement', size: 122 },
];
export function Ledger() {
  const [query, setQuery] = useState<{
    sorting: SortingState;
    after: string;
    date: string;
  }>({
    sorting: [],
    after: '',
    date: '',
  });

  const [pending, setPending] = useState(false);
  const [group, setGroup] = useState(false);
  const version = useRef(0);

  function load(next: typeof query) {
    const request = ++version.current;
    setPending(true);

    setTimeout(() => {
      if (request === version.current) {
        setQuery(next);
        setPending(false);
      }
    }, 500);
  }

  const records = transactions
    .filter((t) => t.date >= query.date)
    .sort((a, b) => {
      for (const { id, desc } of query.sorting) {
        const x = a[id as keyof Payment],
          y = b[id as keyof Payment];

        if (x !== y) return (x < y ? -1 : 1) * (desc ? -1 : 1);
      }

      return 0;
    });

  const start = records.findIndex((t) => t.id === query.after) + 1;
  const data = records.slice(start, start + 25);

  const total = records.reduce(
    (v, t) => v + (t.status === 'Paid' ? t.amount : 0),
    0,
  );

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Transactions
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            December 2026 · USD ledger
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">
            Paid across filtered results
          </p>
          <strong className="text-2xl font-semibold tabular-nums">
            {usd.format(total)}
          </strong>
        </div>
      </header>
      <DataTable
        data={data}
        columns={ledgerColumns}
        getRowId={(r) => r.id}
        caption="Transactions"
        renderHeaderActions={({ column }) =>
          column.id === 'amount' ? (
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="About amounts"
                className="hover:bg-muted-foreground/15 size-5 shrink-0 rounded-full border"
              >
                ?
              </PopoverTrigger>
              <PopoverContent aria-label="About amounts">
                Amounts are in USD. Service credits reduce the total.
              </PopoverContent>
            </Popover>
          ) : null
        }
        renderGroupLabel={({ row }) => (
          <span className="text-primary">{String(row.groupingValue)}</span>
        )}
        preferences={{
          defaults: { density: 'compact', columnPinning: { left: ['id'] } },
        }}
        loading={pending}
        sorting={query.sorting}
        onSortingChange={(sorting) => load({ ...query, sorting, after: '' })}
        toolbar={
          <>
            <label className="text-xs">
              From{' '}
              <input
                type="date"
                className={field}
                value={query.date}
                onChange={(e) =>
                  load({ ...query, date: e.target.value, after: '' })
                }
              />
            </label>
            <Button size="sm" variant="outline" onClick={() => load(query)}>
              Refresh
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setGroup(!group)}
            >
              {group ? 'Ungroup' : 'Category totals · this page'}
            </Button>
          </>
        }
        grouping={group ? ['description'] : []}
        pagination={{
          mode: 'cursor',
          ...(start
            ? {
                previous: () =>
                  load({ ...query, after: records[start - 26]?.id ?? '' }),
              }
            : {}),
          ...(start + 25 < records.length
            ? { next: () => load({ ...query, after: data[24]!.id }) }
            : {}),
        }}
        renderExpandedRow={(r) => (
          <div id={r.id}>
            Receipt {r.id} · {r.customer} · {r.method} · {r.settlement}
          </div>
        )}
        renderRowActions={(r) => (
          <a
            className="text-xs underline"
            href={'data:text/plain,' + encodeURIComponent(JSON.stringify(r))}
            download={r.id + '.txt'}
          >
            Export
          </a>
        )}
      />
    </>
  );
}
export const accountColumns: ColumnDef<Account>[] = [
  {
    accessorKey: 'name',
    header: 'Customer',
    size: 178,
    cell: (c) => <PersonCell name={c.row.original.name} />,
  },
  {
    accessorKey: 'email',
    header: 'Email',
    size: 236,
    cell: (c) => <LinkCell email value={c.row.original.email} />,
  },
  { accessorKey: 'workspace', header: 'Workspace' },
  { accessorKey: 'plan', header: 'Plan', size: 115 },
  { accessorKey: 'seats', header: 'Seats', meta: numeric, size: 84 },
  {
    accessorKey: 'revenue',
    header: 'MRR',
    meta: numeric,
    size: 116,
    cell: (c) => usd.format(c.row.original.revenue),
  },
  {
    accessorKey: 'status',
    header: 'Account',
    size: 132,
    cell: (c) => (
      <StatusCell
        dot={
          c.row.original.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'
        }
      >
        {c.row.original.status}
      </StatusCell>
    ),
  },
  { accessorKey: 'last', header: 'Last active', size: 127 },
  {
    accessorKey: 'created',
    header: 'Created',
    size: 128,
    cell: (c) => <ValueCell value={c.getValue()} format={{ type: 'date' }} />,
  },
];
const crmColumns = accountColumns
  .filter((column) => column.header !== 'Last active')
  .map((column) => ({ ...column, enableMultiSort: false }));

// Simulate an offset endpoint. Sorting happens over the complete fixture before slicing.
const directory = Array.from({ length: 72 }, (_, i) => customer(i));
export function CrmToolbar() {
  const [index, go] = useState(0);
  const [sorting, sort] = useState<SortingState>([]);
  const [trial, filter] = useState(false);
  const [pageSize, resize] = useState(12);
  const records = directory.filter((r) => !trial || r.status === 'Trial');
  const order = sorting[0];

  if (order) {
    const key = order.id as keyof Account;

    records.sort((a, b) => {
      const left = a[key];
      const right = b[key];

      const delta =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), 'en');

      return order.desc ? -delta : delta;
    });
  }

  return (
    <>
      <h1 className="mb-4 text-xl font-semibold tracking-tight">
        Customer directory
      </h1>
      <DataTable
        caption="CRM customers"
        className="rounded-xl border p-3"
        data={records.slice(index * pageSize, (index + 1) * pageSize)}
        columns={crmColumns}
        getRowId={(row) => row.id}
        toolbar={
          <Button
            type="button"
            variant={trial ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={trial}
            onClick={() => {
              filter(!trial);
              go(0);
            }}
          >
            Trials only
          </Button>
        }
        sorting={sorting}
        onSortingChange={(next) => {
          sort(next);
          go(0);
        }}
        renderDefaultTools={(table, _defaults, { stacked, toggleLayout }) => {
          const seats = table.getColumn('seats')!;

          return (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!seats.getCanSort()}
                aria-pressed={seats.getIsSorted() === 'desc'}
                onClick={() =>
                  seats.getIsSorted() === 'desc'
                    ? table.resetSorting()
                    : seats.toggleSorting(true)
                }
              >
                Most seats
              </Button>
              {toggleLayout && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={toggleLayout}
                >
                  {stacked ? 'Show table' : 'Show cards'}
                </Button>
              )}
            </>
          );
        }}
        pagination={{
          mode: 'offset',
          total: records.length,
          page: { pageIndex: index, pageSize },
          onSizeChange: (size) => {
            go(0);
            resize(size);
          },
          ...(index > 0 ? { previous: () => go(index - 1) } : {}),
          ...((index + 1) * pageSize < records.length
            ? { next: () => go(index + 1) }
            : {}),
        }}
        pageSizes={[12, 24, 48]}
        renderPager={({ summary, size, previous, next }) => (
          <>
            {summary}
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {previous}
              {size}
              {next}
            </div>
          </>
        )}
        renderStackedRow={(account, { cells, selected }) => {
          const field = (id: string) =>
            cells.find((item) => item.id === id)?.content;

          return (
            <div className="grid min-w-0 gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                {field('name')}
                {field('status')}
              </div>
              {field('email')}
              <p className="text-muted-foreground text-xs">
                {account.plan} · {account.seats} seats
                {selected && ' · Selected'}
              </p>
            </div>
          );
        }}
        selection={{
          scope: JSON.stringify(['demo', 'sales', 'agent', 'access-1', trial]),
          label: (row) => row.email,
        }}
      />
    </>
  );
}

export function Accounts() {
  const [total, setTotal] = useState(12500);
  const [index, go] = useState(0);
  const [size, resize] = useState(50);
  const [selection, select] = useState<ScopedSelection>();
  const [confirm, setConfirm] = useState<BulkSelection>();
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState('');
  const [failure, fail] = useState(false);
  const [removed, setRemoved] = useState<BulkSelection[]>([]);

  const page = Array.from(
    { length: Math.min(size, total - index * size) },
    (_, i) => customer(i + index * size),
  ).map((row) => {
    if (row.status === 'Protected') return row;

    const archived = removed.some((batch) =>
      batch.mode === 'ids'
        ? batch.ids.includes(row.id)
        : !batch.except.includes(row.id),
    );

    return archived ? { ...row, status: 'Archived' } : row;
  });

  const last = Math.ceil(total / size) - 1;

  async function run(payload: BulkSelection) {
    setConfirm(undefined);

    for (const n of [10, 45, 80, 100]) {
      setProgress(n);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    const missed =
      payload.mode === 'matching'
        ? ['6', '12'].filter((id) => !payload.except.includes(id))
        : [];

    setRemoved([
      ...removed,
      payload.mode === 'matching'
        ? { mode: 'matching', except: [...payload.except, ...missed] }
        : payload,
    ]);

    setResult(
      missed.length
        ? 'Partial failure. Locked accounts skipped: ' +
            missed.length +
            '. Results refreshed.'
        : 'Archive complete. Results refreshed.',
    );

    setProgress(0);
    select(undefined);
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
      <p className="text-muted-foreground mt-1 mb-6 text-sm">
        Workspace directory · Protected accounts are read-only
      </p>
      {progress > 0 && (
        <label>
          Archiving <progress max={100} value={progress} /> {progress}%
        </label>
      )}
      {result && (
        <p role="status" className="bg-muted mb-3 rounded-md p-3">
          {result}
        </p>
      )}
      <DataTable
        data={failure ? [] : page}
        columns={accountColumns}
        getRowId={(r) => r.id}
        caption="Customer accounts"
        error={failure && 'Could not load customers'}
        retry={() => fail(false)}
        toolbar={
          <>
            <TableSelect
              label="Dataset"
              trigger={(props) => <button {...props} data-source="customers" />}
              disabled={!!progress}
              value={String(total)}
              options={[
                { value: '12500', label: '12,500 customers' },
                { value: '100000', label: '100,000 customers' },
                { value: '0', label: 'Empty workspace' },
              ]}
              onChange={(value) => {
                setTotal(Number(value));
                go(0);
                select(undefined);
                setRemoved([]);
                setResult('');
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!!progress}
              onClick={() => fail(true)}
            >
              Simulate outage
            </Button>
          </>
        }
        pagination={{
          mode: 'offset',
          total,
          page: { pageIndex: index, pageSize: size },
          onSizeChange: (n) => {
            go(0);
            resize(n);
          },
          ...(index > 0
            ? { first: () => go(0), previous: () => go(index - 1) }
            : {}),
          ...(index < last
            ? { next: () => go(index + 1), last: () => go(last) }
            : {}),
        }}
        selection={{
          scope: 'directory/' + total,
          matching: true,
          ...(!removed.length
            ? { eligibleTotal: total - Math.floor(total / 250) }
            : {}),
          canSelect: (r) => r.status !== 'Protected' && r.status !== 'Archived',
          pending: !!progress || failure,
          value: selection ?? null,
          onChange: select,
          renderActions: (payload) => (
            <Button
              size="sm"
              disabled={!!progress || failure}
              onClick={() => setConfirm(payload)}
            >
              Archive
            </Button>
          ),
        }}
      />
      <Dialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Archive selected customers?</DialogTitle>
          <p>Eligible accounts will lose access to their workspace.</p>
          <Button
            variant="destructive"
            onClick={() => confirm && void run(confirm)}
          >
            Confirm archive
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
function LabEditor({
  row,
}: {
  row: { original: Account & { revision?: number; mode?: string } };
}) {
  const [value, save] = useState(row.original.workspace);
  const multiline = row.original.mode === 'Multiline edit';

  return (
    <EditableCell
      label="Company"
      readOnly={row.original.mode === 'Read only'}
      scopeKey={row.original.id}
      submitOnEnter={!multiline}
      {...(multiline && {
        renderInput: (draft, change) => (
          <textarea
            aria-label="Company"
            className="w-full rounded border p-1"
            value={draft}
            onChange={(event) => change(event.target.value)}
          />
        ),
      })}
      value={value}
      version={row.original.revision ?? 0}
      commit={async (text) => {
        await new Promise((resolve) => setTimeout(resolve, 850));

        if (row.original.mode === 'Rejected edit')
          throw Error('Name already taken');

        save(text);
      }}
    />
  );
}
export function Lab() {
  const [mode, change] = useState('50 × 10');

  const [version, bump] = useState(0);
  const [search, find] = useState('');
  let count;

  if (mode === '500 custom') {
    count = 500;
  } else if (mode === '100 × 20') {
    count = 100;
  } else {
    count = 50;
  }

  const data = Array.from(
    { length: ['Empty', 'Loading', 'Error'].includes(mode) ? 0 : count },
    (_, i) => ({ ...customer(i), revision: version, mode }),
  );

  const columnCount = () => {
    if (mode === 'Many columns') return 80;

    if (count === 100) return 20;

    return 10;
  };

  const columns: ColumnDef<Account>[] = Array.from(
    {
      length: columnCount(),
    },
    (_, i) => ({
      id: 'field' + i,
      header: 'Field ' + (i + 1),
      accessorFn: (r) => r.workspace,
      cell:
        i === 0
          ? LabEditor
          : (ctx) => {
              if (mode === 'Long content') {
                return (
                  <TextCell value={'International operations '.repeat(12)} />
                );
              }

              if (mode === 'Missing') return '—';

              return <PersonCell name={ctx.row.original.workspace} />;
            },
    }),
  );

  return (
    <div
      dir={mode === 'RTL' ? 'rtl' : 'ltr'}
      className={mode === 'Narrow' ? 'max-w-sm' : ''}
    >
      <h1 className="mb-4 text-xl font-semibold">Scenarios</h1>
      <TableSelect
        label="Scenario"
        className="mb-4"
        value={mode}
        onChange={(value) => {
          change(value);
          find('');
        }}
        options={[
          '50 × 10',
          '100 × 20',
          '500 custom',
          'Many columns',
          'Loading',
          'Empty',
          'Error',
          'Failed refresh',
          'Rejected edit',
          'Stale edit',
          'Multiline edit',
          'Read only',
          'Long content',
          'Missing',
          'Narrow',
          'RTL',
        ]}
      />
      {mode === 'Stale edit' && (
        <button onClick={() => bump(version + 1)}>
          Simulate newer revision
        </button>
      )}
      <DataTable
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        pagination={false}
        loading={mode === 'Loading'}
        error={
          mode.includes('Error') || mode === 'Failed refresh'
            ? 'Connection interrupted'
            : null
        }
        retry={() => change('50 × 10')}
        toolbar={
          <input
            className={field}
            aria-label="Filter"
            placeholder="Filter companies"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        }
        search={search}
      />
    </div>
  );
}
