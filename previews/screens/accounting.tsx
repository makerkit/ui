'use client';

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  CheckCheck,
  Download,
  FileText,
  BookOpen,
  Landmark,
  LayoutDashboard,
  Plus,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { useEffect, useReducer, useState } from 'react';

import { DataTable } from '@kit/data-table';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent } from '@kit/ui/dialog';

import { Detail, NewEntry } from './accounting/forms';
import {
  dateLabel,
  monthlyTotals,
  nextId,
  opening,
  post,
  project,
  sampleBooks,
  usd,
  type Kind,
  type Row,
} from './accounting/ledger';
import { useList, columns } from './accounting/register';
import { FinancialReport, exportReport } from './accounting/report';
import { completeDemo } from './demo-completion';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const card = 'bg-card min-w-0 rounded-xl border shadow-xs';
const openEntry = (row: Row) => !row.draft && row.balance > 0;

export default function Accounting(props: WorkspaceOptions) {
  const [books, dispatch] = useReducer(post, undefined, sampleBooks);
  const [creating, create] = useState<Kind>();
  const [current, inspect] = useState<string>();
  const [recent, limit] = useState(false);
  const [matched, showMatched] = useState(false);
  const [tab, choose] = useState<Kind>('Invoice');
  const rows = project(books);
  const selected = rows.find((r) => r.id === current);
  const invoices = useList(rows, 'Invoice');
  const bills = useList(rows, 'Bill');

  const unsettled = rows
    .filter(openEntry)
    .sort((a, b) => a.due.localeCompare(b.due));

  const feed = books.payments.map((p) => ({
    ...p,
    entry: rows.find((row) => row.id === p.reference)!,
  }));

  const pending = feed.filter((p) => !p.matched);
  const balanced = pending.length === 0;
  const recentMatches = feed.filter((p) => p.reconciledHere);

  const active = balanced ? recentMatches : pending;
  const activeLabel = balanced ? 'Just matched' : 'To reconcile';
  const transactions = matched ? feed.filter((p) => p.matched) : active;

  useEffect(() => {
    if (balanced) completeDemo();
  }, [balanced]);

  const { pages, page, go } = useSection([
    ['Dashboard', LayoutDashboard],
    ['Invoices', FileText],
    ['Bills', ReceiptText],
    ['Bank accounts', Landmark, pending.length],
    ['Cash flow', ChartNoAxesCombined],
    ['Profit and loss', BookOpen],
  ]);

  const list = page === 'Invoices' ? invoices : bills;
  const bank = opening + feed.reduce((n, p) => n + p.amount, 0);
  const recorded = bank - pending.reduce((n, p) => n + p.amount, 0);
  const accrual = page === 'Profit and loss';

  const data = monthlyTotals(
    accrual
      ? rows
          .filter((r) => !r.draft)
          .map((r) => ({
            date: r.issued,
            amount: r.kind === 'Invoice' ? r.amount : -r.amount,
          }))
      : books.payments,
  );

  const period = recent ? data.slice(-3) : data;

  const dashboard = page === 'Dashboard';
  const banking = page === 'Bank accounts';

  function add(kind: Kind) {
    create(kind);
    inspect(undefined);
  }

  function summary(kind: Kind) {
    const items = unsettled.filter((row) => row.kind === kind);
    const balance = items.reduce((sum, row) => sum + row.balance, 0);

    const late = items
      .filter((row) => row.status === 'Overdue')
      .reduce((sum, row) => sum + row.balance, 0);

    const sales = kind === 'Invoice';
    const Icon = sales ? ArrowDownLeft : ArrowUpRight;

    return (
      <button
        onClick={() => go(kind + 's')}
        className={
          card +
          ' hover:border-primary/60 flex flex-col justify-between gap-3 p-4 text-start'
        }
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <span
            className={
              'grid size-8 place-items-center rounded-lg ' +
              (sales
                ? 'bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'bg-orange-500/10 text-orange-600 dark:text-orange-300')
            }
          >
            <Icon size={17} />
          </span>
          {sales ? 'Invoices owed to you' : 'Bills to pay'}
          <ArrowRight size={15} className="text-muted-foreground ms-auto" />
        </span>
        <span className="block text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
          {usd(balance)}
        </span>
        <span className="bg-muted flex h-1.5 overflow-hidden rounded-full">
          <span
            className="bg-rose-400"
            style={{ width: (balance ? (late * 100) / balance : 0) + '%' }}
          />
          {!!balance && (
            <span
              className={sales ? 'flex-1 bg-teal-500' : 'flex-1 bg-orange-400'}
            />
          )}
        </span>
        <span className="text-muted-foreground flex flex-wrap items-center justify-between gap-1 text-xs">
          <span>{items.length} open</span>
          <span className={late ? 'text-rose-600 dark:text-rose-400' : ''}>
            {usd(late)} overdue
          </span>
        </span>
      </button>
    );
  }

  const checking = (
    <button
      className={
        card +
        ' hover:border-primary/60 flex flex-col justify-between gap-3 p-4 text-start'
      }
      onClick={() => {
        showMatched(false);
        go('Bank accounts');
      }}
    >
      <span className="flex w-full items-center gap-2 text-sm font-medium">
        <span className="grid size-8 place-items-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
          <Landmark size={17} />
        </span>
        Business checking{' '}
        <span className="text-muted-foreground ms-auto text-xs">•• 4328</span>
      </span>
      <span className="text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
        {usd(bank)}
      </span>
      <span className="text-muted-foreground flex w-full flex-wrap justify-between gap-1 text-xs">
        Balance in Daybook{' '}
        <span className="text-foreground font-medium tabular-nums">
          {usd(recorded)}
        </span>
      </span>
      <span
        className={
          'flex items-center justify-center gap-1.5 text-xs font-medium ' +
          (dashboard && !balanced
            ? 'bg-primary text-primary-foreground rounded-lg px-3 py-2'
            : 'text-primary')
        }
      >
        <CheckCheck size={15} />
        {pending.length
          ? 'Reconcile ' +
            pending.length +
            (pending.length === 1 ? ' item' : ' items')
          : 'All transactions matched'}
      </span>
    </button>
  );

  return (
    <Workspace
      {...props}
      name="Daybook"
      pages={pages}
      page={page}
      go={go}
      logo={
        <span className="grid size-6 place-items-center rounded-lg bg-sky-600 text-white">
          <Wallet size={15} />
        </span>
      }
      records={{
        label: 'Invoices and bills',
        items: rows.map((r) => ({ id: r.id, title: r.contact + ' · ' + r.id })),
        open: inspect,
      }}
      notifications={[
        [
          'Bank accounts',
          'Bank feed updated',
          'Review the latest checking account transactions.',
        ],
        [
          'Invoices',
          'Invoice review',
          'Check outstanding balances and due dates.',
        ],
      ]}
    >
      <div className="@container mx-auto max-w-7xl space-y-4 px-3 pt-2 pb-10 sm:px-5">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {dashboard ? 'Business overview' : page}
            </h1>
            <p className="text-muted-foreground mt-1 text-xs">
              June 24, 2027 · USD
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(dashboard || page === 'Bills') && (
              <Button
                variant={dashboard ? 'outline' : 'default'}
                onClick={() => add('Bill')}
              >
                <Plus />
                New bill
              </Button>
            )}
            {(dashboard || page === 'Invoices') && (
              <Button
                variant={dashboard && !balanced ? 'outline' : 'default'}
                onClick={() => add('Invoice')}
              >
                <Plus />
                New invoice
              </Button>
            )}
            {(page === 'Cash flow' || accrual) && (
              <Button onClick={() => exportReport(period, accrual)}>
                <Download />
                Export CSV
              </Button>
            )}
          </div>
        </header>
        {dashboard && (
          <>
            <div className="grid gap-4 @2xl:grid-cols-3">
              {checking}
              {summary('Invoice')}
              {summary('Bill')}
            </div>
            <div className="grid gap-4 @3xl:grid-cols-[1.6fr_1fr]">
              <FinancialReport
                period={period}
                limit={limit}
                open={() => go('Cash flow')}
              />
              <section className={card + ' flex flex-col p-4'}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold tracking-tight">
                    Bank reconciliation
                  </h2>
                  <span className="bg-primary/10 text-primary rounded-full px-2 py-1 text-xs font-medium">
                    {pending.length}
                  </span>
                </div>
                <p className="text-muted-foreground mt-1 text-xs">
                  Suggested matches · Checking
                </p>
                <div className="my-2 flex-1 divide-y">
                  {pending.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      className="hover:bg-muted/50 flex w-full flex-wrap items-center gap-2 py-3.5 text-start text-sm"
                      onClick={() => inspect(p.reference)}
                    >
                      <span
                        className={
                          'grid size-9 place-items-center rounded-full text-xs font-semibold ' +
                          (p.amount > 0
                            ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300')
                        }
                      >
                        {p.entry.contact.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {p.entry.contact}
                        <span className="text-muted-foreground block text-xs font-normal">
                          {p.reference} · {dateLabel(p.date)}
                        </span>
                      </span>
                      <span
                        className={
                          'font-medium tabular-nums ' +
                          (p.amount > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : '')
                        }
                      >
                        {p.amount > 0 && '+'}
                        {usd(p.amount)}
                      </span>
                    </button>
                  ))}
                  {!pending.length && (
                    <ScreenEmpty
                      icon={CheckCheck}
                      title="All transactions matched"
                    />
                  )}
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    showMatched(!pending.length);
                    go('Bank accounts');
                  }}
                >
                  {pending.length
                    ? 'Reconcile transactions'
                    : 'View transactions'}
                  <ArrowRight />
                </Button>
              </section>
            </div>
            <section className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold tracking-tight">Outstanding</h2>
                <div className="flex gap-1">
                  {(['Invoice', 'Bill'] as const).map((kind) => (
                    <Button
                      key={kind}
                      size="sm"
                      aria-pressed={tab === kind}
                      variant={tab === kind ? 'secondary' : 'ghost'}
                      onClick={() => choose(kind)}
                    >
                      {kind}s
                    </Button>
                  ))}
                </div>
              </div>
              <DataTable
                caption={'Outstanding ' + tab.toLowerCase() + 's'}
                controls={false}
                pagination={false}
                data={unsettled.filter((r) => r.kind === tab)}
                getRowId={(r) => r.id}
                columns={columns(inspect)}
                onRowClick={(r) => inspect(r.id)}
                empty={
                  <ScreenEmpty
                    icon={CheckCheck}
                    title="All caught up"
                    description={
                      'There are no outstanding ' + tab.toLowerCase() + 's.'
                    }
                    action={{
                      label: 'New ' + tab.toLowerCase(),
                      onClick: () => add(tab),
                    }}
                  />
                }
              />
            </section>
          </>
        )}
        {(page === 'Invoices' || page === 'Bills') && (
          <DataTable
            caption={page}
            toolbar={list.toolbar}
            empty={list.empty(page.toLowerCase())}
            data={list.rows}
            getRowId={(r) => r.id}
            columns={columns(inspect)}
            onRowClick={(r) => inspect(r.id)}
            pagination={{ mode: 'client', initialSize: 10 }}
          />
        )}
        {banking && (
          <>
            <div className="grid gap-4 @xl:grid-cols-[1fr_1.5fr]">
              <div className="hidden @xl:grid [&>button]:w-full">
                {checking}
              </div>
              <div className={card + ' flex flex-col justify-center gap-1 p-4'}>
                <h2 className="font-medium">Statement difference</h2>
                <strong className="text-2xl tracking-tight">
                  {usd(bank - recorded)}
                </strong>
                <div role="status" className="text-sm">
                  {balanced ? (
                    <span className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCheck size={16} />
                      Books balanced · {recentMatches.length} transactions
                      matched
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Match each payment to its invoice or bill. The bank
                      balance already includes these payments.
                    </span>
                  )}
                </div>
                <span className="text-muted-foreground text-xs @xl:hidden">
                  Bank {usd(bank)} · Daybook {usd(recorded)}
                </span>
              </div>
            </div>
            <DataTable
              key={matched ? 'all' : activeLabel}
              caption="Bank transactions"
              data={transactions}
              layout="auto"
              pagination={false}
              getRowId={(p) => p.id}
              toolbar={
                <div className="flex gap-1">
                  {[false, true].map((v) => (
                    <Button
                      key={String(v)}
                      variant={matched === v ? 'secondary' : 'ghost'}
                      size="sm"
                      aria-pressed={matched === v}
                      onClick={() => showMatched(v)}
                    >
                      {v ? 'Reconciled' : activeLabel}
                    </Button>
                  ))}
                </div>
              }
              empty={
                <ScreenEmpty
                  icon={Landmark}
                  title={
                    matched
                      ? 'No reconciled transactions'
                      : 'All transactions matched'
                  }
                  action={{
                    label: matched ? 'View transactions' : 'View reconciled',
                    onClick: () => showMatched(!matched),
                  }}
                />
              }
              renderStackedRow={(_, row) => (
                <div className="grid grid-cols-2 items-center gap-1 text-xs">
                  {row.cells.map(({ id, content, label }) => (
                    <span key={id} className="even:text-end">
                      <span className="sr-only">{label} </span>
                      {content}
                    </span>
                  ))}
                </div>
              )}
              columns={[
                {
                  accessorKey: 'date',
                  size: 90,
                  header: 'Date',
                  cell: ({ row }) => dateLabel(row.original.date),
                },
                { accessorKey: 'id', header: 'Statement', size: 125 },
                {
                  id: 'contact',
                  header: 'Contact',
                  accessorFn: (p) => p.entry.contact,
                },
                {
                  accessorKey: 'reference',
                  size: 125,
                  header: 'Document',
                  cell: ({ row }) => (
                    <button
                      className="text-primary hover:underline"
                      onClick={() => inspect(row.original.reference)}
                    >
                      {row.original.reference}
                    </button>
                  ),
                },
                {
                  accessorKey: 'amount',
                  size: 130,
                  header: 'Amount',
                  cell: ({ row }) => usd(row.original.amount),
                },
                {
                  id: 'action',
                  header: 'Reconciliation',
                  cell: ({ row: { original: p } }) => (
                    <Button
                      size="sm"
                      variant={p.matched ? 'outline' : 'default'}
                      onClick={() => {
                        showMatched(false);

                        dispatch({
                          type: 'match',
                          id: p.id,
                          matched: !p.matched,
                        });
                      }}
                    >
                      {p.matched ? 'Undo match' : 'Match'}
                    </Button>
                  ),
                },
              ]}
            />
          </>
        )}
        {(page === 'Cash flow' || accrual) && (
          <FinancialReport period={period} limit={limit} accrual={accrual} />
        )}
      </div>
      <Dialog
        open={!!creating || !!selected}
        onOpenChange={(open) => {
          if (!open) {
            create(undefined);
            inspect(undefined);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          {creating && (
            <NewEntry
              kind={creating}
              id={nextId(creating, books.entries)}
              submit={(entry) => {
                dispatch({ type: 'create', entry });
                create(undefined);

                if (entry.kind === 'Invoice') invoices.reset();
                else bills.reset();

                go(entry.kind + 's');
                inspect(entry.id);
              }}
            />
          )}
          {selected && (
            <Detail
              key={selected.id + '/' + selected.paid}
              row={selected}
              dispatch={dispatch}
            />
          )}
        </DialogContent>
      </Dialog>
    </Workspace>
  );
}
