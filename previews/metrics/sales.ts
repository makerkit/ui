import {
  defineFilters,
  validateFilters,
  type Query,
  emptyQuery,
  compileFilters,
} from '@kit/filters/model';
import {
  bucketStart,
  bucketsOf,
  comparisonRange,
  ratio,
  reportError,
  addDays,
  type Catalog,
  type ReportDefinition,
  type Range,
  type Period,
  type Bucket,
} from '@kit/metrics/model';

import { fixtures, owners, titles } from '../kanban-preview/fixtures';
export const today = '2027-01-15';
export const period: Period = {
  range: { from: '2026-12-17', to: today },
  zone: 'UTC',
  compare: 'previous',
};
export const money = {
  type: 'currency',
  currency: 'USD',
  minor: true,
} as const;
export const pct = { type: 'percent', precision: 1 } as const;
export const people = owners.map((id) => ({ id, label: id }));
export const stages = titles.Pipeline.slice(0, 4);
const seed = fixtures('Pipeline', 'Default', titles.Pipeline);
export function deals() {
  return Array.from({ length: 1800 }, (_, i) => {
    const base = seed[(i * 7 + Math.floor(i / 9)) % seed.length]!;
    const age = Math.floor(i / 2);
    const days = 3 + ((i * 17) % 19);
    const created = addDays(today, -age);
    const close = addDays(created, days);
    const reached = 1 + ((i * 17 + Math.floor(i / 11)) % 6);

    const events = ['Lead', 'Qualified', 'Proposal', 'Negotiation']
      .slice(0, reached)
      .map((stage, j) => ({
        stage,
        day: addDays(created, Math.floor((days * j) / 4)),
      }))
      .filter((e) => e.day <= today);

    if (close <= today)
      events.push({ stage: reached >= 4 ? 'Won' : 'Lost', day: close });

    return {
      ...base,
      id: 'd' + String(i),
      amount: base.amount * 100,
      created,
      close,
      events,
      stage: events.at(-1)!.stage,
      region: ['Europe', 'Americas', 'Asia'][i % 3]!,
      revision: 1,
    };
  });
}
export type Deal = ReturnType<typeof deals>[number];
export const sum = (rows: readonly Deal[]) =>
  rows.reduce((n, r) => n + r.amount, 0);
export const within = (day: string, r: Range) => day >= r.from && day <= r.to;
export const wins = (rows: Deal[]) => rows.filter((d) => d.stage === 'Won');
export const measure = (rows: Deal[]) => {
  const won = wins(rows);

  return {
    revenue: sum(won),
    count: won.length,
    rate: ratio(won.length, rows.length),
    average: won.length ? Math.round(sum(won) / won.length) : null,
  };
};
export function byBucket(
  rows: Deal[],
  range: Range,
  bucket: Bucket,
  weekStart: Period['weekStart'] = 1,
) {
  const map = new Map<string, Deal[]>();

  for (const d of rows)
    if (within(d.close, range)) {
      const k = bucketStart(d.close, bucket, weekStart);
      const group = map.get(k) ?? [];
      group.push(d);
      map.set(k, group);
    }

  return bucketsOf(range, bucket, 500, weekStart).map((day, i, days) => ({
    day: day < range.from ? range.from : day,
    end: days[i + 1] ? addDays(days[i + 1]!, -1) : range.to,
    rows: map.get(day) ?? [],
  }));
}
const options = (items: string[]) =>
  items.map((value) => ({ value, label: value }));
