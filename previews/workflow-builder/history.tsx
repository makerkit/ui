'use client';
import { useState, useMemo } from 'react';

import { DataTable, type ColumnDef, type SortingState } from '@kit/data-table';
import {
  defineFilters,
  useFilters,
  FilterSearch,
  FilterBuilder,
  compileFilters,
  ActiveFilters,
} from '@kit/filters';
import { MetricCard } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';
import {
  NotificationCenter,
  NotificationDeliveryStatus,
  NotificationPreferences,
  type Notice,
} from '@kit/notification-center';
import { ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { WorkflowRunViewer, type WorkflowRun } from '@kit/workflow-builder';

import { registry } from './configuration';
import { crm, purchase, sample, draft, simulate } from './domain';
function fixture(id: string, failure = false, waiting = false): WorkflowRun {
  const snapshot = draft(structuredClone(waiting ? purchase : crm));
  const run = simulate(snapshot, { ...sample, failure });

  return {
    ...run,
    id,
    events: run.events.map((e) => ({
      ...e,
      time: new Date(
        Date.parse(e.time) - (104 - Number(id.slice(-3))) * 86400000,
      ).toISOString(),
    })),
  };
}

function retry(run: WorkflowRun): WorkflowRun {
  const from = run.events.at(-1)!;
  const success = simulate(run.snapshot, { ...sample, decision: 'approved' });

  const events = success.events
    .slice(success.events.findIndex((e) => e.node === from.node))
    .map((e, i) => ({
      ...e,
      id: 'retry-' + e.id,
      time: new Date(Date.parse(from.time) + 1000 * (i + 1)).toISOString(),
      attempt: i ? 1 : 2,
    }));

  return { ...run, status: 'completed', events: [...run.events, ...events] };
}

const initial = [
  fixture('Run 104'),
  fixture('Run 103', true),
  fixture('Run 102', false, true),
  retry(fixture('Run 101', true)),
];

function row(run: WorkflowRun) {
  const events = run.events;
  const latest = events.at(-1);

  const recovered =
    run.status === 'completed' && events.some((e) => e.status === 'failed');

  return {
    id: run.id,
    name: run.snapshot.definition.name,
    trigger: events[0]?.input ?? '',
    start: events[0]!.time,
    status: run.status,
    recovered,
    duration: events.reduce((sum, e) => sum + e.duration, 0),
    attempts: Math.max(...events.map((e) => e.attempt)),
    step:
      run.snapshot.definition.nodes.find((n) => n.id === latest?.node)?.name ??
      '—',
  };
}

type Row = ReturnType<typeof row>;

const fields = defineFilters<Row>([
  {
    id: 'status',
    type: 'select',
    label: 'Status',
    options: ['completed', 'failed', 'waiting'].map((value) => ({
      value,
      label: value,
    })),
  },
  { id: 'start', type: 'dateTime', label: 'Started', zone: 'UTC' },
]);

function statusColor(status: string) {
  if (status === 'failed') return 'text-red-700 dark:text-red-300';
  if (status === 'waiting') return 'text-amber-800 dark:text-amber-300';
  if (status === 'cancelled') return 'text-muted-foreground';
  return 'text-emerald-700 dark:text-emerald-300';
}

function historyColumns(open: (id: string) => void): ColumnDef<Row>[] {
  return [
    {
      accessorKey: 'name',
      header: 'Workflow / Run',
      size: 248,
      cell: ({ row: { original: r } }) => (
        <button
          type="button"
          className="grid max-w-full gap-0.5 text-left hover:underline focus-visible:ring-2"
          onClick={() => open(r.id)}
          aria-label={'Inspect ' + r.id}
          title={r.trigger}
        >
          <strong className="truncate font-medium">{r.name}</strong>
          <span className="text-muted-foreground truncate text-xs">
            {r.id} · {r.trigger}
          </span>
        </button>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 174,
      cell: ({ row: { original: r } }) => (
        <span className={'capitalize ' + statusColor(r.status)}>
          {r.recovered ? 'Recovered' : r.status}
          <span className="text-muted-foreground normal-case">
            {' '}
            · {r.attempts} {r.attempts === 1 ? 'attempt' : 'attempts'}
          </span>
        </span>
      ),
    },
    { accessorKey: 'step', header: 'Last step', size: 208 },
    {
      accessorKey: 'start',
      header: 'Started',
      size: 178,
      cell: ({ row: { original: r } }) => (
        <time title={r.start} dateTime={r.start} suppressHydrationWarning>
          {new Date(r.start).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </time>
      ),
    },
    {
      accessorKey: 'duration',
      header: 'Duration',
      size: 104,
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.duration} ms</span>
      ),
    },
  ];
}

const scopeKey = 'north/ada/access-1';
export function WorkflowRunHistory({ start }: { start?: number }) {
  const [runs, set] = useState(initial);

  const [selected, open] = useState(
    start === undefined ? '' : initial[start]!.id,
  );

  const columns = useMemo(() => historyColumns(open), []);
  const [attention, toggle] = useState(false);
  const [sorting, sort] = useState<SortingState>([]);
  const [page, paginate] = useState({ pageIndex: 0, pageSize: 10 });
  const filters = useFilters({ fields });

  const rows = runs
    .map(row)
    .filter(
      (r) => !attention || r.status === 'failed' || r.status === 'waiting',
    )
    .filter(
      compileFilters(fields, filters.query, {
        now: new Date('2027-01-10'),
        zone: 'UTC',
        search: (item, q) =>
          [item.id, item.name]
            .join(' ')
            .toLowerCase()
            .includes(q.toLowerCase()),
      }),
    );

  const current = runs.find((r) => r.id === selected);

  function update(value: WorkflowRun) {
    set(runs.map((r) => (r.id === value.id ? value : r)));
  }

  if (current)
    return (
      <section className="grid min-w-0 gap-3 p-4">
        <Button variant="outline" onClick={() => open('')}>
          All runs
        </Button>
        <WorkflowRunViewer
          run={current}
          scopeKey={scopeKey}
          registry={registry}
          {...(current.status === 'failed'
            ? {
                retryLabel: 'Retry notification',
                retry: (r) => update(retry(r)),
              }
            : {})}
          {...(current.status === 'waiting'
            ? {
                resume: (r) => update(retry(r)),
                cancel: (r) =>
                  update({
                    ...r,
                    status: 'cancelled',
                    events: [
                      ...r.events,
                      {
                        ...r.events.at(-1)!,
                        status: 'cancelled',
                        id: 'cancel',
                      },
                    ],
                  }),
              }
            : {})}
          timeline={(r) => (
            <ActivityTimeline
              items={r.events.map((e) => ({
                id: e.id,
                kind: 'status' as const,
                from: e.input ?? e.node,
                to: e.status + ' · ' + e.duration + ' ms',
                createdAt: e.time,
              }))}
            />
          )}
        />
      </section>
    );

  const durations = rows.map((r) => r.duration).sort((a, b) => a - b);
  const mid = Math.floor(durations.length / 2);

  const median = durations.length
    ? (durations[mid]! + durations[Math.floor((durations.length - 1) / 2)]!) / 2
    : 0;

  const points = Array.from(
    new Set(rows.map((r) => r.start.slice(0, 10))),
    (date) => ({
      date,
      count: rows.filter((r) => r.start.startsWith(date)).length,
    }),
  );

  return (
    <section className="grid min-w-0 gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSearch filters={filters} />
        <Button
          size="sm"
          variant={attention ? 'default' : 'outline'}
          aria-pressed={attention}
          onClick={() => toggle(!attention)}
        >
          Needs attention
        </Button>
        <FilterBuilder filters={filters} />
        <ActiveFilters filters={filters} />
      </div>
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        sorting={sorting}
        onSortingChange={sort}
        pagination={{ mode: 'client', value: page, onChange: paginate }}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Runs" value={rows.length} />
        <MetricCard
          label="Failed"
          value={rows.filter((r) => r.status === 'failed').length}
        />
        <MetricCard
          label="Success rate"
          value={
            (100 * rows.filter((r) => r.status === 'completed').length) /
            (rows.length || 1)
          }
          format={(v) => Math.round(Number(v)) + '%'}
        />
        <MetricCard label="Median (ms)" value={median} />
      </div>
      {new Set(points.map((p) => p.count)).size > 1 && (
        <TimeSeriesChart
          label="Runs over time"
          data={points}
          x={(r) => r.date}
          series={[{ label: 'Runs', key: 'count' }]}
        />
      )}
    </section>
  );
}
export function Inbox() {
  const [enabled, set] = useState(true);

  const [items, update] = useState<Notice[]>([
    {
      id: '1',
      title: 'Run 103 needs attention',
      body: 'Delivery unavailable. Review this attempt.',
      topic: 'workflow',
      createdAt: '2027-01-10T10:00:00Z',
      readAt: null,
    },
  ]);

  return (
    <main className="mx-auto grid max-w-xl gap-6 p-5">
      <NotificationCenter
        scopeKey={scopeKey}
        items={items}
        count={items.filter((n) => !n.readAt).length}
        now="2027-01-10T10:05:00Z"
        slots={() => ({
          leading: (
            <NotificationDeliveryStatus
              delivery={{ status: 'failed', attempts: 1 }}
            />
          ),
        })}
        read={{
          write: async (n) => {
            update(
              items.map((i) =>
                i.id === n.id ? { ...i, readAt: '2027-01-10T10:05:00Z' } : i,
              ),
            );

            return 'confirmed';
          },
          refresh: async () => {},
        }}
      />
      <NotificationPreferences
        scopeKey={scopeKey}
        topics={[
          {
            id: 'workflow',
            label: 'Workflow failures',
            defaults: { email: true },
            preferences: { email: enabled },
          },
        ]}
        channels={[{ id: 'email', label: 'Email' }]}
        save={{
          write: async (edits) => {
            set(edits[0]!.enabled);
            return 'confirmed';
          },
          refresh: async () => {},
        }}
      />
    </main>
  );
}
