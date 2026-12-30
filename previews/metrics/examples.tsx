'use client';
import {
  ArrowUp,
  ArrowDown,
  Ellipsis,
  EyeOff,
  MoveHorizontal,
  FoldHorizontal,
  Layers,
  Orbit,
  Mountain,
  Box,
  Asterisk,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';

import { Agenda } from '@kit/calendar';
import {
  MetricGroup,
  MetricCard,
  MetricTable,
  Leaderboard,
  UsageMeter,
  ProgressMetric,
  MetricDelta,
} from '@kit/metrics';
import {
  TimeSeriesChart,
  DistributionChart,
  ComparisonChart,
  ComposedChart,
  ScatterChart,
  Heatmap,
  RadialMetric,
  Sparkline,
  FunnelChart,
} from '@kit/metrics/charts';
import {
  DashboardGrid,
  DashboardWidget,
  MetricSelector,
  DimensionSelector,
  ChartToolbar,
} from '@kit/metrics/dashboard';
import {
  ratio,
  comparisonRange,
  fromInternal,
  formatBucket,
  readLayout,
  moveWidget,
  addDays,
  type Placement,
} from '@kit/metrics/model';
import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@kit/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@kit/ui/tabs';

import { Weekly } from './builder';
import { deals, measure, within, money, pct, period } from './sales';
import { Header, Dates } from './shared';

const plans = ['Starter', 'Growth', 'Scale'];
// Scale contracts include additional seats billed at $15 each per month.
const teams = new Map([
  [
    2,
    {
      label: 'Atelier Studio',
      seats: 36,
      mark: Layers,
      color:
        'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
    },
  ],
  [
    5,
    {
      label: 'Orbit Labs',
      seats: 24,
      mark: Orbit,
      color:
        'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
    },
  ],
  [
    11,
    {
      label: 'Fjord',
      seats: 12,
      mark: Mountain,
      color: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
    },
  ],
  [
    14,
    {
      label: 'Boxwood',
      seats: 8,
      mark: Box,
      color: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    },
  ],
  [
    17,
    {
      label: 'Juniper',
      seats: 4,
      mark: Asterisk,
      color: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
    },
  ],
]);

const accounts = Array.from({ length: 105 }, (_, i) => {
  const team = teams.get(i);

  return {
    id: String(i),
    label: team?.label ?? 'Account ' + String(i + 1),
    team,
    plan: plans[i % 3]!,
    price: [4900, 12900, 32900][i % 3]! + (team?.seats ?? 0) * 1500,
    start: Math.floor(i / 9),
    end: i % 8 === 0 || i === 82 ? Math.floor(i / 9) + 2 : 99,
    setup: 19900,
  };
});

const months = Array.from({ length: 12 }, (_, i) => {
  const active = accounts.filter((c) => c.start <= i && c.end > i);
  const added = active.filter((c) => c.start === i);
  const cancelled = accounts.filter((c) => c.end === i);
  const mrr = active.reduce((n, c) => n + c.price, 0);
  const fees = added.reduce((n, c) => n + c.setup, 0);

  return {
    month: '2026-' + String(i + 1).padStart(2, '0'),
    active,
    mrr,
    fees,
    revenue: mrr + fees,
    customers: active.length,
    added: added.length,
    cancelled: cancelled.length,
    churn: ratio(
      cancelled.length,
      active.length + cancelled.length - added.length,
    ),
    arpc: active.length ? Math.round(mrr / active.length) : null,
  };
});

const latest = months[11]!,
  prior = months[10]!;

const top = latest.active.map((c) => ({ ...c, value: c.price }));

function TopAccounts({ compact = false }: { compact?: boolean }) {
  return (
    <Leaderboard
      compact={compact}
      limit={compact ? 3 : 5}
      data={top}
      format={{ ...money, precision: 0 }}
      avatar={({ team }) =>
        team && (
          <span
            aria-hidden
            className={
              'grid size-6 shrink-0 place-items-center rounded-md ' + team.color
            }
          >
            <team.mark className="size-3.5" strokeWidth={2.25} />
          </span>
        )
      }
    />
  );
}

const monthTick = (month: string | number) =>
  formatBucket(String(month) + '-01', 'month');

const trend = (
  <TimeSeriesChart
    data={months}
    tick={monthTick}
    x="month"
    type="area"
    series={[
      {
        key: 'mrr',
        label: 'Recurring',
        format: money,
        color: 'var(--chart-1)',
      },
      {
        key: 'fees',
        label: 'One-time setup',
        format: money,
        color: 'var(--chart-3)',
      },
    ]}
    stacked
  />
);
export function SaaS() {
  return (
    <>
      <Header
        title="Subscription business"
        description="December 2026 · changes since November · monthly subscriptions billed in advance"
      />
      <MetricGroup minWidth={150}>
        {(
          [
            ['revenue', 'Revenue'],
            ['mrr', 'MRR'],
            ['customers', 'Active customers'],
            ['churn', 'Customer churn'],
          ] as const
        ).map(([key, label]) => {
          const format = () => {
            if (key === 'churn') return pct;
            if (['revenue', 'mrr'].includes(key)) return money;
            return { type: 'integer' } as const;
          };

          return (
            <MetricCard
              key={key}
              label={label}
              value={latest[key]}
              previous={prior[key]}
              format={format()}
              direction={key === 'churn' ? 'lower' : 'higher'}
              mode={key === 'churn' ? 'points' : 'relative'}
              sparkline={
                <Sparkline
                  height={30}
                  data={months}
                  dataKey={key}
                  label={label}
                />
              }
            />
          );
        })}
      </MetricGroup>
      <MetricGroup separators borderless minWidth={150}>
        <MetricCard
          label="New subscriptions"
          value={latest.added}
          previous={prior.added}
        />
        <MetricCard
          label="Cancellations"
          value={latest.cancelled}
          previous={prior.cancelled}
          direction="lower"
        />
        <MetricCard
          label="Revenue per account"
          value={latest.arpc}
          previous={prior.arpc}
          format={money}
        />
      </MetricGroup>
      <DashboardGrid>
        <DashboardWidget
          span={8}
          title="Revenue mix"
          description="Subscription revenue and setup fees"
        >
          {trend}
        </DashboardWidget>
        <DashboardWidget span={4} title="Recurring revenue by plan">
          <DistributionChart
            data={plans.map((label) => ({
              id: label,
              label,
              value: top
                .filter((a) => a.plan === label)
                .reduce((n, a) => n + a.value, 0),
            }))}
            format={money}
          />
        </DashboardWidget>
        <DashboardWidget span={8} title="Subscription movement">
          <TimeSeriesChart
            type="bar"
            data={months}
            tick={monthTick}
            x="month"
            series={[
              { key: 'added', label: 'New' },
              { key: 'cancelled', label: 'Cancelled', color: 'var(--chart-4)' },
            ]}
          />
        </DashboardWidget>
        <DashboardWidget
          span={4}
          title="Top customers"
          description="December recurring spend"
        >
          <TopAccounts />
        </DashboardWidget>
      </DashboardGrid>
    </>
  );
}

const rooms = ['Studio A', 'Studio B'];
const days = ['Mon', 'Tue', 'Thu', 'Fri'];
const slots = [9, 10, 11, 13, 14, 15, 16];

const bookings = Array.from({ length: 56 }, (_, i) => {
  const room = rooms[i % 2]!;
  const h = slots[Math.floor(i / 2) % 7]!;
  const d = Math.floor(i / 14);
  const date = addDays('2027-01-11', d < 2 ? d : d + 1);

  const time = (hour: number) =>
    date + 'T' + String(hour).padStart(2, '0') + ':00:00Z';

  const service = room === 'Studio A' || i % 3 ? 'Camera 1' : 'Camera 2';
  let status = 'confirmed';

  if (i % 5 === 0) status = 'cancelled';
  else if (i % 7 === 0) status = 'pending';

  return {
    id: String(i),
    kind: 'timed' as const,
    start: time(h),
    end: time(h + 1),
    room,
    h,
    day: days[d]!,
    title: room + ' · ' + service,
    service,
    status,
  };
}).filter(
  (b, i) => i % 6 !== 0 && !(i % 2 && b.service === 'Camera 1' && i % 6 !== 1),
);
export function Booking() {
  const [selected, select] = useState('Studio A');
  const confirmed = bookings.filter((b) => b.status === 'confirmed');

  const usage = rooms.map((room) => ({
    room,
    used: confirmed.filter((b) => b.room === room).length / 28,
  }));

  const hours = slots.map((h) => String(h) + ':00');

  return (
    <>
      <Header
        title="Studio reservations"
        description="January 11–15, 2027 · UTC · studios closed Wednesday"
      >
        <a
          className="text-sm underline"
          href="/calendar?example=Studio%20equipment"
        >
          Open scheduling
        </a>
      </Header>
      <MetricGroup minWidth={150}>
        <MetricCard label="Total bookings" value={bookings.length} />
        <MetricCard label="Confirmed" value={confirmed.length} />
        <MetricCard
          label="Cancellations"
          value={bookings.filter((b) => b.status === 'cancelled').length}
        />
        <MetricCard
          label="Pending approval"
          value={bookings.filter((b) => b.status === 'pending').length}
        />
      </MetricGroup>
      <DashboardGrid>
        <DashboardWidget
          span={6}
          title="Room utilization"
          description="Confirmed hours out of 28 staffed hours per studio"
        >
          <ComparisonChart
            target={1}
            label="Room utilization"
            data={usage}
            x="room"
            series={[{ key: 'used', label: 'Utilization', format: pct }]}
            onPointSelect={({ row }) => select(row.room)}
          />
          <div className="flex gap-2">
            {rooms.map((r) => (
              <Button
                key={r}
                size="sm"
                aria-pressed={r === selected}
                variant={r === selected ? 'default' : 'outline'}
                onClick={() => select(r)}
              >
                {r}
              </Button>
            ))}
          </div>
        </DashboardWidget>
        <DashboardWidget span={6} title={selected + ' · confirmed sessions'}>
          <div className="max-h-72 overflow-auto">
            <Agenda
              now="2027-01-11T08:00:00Z"
              labels={{
                today: 'Mon, Jan 11, 2027',
                tomorrow: 'Tue, Jan 12, 2027',
              }}
              events={confirmed.filter((b) => b.room === selected)}
            />
          </div>
        </DashboardWidget>
        <DashboardWidget
          span={6}
          title="Bookings by service"
          description="All statuses"
        >
          <DistributionChart
            data={[...new Set(bookings.map((b) => b.title))].map((label) => ({
              id: label,
              label,
              value: bookings.filter((b) => b.title === label).length,
            }))}
          />
        </DashboardWidget>
        <DashboardWidget
          span={6}
          title="Popular hours"
          description="Confirmed sessions across both rooms"
        >
          <Heatmap
            rows={days}
            columns={hours}
            data={days.flatMap((row) =>
              hours.map((column, i) => ({
                row,
                column,
                value: confirmed.filter(
                  (b) => b.day === row && b.h === slots[i],
                ).length,
              })),
            )}
          />
        </DashboardWidget>
      </DashboardGrid>
    </>
  );
}

const defaults: Placement[] = [
  'Revenue',
  'Top accounts',
  'Capacity',
  'Trend',
  'Invoices',
].map((id) => ({ id, span: id === 'Trend' ? 8 : 4, hidden: false }));

const widgetName = (id: string) => {
  if (id === 'Trend') return 'Revenue mix';
  if (id === 'Invoices') return 'Monthly recurring revenue';
  return id;
};

const key = 'metrics:studio:ada:v1';
export function Custom() {
  const [layout, set] = useState(defaults);
  const [ready, load] = useState(false);
  const [draft, edit] = useState<Placement[]>();
  const [error, fail] = useState(false);

  useEffect(() => {
    try {
      const saved = readLayout(
        JSON.parse(localStorage.getItem(key) ?? 'null'),
        defaults,
      );

      if (saved.some((w) => !w.hidden)) set(saved);
    } catch {
      set(defaults);
    }

    load(true);
  }, []);

  function save() {
    if (!draft) return;

    try {
      localStorage.setItem(key, JSON.stringify(draft));
      set(draft);
      edit(undefined);
    } catch {
      fail(true);
    }
  }

  const current = draft ?? layout;
  const visible = current.filter((w) => !w.hidden);

  function patch(widget: Placement, changes: Partial<Placement>) {
    edit(current.map((w) => (w === widget ? { ...w, ...changes } : w)));
  }

  function move(widget: Placement, direction: -1 | 1) {
    const reordered = moveWidget(visible, widget.id, direction);
    let i = 0;
    edit(current.map((w) => (w.hidden ? w : reordered[i++]!)));
  }

  return (
    <>
      <Header
        title="My dashboard"
        description="December 2026 · Personal layout saved in this browser"
      >
        {draft ? (
          <>
            <Button variant="ghost" onClick={() => edit(defaults)}>
              Restore defaults
            </Button>
            <Button variant="outline" onClick={() => edit(undefined)}>
              Cancel
            </Button>
            <Button onClick={save}>Save layout</Button>
          </>
        ) : (
          <Button
            variant="outline"
            disabled={!ready}
            onClick={() => {
              fail(false);
              edit(layout);
            }}
          >
            Edit layout
          </Button>
        )}
      </Header>
      {draft && error && (
        <p role="alert">
          Could not save the layout. Check browser storage and try again.
        </p>
      )}
      {draft && draft.some((w) => w.hidden) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Hidden widgets
          {draft
            .filter((w) => w.hidden)
            .map((w) => (
              <Button
                key={w.id}
                size="sm"
                variant="outline"
                onClick={() => patch(w, { hidden: false })}
              >
                Show {widgetName(w.id)}
              </Button>
            ))}
        </div>
      )}
      <DashboardGrid>
        {visible.map((w, i) => {
          const name = widgetName(w.id);
          const wide = w.span !== 4;

          return (
            <DashboardWidget
              key={w.id}
              span={w.span}
              title={name}
              toolbar={
                <>
                  {w.id === 'Top accounts' && (
                    <span
                      className="text-muted-foreground text-xs"
                      title="Monthly recurring revenue"
                    >
                      MRR
                    </span>
                  )}
                  {draft && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={name + ' options'}
                            className="-my-1.5 -me-1.5"
                          />
                        }
                      >
                        <Ellipsis aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          disabled={!i}
                          onClick={() => move(w, -1)}
                        >
                          <ArrowUp aria-hidden />
                          Move earlier
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={i === visible.length - 1}
                          onClick={() => move(w, 1)}
                        >
                          <ArrowDown aria-hidden />
                          Move later
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => patch(w, { span: wide ? 4 : 8 })}
                        >
                          {wide ? (
                            <FoldHorizontal aria-hidden />
                          ) : (
                            <MoveHorizontal aria-hidden />
                          )}
                          {wide ? 'Narrow' : 'Widen'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={visible.length === 1}
                          onClick={() => patch(w, { hidden: true })}
                        >
                          <EyeOff aria-hidden />
                          Hide widget
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </>
              }
            >
              {w.id === 'Revenue' && (
                <MetricCard
                  borderless
                  label="December"
                  value={latest.revenue}
                  format={money}
                  previous={prior.revenue}
                />
              )}
              {w.id === 'Top accounts' && <TopAccounts compact />}
              {w.id === 'Trend' && trend}
              {w.id === 'Capacity' && (
                <UsageMeter label="Team members" limit={10} used={8} />
              )}
              {w.id === 'Invoices' && (
                <MetricTable
                  data={months.slice(-3)}
                  label={(r) => monthTick(r.month)}
                  columns={[
                    {
                      id: 'mrr',
                      label: 'Recurring',
                      value: (r) => r.mrr,
                      format: money,
                    },
                  ]}
                />
              )}
            </DashboardWidget>
          );
        })}
      </DashboardGrid>
    </>
  );
}
export function Internal() {
  const view = fromInternal(
    {
      name: 'averageRank',
      aggregate: 'avg',
      bucket: 'week',
      buckets: ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'],
      lines: [
        { key: 'forms', values: [21, 15, null, 9], total: 15 },
        { key: 'extensions', values: [18, 24, 15, 12], total: 17.25 },
      ],
      total: 16,
      previous: 20,
      truncated: true,
    },
    (k) => (k === 'forms' ? 'Forms' : 'Extensions'),
  );

  return (
    <>
      <Header
        title="Search performance"
        description="Weekly search positions · December 2026 UTC · A smaller number means a better rank"
      />
      <MetricCard
        label="Average rank · all keywords"
        value={view.total}
        previous={view.previous}
        direction="lower"
        comparisonLabel="vs previous period"
      />
      <TimeSeriesChart
        data={view.rows}
        x="day"
        tableToggle={false}
        label="Average search rank"
        tick={(day) => formatBucket(String(day), view.bucket)}
        truncated={view.truncated}
        series={view.series.map((s, i) => ({
          ...s,
          key: (r: (typeof view.rows)[number]) => r.values[i],
        }))}
      />
      <MetricTable
        totalLabel="Average"
        data={view.rows.toReversed()}
        label={(r) => formatBucket(r.day, view.bucket)}
        columns={view.series.map((s, i) => ({
          ...s,
          value: (r: (typeof view.rows)[number]) => r.values[i],
        }))}
      />
      <Weekly />
    </>
  );
}
export function Lab() {
  const [dates, change] = useState(period);
  const [metric, select] = useState('revenue');
  const [dimension, pick] = useState('region');
  const [failed, set] = useState(true);
  const records = useMemo(deals, []);
  const baseline = comparisonRange(dates);
  const by = dimension === 'region' ? 'region' : 'owner';
  const label = metric === 'revenue' ? 'Revenue' : 'Deal count';
  const format = metric === 'revenue' ? money : ({ type: 'integer' } as const);

  const groups = [...new Set(records.map((d) => d[by]))].map((group) => {
    const value = (range: typeof dates.range) => {
      const rows = records.filter(
        (d) => d[by] === group && within(d.close, range),
      );

      return metric === 'revenue' ? measure(rows).revenue : rows.length;
    };

    return {
      group,
      value: value(dates.range),
      prior: baseline ? value(baseline) : null,
    };
  });

  return (
    <>
      <Header
        title="Component playground"
        description="Explore the controls with sample sales data"
      />
      <section className="bg-card space-y-4 rounded-xl border p-4">
        <ChartToolbar
          title={
            label + (by === 'region' ? ' by region' : ' by representative')
          }
        >
          <MetricSelector
            value={metric}
            onChange={select}
            options={[
              { id: 'revenue', label: 'Revenue' },
              { id: 'count', label: 'Deal count' },
            ]}
          />
          <DimensionSelector
            value={dimension}
            onChange={pick}
            options={[
              { id: 'region', label: 'Region' },
              { id: 'owner', label: 'Representative' },
            ]}
          />
        </ChartToolbar>
        <Dates zones value={dates} onChange={change} />
        <p className="text-muted-foreground text-xs">
          Deals close on calendar dates in {dates.zone}. Changing the time zone
          keeps the same dates.
        </p>
        <ComparisonChart
          data={groups}
          x="group"
          label={label}
          height={225}
          series={[
            { key: 'value', label, format, color: 'var(--chart-3)' },
            ...(baseline
              ? [
                  {
                    key: 'prior' as const,
                    label: 'Comparison',
                    format,
                    color: 'var(--muted-foreground)',
                  },
                ]
              : []),
          ]}
        />
      </section>
      <h3 className="text-sm font-semibold">
        Number formats and loading states
      </h3>
      <MetricGroup>
        <MetricCard
          label="Large quantity"
          compact
          value={9007199254740993123n}
          locale="de-DE"
        />
        <MetricCard
          label="Net revenue after international interchange adjustments"
          compact
          value={-123456789012345n}
          format={{ type: 'currency', currency: 'EUR', minor: true }}
          locale="fr-FR"
        />
        <MetricCard label="Errors" value={0} previous={10} direction="lower" />
        <MetricCard label="Missing" value={null} />
      </MetricGroup>
      <MetricGroup>
        {(['loading', 'empty', 'restricted', 'stale'] as const).map((state) => (
          <MetricCard key={state} state={state} label="Requests" value={125} />
        ))}
        <MetricCard
          state={failed ? 'failed' : 'ready'}
          retry={() => set(false)}
          label="Recovered"
          value={10}
        />
      </MetricGroup>
      <h3 className="text-sm font-semibold">Chart examples</h3>
      <DashboardGrid>
        <DashboardWidget span={4} title="Target">
          <ProgressMetric label="Quota" value={80} target={100} />
          <RadialMetric label="Utilization" value={42} target={60} />
          <MetricDelta value={0.25} previous={0.2} mode="points" />
          <UsageMeter used={5} limit={0} label="Overage" />
          <Sparkline data={months} dataKey="customers" end hover />
        </DashboardWidget>
        <DashboardWidget
          span={8}
          title="Revenue and conversion"
          description="USD on left · lead conversion on right"
        >
          <Tabs defaultValue="composed">
            <TabsList>
              <TabsTrigger value="composed">Mixed</TabsTrigger>
              <TabsTrigger value="scatter">Scatter</TabsTrigger>
            </TabsList>
            <TabsContent value="composed">
              <ComposedChart
                brush
                data={months.map((r, i) => ({
                  ...r,
                  conversion: ratio(r.added, 25 + i),
                }))}
                x="month"
                series={[
                  {
                    key: 'revenue',
                    label: 'Revenue',
                    color: 'var(--chart-1)',
                    format: money,
                    type: 'bar',
                  },
                  {
                    key: 'conversion',
                    label: 'Conversion',
                    axis: 'right',
                    format: pct,
                    type: 'line',
                    color: 'var(--foreground)',
                  },
                ]}
              />
            </TabsContent>
            <TabsContent value="scatter">
              <ScatterChart
                data={months}
                x="customers"
                y="mrr"
                xLabel="Customers"
                yLabel="MRR (cents)"
                label={(r) => monthTick(r.month)}
              />
            </TabsContent>
          </Tabs>
        </DashboardWidget>
        <DashboardWidget span={6} title="Breakdown">
          <ComparisonChart
            data={months.slice(-3)}
            x="month"
            series={[{ key: 'revenue', label: 'Revenue', format: money }]}
          />
          <DistributionChart data={top.slice(0, 3)} format={money} />
        </DashboardWidget>
        <DashboardWidget span={6} title="Signup cohort">
          <FunnelChart
            stages={[
              { id: 'open', label: 'Opened', value: 50 },
              { id: 'joined', label: 'Joined', value: 15 },
            ]}
          />
          <Leaderboard data={top} limit={2} format={money} />
        </DashboardWidget>
        <DashboardWidget span={6} title="Heatmap">
          <Heatmap
            rows={['Mon', 'Tue']}
            columns={['AM', 'PM']}
            data={[
              { row: 'Mon', column: 'AM', value: 4 },
              { row: 'Tue', column: 'PM', value: 1 },
            ]}
          />
        </DashboardWidget>
        <DashboardWidget span={6} title="Monthly data">
          <MetricTable
            data={months.slice(-3)}
            label={(r) => monthTick(r.month)}
            columns={[
              { id: 'mrr', label: 'MRR', value: (r) => r.mrr, format: money },
            ]}
          />
        </DashboardWidget>
        <DashboardWidget title="Revenue history">{trend}</DashboardWidget>
      </DashboardGrid>
    </>
  );
}