export const fields = defineFilters<Deal>([
  { id: 'owner', label: 'Owner', type: 'select', options: options(owners) },
  {
    id: 'region',
    label: 'Region',
    type: 'select',
    options: options(['Europe', 'Americas', 'Asia']),
  },
  { id: 'title', label: 'Company', type: 'text' },
]);
export const catalog: Catalog = {
  zones: ['UTC'],
  maxBuckets: 400,
  maxRows: 10,
  metrics: [
    {
      id: 'won',
      label: 'Closed revenue',
      group: 'Sales',
      aggregations: ['sum', 'average'],
      dimensions: ['owner', 'region'],
      charts: ['bar', 'area', 'line'],
    },
    {
      id: 'monthly-won',
      label: 'Monthly revenue',
      description: 'Bars for representatives, trend lines for regions.',
      group: 'Sales',
      aggregations: ['sum'],
      dimensions: ['owner', 'region'],
      charts: ['bar', 'line'],
      buckets: ['month'],
    },
    {
      id: 'count',
      label: 'Deal count',
      group: 'Sales',
      aggregations: ['count'],
      dimensions: ['owner', 'region'],
      charts: ['bar', 'line'],
    },
    {
      id: 'rate',
      label: 'Win rate',
      group: 'Performance',
      aggregations: ['ratio'],
      dimensions: ['owner'],
      charts: ['line', 'bar'],
    },
  ],
  dimensions: [
    { id: 'owner', label: 'Sales representative' },
    { id: 'region', label: 'Region' },
  ],
  validateCombination({ metric, dimension, bucket, chart }) {
    if (
      metric === 'monthly-won' &&
      chart !== (dimension === 'region' ? 'line' : 'bar')
    )
      return 'Use bars for representatives or a trend line for regions.';

    if (metric === 'count' && dimension === 'owner' && bucket !== 'month')
      return 'Report individual deal counts monthly.';

    return undefined;
  },
  validateFilters(input) {
    try {
      return !validateFilters(input, fields).search;
    } catch {
      return false;
    }
  },
};
export type Report = ReportDefinition<string, string, Query>;
export const initial: Report = {
  version: 1,
  metric: 'won',
  aggregation: 'sum',
  period,
  dimension: 'owner',
  chart: 'bar',
  bucket: 'week',
  filters: emptyQuery(),
  sort: 'desc',
  limit: 4,
  format: 'full',
};
export function runReport(all: Deal[], r: Report) {
  const issue = reportError(r, catalog);
  if (issue) throw Error(issue);

  const filtered = all.filter(
    compileFilters(fields, r.filters, {
      now: new Date(today),
      zone: r.period.zone,
    }),
  );

  const prior = comparisonRange(r.period);

  const metric = (rows: Deal[]) => {
    const m = measure(rows);
    if (r.metric === 'count') return rows.length;
    if (r.metric === 'rate') return m.rate;
    return r.aggregation === 'sum' ? m.revenue : m.average;
  };

  const dimension = (d: Deal) =>
    r.dimension === 'region' ? d.region : d.owner;

  const rows = filtered.filter((d) => within(d.close, r.period.range));
  const previous = prior ? filtered.filter((d) => within(d.close, prior)) : [];

  const values = (items: Deal[], id: string) =>
    metric(items.filter((d) => dimension(d) === id));

  const groups = [...new Set([...rows, ...previous].map(dimension))]
    .map((id) => ({
      id,
      total: values(rows, id),
      previous: prior ? values(previous, id) : null,
    }))
    .sort((a, b) => {
      if (a.total === null) return b.total === null ? 0 : 1;
      if (b.total === null) return -1;
      return (a.total - b.total) * (r.sort === 'asc' ? 1 : -1);
    });

  const ranking = groups.slice(0, r.limit);
  const ids = ranking.map((g) => g.id);
  const { weekStart } = r.period;
  const main = byBucket(rows, r.period.range, r.bucket, weekStart);
  const past = prior ? byBucket(previous, prior, r.bucket, weekStart) : [];

  const partial = ({ from, to }: Range) =>
    from !== bucketStart(from, r.bucket, weekStart) ||
    bucketStart(to, r.bucket, weekStart) ===
      bucketStart(addDays(to, 1), r.bucket, weekStart);

  const table = Array.from(
    { length: Math.max(main.length, past.length) },
    (_, i) => {
      const a = main[i];
      const b = past[i];

      return {
        day: a?.day ?? 'Prior only ' + String(i + 1),
        end: a?.end,
        before: b?.day,
        beforeEnd: b?.end,
        total: a ? metric(a.rows) : null,
        previous: b ? metric(b.rows) : null,
        values: ids.flatMap((id) => [
          a ? values(a.rows, id) : null,
          ...(prior ? [b ? values(b.rows, id) : null] : []),
        ]),
      };
    },
  );

  const format = () => {
    if (r.metric === 'count') return { type: 'integer' } as const;
    if (r.metric === 'rate') return pct;
    return money;
  };

  const series = ids.flatMap((id, i) => {
    const current = {
      id,
      label: id,
      key: (row: (typeof table)[number]) => row.values[prior ? i * 2 : i],
      format: format(),
    };

    return prior
      ? [
          current,
          {
            ...current,
            id: id + '-previous',
            label: id + ' · previous',
            key: (row: (typeof table)[number]) => row.values[i * 2 + 1],
          },
        ]
      : [current];
  });

  return {
    series,
    table,
    groups: groups.map((g) => g.id),
    ranking,
    partial: partial(r.period.range) || !!(prior && partial(prior)),
    dimension,
    format: format(),
    total: metric(rows),
    previous: prior ? metric(previous) : null,
    rows: r.metric === 'won' || r.metric === 'monthly-won' ? wins(rows) : rows,
    truncated: groups.length > ids.length,
  };
}
