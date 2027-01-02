'use client';

import type { ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';

import { useRecordViews } from '../record-views';
import { today, usd, dateLabel, type Row, type Kind } from './ledger';

const tones: Record<string, string> = {
  Overdue: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  Paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  Draft: 'bg-muted text-muted-foreground',
  'Part paid': 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
  'Awaiting payment': 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
};

const fields = defineFilters<Row>([
  { id: 'contact', label: 'Contact', type: 'text' },
  { id: 'due', label: 'Due date', type: 'date' },
  {
    id: 'balance',
    label: 'Balance (USD)',
    type: 'number',
    get: (row) => row.balance / 100,
  },
  {
    id: 'status',
    label: 'Status',
    type: 'select',
    options: Object.keys(tones).map((value) => ({ value, label: value })),
  },
]);

export function useList(rows: Row[], kind: Kind) {
  return useRecordViews(
    rows.filter((r) => r.kind === kind),
    fields,
    {
      scope: 'daybook:alex:1:' + kind,
      today,
      placeholder: 'Search ' + kind.toLowerCase() + 's…',
      search: (row) =>
        [row.contact, row.id, ...row.lines.map((l) => l.description)].join(' '),
      presets: [
        ['All ' + kind.toLowerCase() + 's'],
        ...['Overdue', 'Paid', 'Draft'].map(
          (
            s,
          ): [string, { field: string; operator: 'eq'; values: string[] }] => [
            s,
            { field: 'status', operator: 'eq', values: [s] },
          ],
        ),
      ],
    },
  );
}

export function columns(inspect: (id: string) => void): ColumnDef<Row>[] {
  return [
    {
      accessorKey: 'id',
      header: 'Reference',
      size: 120,
      cell: ({ row }) => (
        <button
          className="text-primary font-medium hover:underline"
          onClick={() => inspect(row.original.id)}
        >
          {row.original.id}
        </button>
      ),
    },
    {
      accessorKey: 'contact',
      header: 'Contact',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.contact}</span>
      ),
    },
    {
      accessorKey: 'due',
      header: 'Due date',
      size: 110,
      cell: ({ row }) => dateLabel(row.original.due),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span
          className={
            'inline-flex rounded-full px-2 py-1 text-xs font-medium ' +
            tones[row.original.status]
          }
        >
          {row.original.status}
        </span>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Total',
      size: 122,
      cell: ({ row }) => usd(row.original.amount),
    },
    {
      accessorKey: 'balance',
      header: 'Due',
      size: 122,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {row.original.draft ? '—' : usd(row.original.balance)}
        </span>
      ),
    },
  ];
}
