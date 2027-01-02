'use client';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CreditCard,
} from 'lucide-react';
import { useState } from 'react';

import { DataTable, type ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { Button } from '@kit/ui/button';
import { DialogDescription, DialogTitle } from '@kit/ui/dialog';

import { useRecordViews } from '../record-views';
import { balance, usd, type Entry, type Bank } from './bank';

const fields = defineFilters<Entry>([
  { id: 'name', label: 'Counterparty', type: 'text' },
  { id: 'account', label: 'Account', type: 'text' },
  {
    id: 'amount',
    label: 'Amount (USD)',
    type: 'number',
    get: (e) => e.amount / 100,
  },
  {
    id: 'type',
    label: 'Type',
    type: 'select',
    options: ['Deposit', 'Payment', 'Transfer', 'Card'].map((value) => ({
      value,
      label: value,
    })),
  },
]);
export function useActivity(entries: Entry[]) {
  return useRecordViews(entries, fields, {
    scope: 'meridian:alex:activity:1',
    today: '2027-06-30',
    placeholder: 'Search transactions…',
    search: (e) => [e.name, e.type, e.id, e.reference, e.account].join(' '),
    presets: [
      ['All activity'],
      ['Card spend', { field: 'type', operator: 'eq', values: ['Card'] }],
      ['Deposits', { field: 'type', operator: 'eq', values: ['Deposit'] }],
      ['Transfers', { field: 'type', operator: 'eq', values: ['Transfer'] }],
    ],
  });
}

export function exportActivity(entries: Entry[]) {
  const rows = [
    [
      'ID',
      'Date',
      'Transaction',
      'Type',
      'Account',
      'Reference',
      'Amount (USD)',
    ],
    ...entries.map((e) => [
      e.id,
      '2027-06-' + String(e.day).padStart(2, '0'),
      e.name,
      e.type,
      e.account,
      /^[=+@-]/.test(e.reference) ? "'" + e.reference : e.reference,
      (e.amount / 100).toFixed(2),
    ]),
  ];

  const csv = rows
    .map((row) =>
      row.map((value) => '"' + value.replaceAll('"', '""') + '"').join(','),
    )
    .join('\r\n');

  const link = document.createElement('a');
  link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  link.download = 'meridian-transactions.csv';
  link.click();
}

function Party({ entry }: { entry: Entry }) {
  const Icon = {
    Payment: ArrowUpRight,
    Deposit: ArrowDownLeft,
    Transfer: ArrowLeftRight,
    Card: CreditCard,
  }[entry.type];

  const tone = {
    Payment: 'bg-orange-500/10 text-orange-600',
    Deposit: 'bg-emerald-500/10 text-emerald-600',
    Transfer: 'bg-blue-500/10 text-blue-600',
    Card: 'bg-violet-500/10 text-violet-500',
  }[entry.type];

  return (
    <span className="flex min-w-0 items-center gap-2.5 text-start font-medium">
      <span
        className={
          'grid size-8 shrink-0 place-items-center rounded-full ' + tone
        }
      >
        <Icon size={16} />
      </span>
      <span className="truncate">{entry.name}</span>
    </span>
  );
}

function Amount({ entry }: { entry: Entry }) {
  return (
    <span
      className={
        'font-medium whitespace-nowrap tabular-nums ' +
        (entry.amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : '')
      }
    >
      {entry.amount > 0 ? '+' : ''}
      {usd(entry.amount)}
    </span>
  );
}

export function Transactions({
  data,
  open,
  compact = false,
  cardActivity = false,
  empty,
  toolbar,
}: {
  data: Entry[];
  open: (entry: Entry) => void;
  compact?: boolean;
  cardActivity?: boolean;
  empty?: React.ReactNode;
  toolbar?: React.ReactNode;
}) {
  const columns: ColumnDef<Entry>[] = [
    {
      accessorKey: 'name',
      header: 'Transaction',
      size: 195,
      cell: ({ row }) => (
        <button
          className="max-w-full hover:underline"
          onClick={() => open(row.original)}
        >
          <Party entry={row.original} />
        </button>
      ),
    },
    {
      accessorKey: 'day',
      header: 'Date',
      size: 96,
      cell: ({ row }) => 'Jun ' + row.original.day,
    },
    cardActivity
      ? { accessorKey: 'reference', header: 'Team card', size: 152 }
      : { accessorKey: 'type', header: 'Type', size: 102 },
    ...(!compact
      ? [
          { accessorKey: 'account', header: 'Account' },
          { accessorKey: 'reference', header: 'Reference' },
        ]
      : []),
    {
      accessorKey: 'amount',
      header: 'Amount',
      size: 128,
      cell: ({ row }) => <Amount entry={row.original} />,
    },
  ];

  return (
    <DataTable
      caption="Transactions"
      data={data}
      getRowId={(e) => e.id}
      columns={columns}
      toolbar={toolbar}
      controls={!compact}
      pagination={compact ? false : { mode: 'client', initialSize: 10 }}
      onRowClick={open}
      empty={empty}
      renderStackedRow={(entry) => (
        <button
          className="grid w-full min-w-0 gap-2 text-left text-sm"
          onClick={() => open(entry)}
        >
          <span className="flex flex-wrap items-center justify-between gap-2">
            <Party entry={entry} />
            <Amount entry={entry} />
          </span>
          <span className="text-muted-foreground text-xs">
            Jun {entry.day} · {entry.account} ·{' '}
            {cardActivity ? entry.reference : entry.type}
          </span>
        </button>
      )}
    />
  );
}

export function Detail({ entry }: { entry: Entry }) {
  return (
    <>
      <DialogTitle>{entry.name}</DialogTitle>
      <DialogDescription>
        Jun {entry.day}, 2027 · {entry.id}
      </DialogDescription>
      <div className="text-3xl">
        <Amount entry={entry} />
      </div>
      <dl className="[&_dt]:text-muted-foreground grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm [&_dd]:text-end [&_dd]:wrap-anywhere">
        <dt>Status</dt>
        <dd>Completed</dd>
        <dt>Account</dt>
        <dd>{entry.account}</dd>
        <dt>Method</dt>
        <dd>{entry.type}</dd>
        <dt>Reference</dt>
        <dd>{entry.reference || '—'}</dd>
      </dl>
    </>
  );
}

export function Trend({
  bank,
  account,
}: {
  bank: Bank;
  account: string | undefined;
}) {
  const [days, range] = useState(30);
  const current = balance(bank, account);
  const opening = balance(bank, account, 30 - days);
  const change = opening ? ((current - opening) / opening) * 100 : 0;

  const series = Array.from({ length: days }, (_, i) => {
    const day = 31 - days + i;
    return { date: 'Jun ' + day, value: balance(bank, account, day) / 100 };
  });

  const selected = bank.entries.filter(
    (e) =>
      (!account || e.account === account) &&
      e.day > 30 - days &&
      (account || e.type !== 'Transfer'),
  );

  const inflow = selected.reduce((sum, e) => sum + Math.max(0, e.amount), 0);
  const outflow = selected.reduce((sum, e) => sum - Math.min(0, e.amount), 0);

  return (
    <section className="bg-card flex min-w-0 flex-col justify-between gap-3 rounded-2xl border px-5 pt-5 pb-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-muted-foreground text-sm font-medium">
            {account ? account + ' balance' : 'Total balance'}
          </h2>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            {usd(current)}
            {change !== 0 && (
              <span
                className={
                  'ms-2 inline-block rounded-md px-1.5 py-1 align-middle text-xs font-medium tracking-normal ' +
                  (change > 0
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-orange-500/10 text-orange-700 dark:text-orange-400')
                }
              >
                {change > 0 ? '+' : ''}
                {change.toFixed(1)}%
              </span>
            )}
          </p>
        </div>
        <div className="bg-muted flex gap-0.5 rounded-lg p-0.5">
          {[7, 14, 30].map((n) => (
            <Button
              aria-pressed={n === days}
              key={n}
              className="aria-pressed:bg-background aria-pressed:shadow-xs"
              size="xs"
              variant="ghost"
              onClick={() => range(n)}
            >
              {n}D
            </Button>
          ))}
        </div>
      </div>
      <TimeSeriesChart
        label="Daily closing balance"
        height={172}
        data={series}
        x="date"
        type="area"
        series={[
          {
            key: 'value',
            label: 'Balance',
            color: '#3679fa',
            format: { type: 'currency', currency: 'USD' },
          },
        ]}
        valueTick={(n) => '$' + n / 1000 + 'k'}
      />
      <div className="grid grid-cols-2 gap-2 border-t pt-4">
        {[
          {
            name: 'Money in',
            amount: inflow,
            icon: ArrowDownLeft,
            tone: 'bg-emerald-500/10 text-emerald-600',
          },
          {
            name: 'Money out',
            amount: outflow,
            icon: ArrowUpRight,
            tone: 'bg-orange-500/10 text-orange-600',
          },
        ].map(({ name, amount, icon: Icon, tone }) => (
          <div key={name} className="flex min-w-0 items-center gap-2.5">
            <span
              className={
                'hidden size-9 shrink-0 place-items-center rounded-full sm:grid ' +
                tone
              }
            >
              <Icon size={17} />
            </span>
            <div>
              <div className="text-muted-foreground text-xs">{name}</div>
              <p className="font-semibold tracking-tight tabular-nums sm:text-lg">
                {usd(amount)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
