'use client';

import { DataTable } from '@kit/data-table';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { Button } from '@kit/ui/button';

import { usd, type monthlyTotals } from './ledger';

const currency = {
  type: 'currency',
  currency: 'USD',
  minor: true,
  precision: 0,
} as const;

export function exportReport(
  data: ReturnType<typeof monthlyTotals>,
  accrual: boolean,
) {
  const csv = [
    accrual
      ? 'Month,Revenue (USD),Expenses (USD),Net profit (USD)'
      : 'Month,Money in (USD),Money out (USD),Net (USD)',
    ...data.map((r) =>
      [
        r.month + ' 2027',
        ...[r.income, r.expenses, r.net].map((n) => (n / 100).toFixed(2)),
      ].join(','),
    ),
  ];

  const link = document.createElement('a');

  link.href =
    'data:text/csv;charset=utf-8,' + encodeURIComponent(csv.join('\r\n'));

  link.download = accrual
    ? 'daybook-profit-and-loss.csv'
    : 'daybook-cash-flow.csv';

  link.click();
}

export function FinancialReport({
  period,
  limit,
  open,
  accrual = false,
}: {
  period: ReturnType<typeof monthlyTotals>;
  limit: (recent: boolean) => void;
  open?: () => void;
  accrual?: boolean;
}) {
  const dashboard = !!open;
  const title = accrual ? 'Profit and loss' : 'Cash flow';
  const income = accrual ? 'Revenue' : 'Money in';
  const expense = accrual ? 'Expenses' : 'Money out';
  const balance = accrual ? 'Net profit' : 'Net cash flow';
  const net = period.reduce((n, r) => n + r.net, 0);

  const chart = (
    <section
      className={'bg-card min-w-0 space-y-3 rounded-xl border p-4 shadow-xs'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold tracking-tight">
          {dashboard ? title : 'Monthly comparison'}
        </h2>
        <div className="bg-muted flex rounded-lg p-0.5">
          {[6, 3].map((n) => (
            <Button
              key={n}
              variant="ghost"
              className="aria-pressed:bg-background h-6 rounded-md px-2 text-xs aria-pressed:shadow-xs"
              aria-pressed={n === period.length}
              onClick={() => limit(n === 3)}
            >
              {n} months
            </Button>
          ))}
        </div>
      </div>
      <TimeSeriesChart
        label={title + ' in USD'}
        data={period}
        x="month"
        height={dashboard ? 175 : 245}
        type="bar"
        series={[
          {
            key: 'income',
            label: income,
            color: '#168be8',
            format: currency,
          },
          {
            key: 'expenses',
            label: expense,
            color: '#f59e52',
            format: currency,
          },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <p className="text-muted-foreground">
          {balance}{' '}
          <strong className="text-foreground ms-1 tabular-nums">
            {usd(net)}
          </strong>
        </p>
        {dashboard && (
          <button
            className="text-primary text-xs font-medium hover:underline"
            onClick={open}
          >
            View report →
          </button>
        )}
      </div>
    </section>
  );

  if (dashboard) return chart;

  return (
    <>
      {chart}
      <DataTable
        caption={title + ' by month'}
        controls={false}
        pagination={false}
        data={period}
        getRowId={(r) => r.month}
        columns={[
          { accessorKey: 'month', header: 'Month', enableSorting: false },
          {
            accessorKey: 'income',
            header: income,
            cell: ({ row }) => usd(row.original.income),
          },
          {
            accessorKey: 'expenses',
            header: expense,
            cell: ({ row }) => usd(row.original.expenses),
          },
          {
            accessorKey: 'net',
            header: balance,
            cell: ({ row }) => usd(row.original.net),
          },
        ]}
      />
      <p className="text-muted-foreground text-xs">
        {accrual
          ? 'Based on approved invoices and bills by issue date, including unpaid balances.'
          : 'Based on statement dates, including unmatched payments.'}{' '}
        June includes activity through June 24.
      </p>
    </>
  );
}
