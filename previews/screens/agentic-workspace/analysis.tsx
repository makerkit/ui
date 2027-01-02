'use client';

import {
  ArrowDownToLine,
  ChartColumn,
  ChartSpline,
  Database,
  PanelRightClose,
  ChevronRight,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { quoteSource } from '@kit/agentic';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { Button } from '@kit/ui/button';

export const channels = [
  { name: 'Organic', color: '#0d9488', price: 80, lift: 12 },
  { name: 'Paid search', color: '#818cf8', price: 95, lift: 4 },
  { name: 'Partners', color: '#f59e0b', price: 125, lift: 27 },
];

// One local dataset powers the agent, chart, citations and source table.
const baseline = [85, 94, 89, 102, 98, 113, 118, 109, 122, 127, 119, 130, 133];
const movement = [4, 1, 10, 6, 22, 8, 18, 12, 20, 29, 20, 36, 42];

export const rows = channels.flatMap(({ name, price, lift }, index) =>
  baseline.map((base, i) => {
    const orders = base - 34 * index;
    const current = orders + Math.round((lift * movement[i]!) / 15);

    return {
      id: name + '-' + i,
      week: i + 1,
      channel: name,
      orders,
      current,
      revenue: orders * price,
      sales: current * price,
    };
  }),
);

export type Metric = 'Revenue' | 'Orders' | 'Average order';
export type Query = { metric: Metric; channel: string };

export const initial: Query = { metric: 'Revenue', channel: 'All channels' };
export const questions = [
  {
    id: 'revenue',
    name: 'Q2 revenue growth',
    prompt: 'How did revenue grow in Q2? Which channel drove the increase?',
  },
  {
    id: 'orders',
    name: 'Orders by channel',
    prompt: 'Compare order volume across all channels',
  },
  {
    id: 'partners',
    name: 'Partner order value',
    prompt: 'Show average order value for partners',
  },
];

export function format(metric: Metric, value: number) {
  return value.toLocaleString(
    'en-US',
    metric === 'Orders'
      ? {}
      : {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: metric === 'Revenue' ? 0 : 2,
        },
  );
}

function measure(data: typeof rows, metric: Metric) {
  const totals = data.reduce(
    (sum, row) => ({
      orders: sum.orders + row.orders,
      current: sum.current + row.current,
      revenue: sum.revenue + row.revenue,
      sales: sum.sales + row.sales,
    }),
    { orders: 0, current: 0, revenue: 0, sales: 0 },
  );

  if (metric === 'Orders') return { q1: totals.orders, q2: totals.current };
  if (metric === 'Revenue') return { q1: totals.revenue, q2: totals.sales };

  return {
    q1: totals.revenue / totals.orders,
    q2: totals.sales / totals.current,
  };
}

export function analyze({ metric, channel }: Query) {
  const sources = channels
    .filter((c) => channel === initial.channel || c.name === channel)
    .map((c) => {
      const data = rows.filter((row) => row.channel === c.name);
      const { q1, q2 } = measure(data, metric);

      function passageFor(key: Metric) {
        const values = measure(data, key);

        return (
          key +
          ' went from ' +
          format(key, values.q1) +
          ' in Q1 to ' +
          format(key, values.q2) +
          ' in Q2.'
        );
      }

      const passages = {
        Revenue: passageFor('Revenue'),
        Orders: passageFor('Orders'),
        'Average order': passageFor('Average order'),
      };

      const source = {
        id: c.name,
        title: c.name + ' sales',
        revision: 'June 30, 2027',
        origin: 'Sales ledger',
        text:
          'Acquisition channel · ' +
          c.name +
          '\n\n' +
          Object.values(passages).join('\n') +
          '\n\nIncludes paid orders only. Each quarter covers 13 reporting weeks. Refunds and taxes are excluded.',
      };

      return {
        ...c,
        source,
        quote: quoteSource(source, passages[metric]),
        q1,
        q2,
      };
    });

  const data = rows.filter((row) =>
    sources.some((s) => s.name === row.channel),
  );

  const points = baseline.map((_, i) => ({
    week: 'W' + (i + 1),
    ...measure(
      data.filter((row) => row.week === i + 1),
      metric,
    ),
  }));

  const { q1, q2 } = measure(data, metric);
  const growth = (q2 / q1 - 1) * 100;
  const delta = (growth > 0 ? '+' : '') + growth.toFixed(1) + '%';
  const leader = sources.toSorted((a, b) => b.q2 - b.q1 - (a.q2 - a.q1))[0]!;
  const title = metric + ' · ' + channel;

  const change = growth > 0 ? ' grew ' : ' fell ';

  const trend =
    growth === 0
      ? ' held steady at '
      : change + Math.abs(growth).toFixed(1) + '% to ';

  const summary =
    metric +
    (channel === initial.channel ? '' : ' for ' + channel) +
    trend +
    format(metric, q2) +
    ' in Q2, compared with ' +
    format(metric, q1) +
    ' in Q1.';

  const insight =
    sources.length === 1 || metric === 'Average order'
      ? ''
      : leader.name +
        ' led growth with ' +
        format(metric, leader.q2 - leader.q1) +
        (metric === 'Revenue' ? ' in additional revenue.' : ' more orders.');

  return {
    title,
    summary,
    insight,
    sources,
    leader,
    points,
    q1,
    q2,
    growth,
    delta,
    data,
    metric,
    channel,
  };
}

export type Result = ReturnType<typeof analyze>;

export function followUp(result: Result) {
  if (result.channel !== initial.channel)
    return {
      label: 'Compare all channels',
      prompt: 'Compare ' + result.metric.toLowerCase() + ' across all channels',
    };

  if (result.metric === 'Orders')
    return {
      label: 'Average order value',
      prompt: 'Show average order value for all channels',
    };

  return {
    label: 'Explore ' + result.leader.name,
    prompt: 'Show orders for ' + result.leader.name,
  };
}

function download(result: Result) {
  const lines = [
    ['Week', 'Q1 ' + result.title, 'Q2 ' + result.title],
    ...result.points.map(({ week, q1, q2 }) => [
      week,
      +q1.toFixed(2),
      +q2.toFixed(2),
    ]),
  ];

  const link = document.createElement('a');

  link.href =
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent(lines.map((line) => line.join(',')).join('\r\n'));

  link.download = result.title + '.csv';
  link.click();
}

export function Comparison({ result }: { result: Result }) {
  const [bars, switchChart] = useState(false);
  const [height, resize] = useState(180);

  useEffect(() => {
    function fit() {
      resize(
        Math.min(
          226,
          Math.max(
            118,
            Math.round(window.innerHeight * 0.4) -
              (window.innerWidth < 640 ? 192 : 142),
          ),
        ),
      );
    }

    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const money = result.metric !== 'Orders';

  return (
    <section className="bg-card min-w-0 rounded-2xl border px-4 pt-3 pb-1 shadow-xs [@media(max-height:720px)]:pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-muted-foreground text-xs">{result.title}</h3>
          <p className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            {format(result.metric, result.q2)}
            <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {result.delta}
            </span>
          </p>
        </div>
        <div className="flex gap-1">
          <Button
            size="icon-sm"
            variant="outline"
            aria-label={bars ? 'Show area chart' : 'Show bar chart'}
            onClick={() => switchChart(!bars)}
          >
            {bars ? <ChartSpline /> : <ChartColumn />}
          </Button>
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Download CSV"
            onClick={() => download(result)}
          >
            <ArrowDownToLine />
          </Button>
        </div>
      </div>
      <TimeSeriesChart
        label={result.title + ' by week'}
        data={result.points}
        x="week"
        height={height}
        type={bars ? 'bar' : 'area'}
        valueTick={(n) => (money ? '$' : '') + (n >= 1000 ? n / 1000 + 'k' : n)}
        series={[
          {
            key: 'q2',
            label: 'Q2 2027',
            color: '#0dba9a',
            ...(money && { format: { type: 'currency', currency: 'USD' } }),
          },
          {
            key: 'q1',
            label: 'Q1 2027',
            color: '#818cf8',
            ...(money && { format: { type: 'currency', currency: 'USD' } }),
          },
        ]}
      />
    </section>
  );
}

export type Evidence = Result['sources'][number];

export function RunDetails({
  result,
  close,
  inspect,
  running,
  waiting,
  simulation,
}: {
  result: Result | undefined;
  close: () => void;
  inspect: (item: Evidence) => void;
  running: boolean;
  waiting: boolean;
  simulation: boolean;
}) {
  const sources = result?.sources ?? analyze(initial).sources;
  const total = sources.reduce((sum, s) => sum + s.q2, 0);

  let status = result ? 'Completed' : 'Ready';
  if (waiting) status = 'Awaiting input';

  const split =
    result &&
    !running &&
    sources.length > 1 &&
    result.metric !== 'Average order';

  return (
    <div className="space-y-5 p-4 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Run details</h2>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Close run details"
          onClick={close}
        >
          <PanelRightClose />
        </Button>
      </div>
      <dl className="[&_dt]:text-muted-foreground grid grid-cols-[auto_1fr] gap-3 text-xs [&_dd]:text-end">
        <dt>Status</dt>
        <dd>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-2 py-0.5 text-teal-800 dark:text-teal-300">
            <span className="size-1.5 rounded-full bg-teal-500" />
            {running ? 'Running' : status}
          </span>
        </dd>
        <dt>Period</dt>
        <dd>Q2 vs Q1 2027</dd>
        <dt>Channel</dt>
        <dd>{result?.channel ?? initial.channel}</dd>
        <dt>Weekly records</dt>
        <dd>{result?.data.length ?? rows.length}</dd>
      </dl>
      {split && (
        <section className="space-y-3 border-t pt-4">
          <h3 className="font-medium">
            {simulation && 'Recorded '}Q2 {result.metric.toLowerCase()} by
            channel
          </h3>
          <div
            aria-hidden
            className="flex h-3 gap-0.5 overflow-hidden rounded-full"
          >
            {sources.map((s) => (
              <div
                key={s.name}
                style={{ backgroundColor: s.color, flex: s.q2 }}
              />
            ))}
          </div>
          {sources.map((s) => (
            <div className="flex items-center gap-2 text-xs" key={s.name}>
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.name}
              <span className="ms-auto font-medium tabular-nums">
                {((s.q2 * 100) / total).toFixed(1)}%
              </span>
            </div>
          ))}
        </section>
      )}
      <section className="border-t pt-4">
        <h3 className="mb-2 font-medium">
          Sources{' '}
          <span className="text-muted-foreground ms-1 text-xs">
            {sources.length}
          </span>
        </h3>
        {sources.map((s) => (
          <Button
            key={s.name}
            variant="ghost"
            className="h-auto w-full justify-start gap-2 px-1.5 py-2 text-start"
            onClick={() => inspect(s)}
          >
            <span
              style={{ color: s.color }}
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-current/10"
            >
              <Database />
            </span>
            <span className="min-w-0 truncate text-xs">
              {s.source.title}
              <span className="text-muted-foreground block font-normal">
                13 weekly records
              </span>
            </span>
            <ChevronRight className="text-muted-foreground ms-auto size-3.5" />
          </Button>
        ))}
      </section>
    </div>
  );
}
