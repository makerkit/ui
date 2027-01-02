'use client';

import {
  BookOpen,
  FilePlus2,
  ArrowLeft,
  BriefcaseBusiness,
  GitBranch,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';

import { ApprovalReview } from '@kit/approvals';
import { DataTable, type ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { MoneyInput } from '@kit/money-input';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import { initial, request, type Request } from './budgets/requests';
import { BudgetSummary, sum, usd } from './budgets/summary';
import { useDecisionRules } from './decision-rules';
import { completeDemo } from './demo-completion';
import { useRecordViews } from './record-views';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const budgetFields = defineFilters<Request>([
  { id: 'title', label: 'Budget', type: 'text' },
  { id: 'requester', label: 'Requester', type: 'text' },
  { id: 'increase', label: 'Increase (USD)', type: 'number' },
  {
    id: 'approved',
    label: 'Approved',
    type: 'boolean',
    get: (r) => r.decision === 'approved',
  },
]);

const routing = {
  fields: budgetFields.slice(0, 3),
  outcomes: ['Team lead', 'Finance', 'Executive'].map((value) => ({
    value,
    label: value,
  })),
};

const statusColors = {
  pending: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
  approved: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  declined: 'bg-rose-500/10 text-rose-800 dark:text-rose-300',
};

const getId = (row: Request) => row.id;
const views = ['All', 'Pending', 'Reviewed'] as const;

export default function Budgets(props: WorkspaceOptions) {
  const [requests, save] = useState(initial);
  const [view, setView] = useState<(typeof views)[number]>('All');
  const [selected, select] = useState(initial[0]!.id);
  const [reading, read] = useState(false);

  const routingRules = useDecisionRules(
    requests.filter((r) => !r.decision),
    routing,
    {
      version: 1,
      fallback: 'Team lead',
      rules: [
        {
          id: 'high',
          name: 'Large allocation',
          enabled: true,
          outcome: 'Executive',
          when: {
            match: 'all',
            rules: [{ field: 'increase', operator: 'gte', values: ['7500'] }],
          },
        },
        {
          id: 'finance',
          name: 'Finance sign-off',
          enabled: true,
          outcome: 'Finance',
          when: {
            match: 'all',
            rules: [{ field: 'increase', operator: 'gte', values: ['2000'] }],
          },
        },
      ],
    },
    (r) => r.title,
  );

  const ledger = useRecordViews(
    requests.filter((r) => r.decision === 'approved'),
    budgetFields,
    {
      scope: 'ledger:alex:posted:1',
      placeholder: 'Search allocations…',
      search: (r) => r.title + ' ' + r.requester,
      presets: [
        ['All allocations'],
        ['Over $2k', { field: 'increase', operator: 'gt', values: ['2000'] }],
      ],
    },
  );

  const queue = useRecordViews(requests, budgetFields, {
    scope: 'ledger:alex:requests:1',
    placeholder: 'Search budgets…',
    search: (r) => r.title + ' ' + r.requester,
    presets: [
      ['All amounts'],
      ['Over $5k', { field: 'increase', operator: 'gt', values: ['5000'] }],
    ],
  });

  const rows = queue.rows.filter(
    (r) => view === 'All' || (view === 'Pending' ? !r.decision : !!r.decision),
  );

  const current = rows.find((r) => r.id === selected) ?? rows[0];
  const pending = requests.filter((r) => !r.decision);
  const allocations = requests.filter((r) => r.decision === 'approved');
  const approved = sum(allocations);
  const reserve = 40000;

  const nav = useSection([
    ['Requests', Wallet, pending.length],
    ['New request', FilePlus2],
    ['Ledger', BookOpen],
    ['Review policy', GitBranch],
  ]);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number | null>(null);

  const [reason, setReason] = useState('');
  const available = reserve - approved - sum(pending);
  const allocation = (amount ?? 0) / 100;

  const valid =
    allocation > 0 && Number.isInteger(allocation) && allocation <= available;

  function review(row: Request) {
    if (nav.page !== 'Requests') setView('All');
    if (!queue.rows.some((r) => r.id === row.id)) queue.reset();
    nav.go('Requests');
    select(row.id);
    read(true);

    if (window.matchMedia('(max-width: 1023px)').matches)
      requestAnimationFrame(() =>
        document
          .getElementById('budget-summary')
          ?.scrollIntoView({ block: 'start' }),
      );
  }

  const columns: ColumnDef<Request>[] = [
    {
      accessorKey: 'title',
      header: 'Request',
      size: 240,
      cell: ({ row: { original: r } }) => (
        <button
          className="flex items-center gap-3 py-1 text-start hover:underline"
          aria-current={current?.id === r.id}
          onClick={() => review(r)}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal-500/10 text-xs text-teal-800 dark:text-teal-300">
            {r.requester
              .split(' ')
              .map((s) => s[0])
              .join('')}
          </span>
          <span>
            <span className="block font-medium">{r.title}</span>
            <span className="text-muted-foreground text-xs">
              {r.requester} · {r.id}
              {!r.decision && ' · ' + routingRules.decide(r)}
            </span>
          </span>
        </button>
      ),
    },
    {
      accessorKey: 'increase',
      header: 'Increase',
      size: 110,
      meta: { makerkit: { numeric: true } },
      cell: ({ row }) => '+' + usd(row.original.increase),
    },
    {
      id: 'status',
      accessorFn: (r) => r.decisionLabel ?? 'Pending',
      header: 'Status',
      size: 125,
      cell: ({ row: { original: r } }) => (
        <span
          className={
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
            statusColors[r.decision ?? 'pending']
          }
        >
          {r.decisionLabel ?? 'Pending'}
        </span>
      ),
    },
  ];

  return (
    <Workspace
      {...props}
      {...nav}
      name="Ledger"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-teal-700 text-white">
          <Wallet size={15} />
        </span>
      }
      notifications={[
        [
          'Requests',
          'New budget requests',
          'Review this quarter’s pending increases.',
        ],
        ['Ledger', 'Approvals posted', 'Check your available reserve.'],
      ]}
      records={{
        label: 'Budgets',
        items: requests.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.requester,
        })),
        open: (id) => {
          setView('All');
          review(requests.find((r) => r.id === id)!);
        },
      }}
    >
      <div className="mx-auto max-w-[1440px] space-y-3 px-3 pb-6 sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {nav.page === 'Requests' ? 'Budget requests' : nav.page}
          </h1>
          <span className="text-muted-foreground ms-auto hidden items-center gap-2 text-sm sm:flex">
            <BriefcaseBusiness size={16} />
            Finance · Q2
          </span>
          {nav.page !== 'New request' && (
            <Button
              className="ms-auto sm:ms-1"
              variant="outline"
              onClick={() => nav.go('New request')}
            >
              <FilePlus2 />
              New request
            </Button>
          )}
        </div>
        <BudgetSummary
          pending={pending}
          approved={allocations}
          reserve={reserve}
          reading={nav.page === 'Requests' && reading && !!current}
        />
        {nav.page === 'New request' && (
          <form
            className="grid max-w-4xl gap-5 rounded-xl border p-5 text-sm lg:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();

              if (!title.trim() || !valid) return;

              const created = request(
                'FIN-' + (197 + requests.length),
                title.trim(),
                'Alex Morgan',
                0,
                allocation,
                reason.trim() || 'New allocation for this quarter.',
              );

              save([created, ...requests]);
              setTitle('');
              setAmount(null);
              setReason('');
              setView('All');
              review(created);
            }}
          >
            <label className="grid gap-2">
              Budget name
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <div className="grid gap-2">
              Allocation (USD)
              <MoneyInput
                label="Allocation"
                currency="USD"
                value={amount}
                onValueChange={setAmount}
                required
              />
            </div>
            <label className="grid gap-2">
              Business case (optional)
              <Textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="What will this allocation cover?"
              />
            </label>
            <section
              className="bg-muted/50 space-y-3 rounded-xl p-4"
              aria-label="Request preview"
            >
              <div className="flex justify-between">
                <span>After pending requests</span>
                <strong>{usd(available)}</strong>
              </div>
              <div className="flex justify-between">
                <span>New allocation</span>
                <span>{usd(allocation)}</span>
              </div>
              <div
                className="flex justify-between border-t pt-3"
                aria-live="polite"
              >
                <span>Remaining if approved</span>
                <strong>{usd(available - allocation)}</strong>
              </div>
              <p
                className={
                  amount && !valid
                    ? 'text-destructive'
                    : 'text-muted-foreground'
                }
              >
                Enter whole dollars up to {usd(available)}.
              </p>
            </section>
            <Button type="submit" disabled={!title.trim() || !valid}>
              Submit request
            </Button>
          </form>
        )}
        {nav.page === 'Review policy' && (
          <>
            <p className="text-muted-foreground text-sm">
              Recommend a reviewer for each pending request. Applying a policy
              keeps all spending decisions with the reviewer.
            </p>
            {routingRules.editor}
          </>
        )}
        {nav.page === 'Ledger' && (
          <DataTable
            caption="Approved allocations"
            toolbar={ledger.toolbar}
            empty={
              allocations.length ? (
                ledger.empty('allocations')
              ) : (
                <ScreenEmpty
                  icon={BookOpen}
                  title="No allocations yet"
                  description="Approved requests will appear in the ledger."
                  action={{
                    label: 'Review requests',
                    onClick: () => nav.go('Requests'),
                  }}
                />
              )
            }
            data={ledger.rows.toSorted(
              (a, b) => Number(b.id === selected) - Number(a.id === selected),
            )}
            rowProps={(row) => ({
              className: selected === row.id ? 'bg-teal-500/10' : '',
            })}
            renderTools={() => (
              <span className="text-sm font-medium">
                {usd(sum(ledger.rows))} allocated
              </span>
            )}
            columns={columns}
            getRowId={getId}
            layout="auto"
            pagination={false}
          />
        )}
        {nav.page === 'Requests' && (
          <div
            className={
              current
                ? 'grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(23rem,1fr)]'
                : 'flex grow flex-col'
            }
          >
            <div
              className={
                current
                  ? 'min-w-0 space-y-3 ' + (reading ? 'hidden lg:block' : '')
                  : 'flex grow flex-col gap-3'
              }
            >
              <div
                role="group"
                aria-label="Request status"
                className="flex gap-1"
              >
                {views.map((name) => (
                  <Button
                    key={name}
                    size="sm"
                    variant={view === name ? 'default' : 'ghost'}
                    aria-pressed={view === name}
                    onClick={() => {
                      setView(name);
                      read(false);
                    }}
                  >
                    {name}
                  </Button>
                ))}
              </div>
              <DataTable
                caption="Budget requests"
                className="bg-card"
                toolbar={queue.toolbar}
                data={rows}
                columns={columns}
                getRowId={getId}
                pagination={false}
                layout="auto"
                empty={queue.empty('requests', () => {
                  queue.reset();
                  setView('All');
                })}
                rowProps={(row) => ({
                  className:
                    current?.id === row.id
                      ? 'bg-teal-500/10 cursor-pointer'
                      : 'cursor-pointer',
                })}
                onRowClick={review}
                renderStackedRow={(_, row) => (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {row.cells.map((cell) => (
                      <div
                        key={cell.id}
                        className={
                          cell.id === 'title'
                            ? 'w-full sm:me-auto sm:w-auto'
                            : ''
                        }
                      >
                        {cell.content}
                      </div>
                    ))}
                  </div>
                )}
              />
            </div>
            {current && (
              <div
                className={
                  'min-w-0 space-y-2 ' + (reading ? '' : 'hidden lg:block')
                }
              >
                <Button
                  className="lg:hidden"
                  size="sm"
                  variant="outline"
                  onClick={() => read(false)}
                >
                  <ArrowLeft />
                  All requests
                </Button>
                <ApprovalReview
                  className="[&>div:first-child]:gap-2! [&>div:first-child]:p-3!"
                  renderContext={(r) =>
                    r.decision === 'approved' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!ledger.rows.some((row) => row.id === r.id))
                            ledger.reset();

                          select(r.id);
                          nav.go('Ledger');
                        }}
                      >
                        <BookOpen />
                        View ledger entry
                      </Button>
                    ) : (
                      !r.decision && (
                        <div className="grid gap-1 text-sm">
                          <div className="text-muted-foreground flex items-center justify-between gap-1 text-xs">
                            <span>
                              Reviewer · {routingRules.decide(current)}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                routingRules.choose(r.id);
                                nav.go('Review policy');
                              }}
                            >
                              <GitBranch /> Test policy
                            </Button>
                          </div>
                          <div className="flex items-center justify-between gap-1 rounded-lg bg-teal-500/10 px-2.5 py-1.5">
                            Reserve after approval
                            <strong className="font-semibold tabular-nums">
                              {usd(reserve - approved - current.increase)}
                            </strong>
                          </div>
                        </div>
                      )
                    )
                  }
                  scopeKey="studio:finance:1"
                  item={current}
                  onDecide={async (write) => {
                    if (
                      current.decision ||
                      current.id !== write.approvalId ||
                      current.revision !== write.expectedRevision ||
                      current.subjectVersion !== write.subjectVersion
                    )
                      return 'stale';

                    const decisionLabel =
                      write.decision === 'approved' ? 'Approved' : 'Declined';

                    const revision = current.revision + 1;

                    save(
                      requests.map((r) =>
                        r.id === current.id
                          ? {
                              ...r,
                              decision: write.decision,
                              decisionLabel,
                              revision,
                              history: [
                                ...r.history,
                                {
                                  actor: 'You',
                                  label: decisionLabel,
                                  time: 'Just now',
                                  revision,
                                  note: write.note,
                                },
                              ],
                            }
                          : r,
                      ),
                    );

                    if (write.decision === 'approved') completeDemo();
                    setView('All');
                    select(current.id);
                    return 'applied';
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </Workspace>
  );
}
