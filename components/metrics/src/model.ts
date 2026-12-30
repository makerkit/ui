export {
  type Quantity,
  type MetricSummary,
  type Bucket,
  type MetricSeries,
  type MetricResult,
  type Category,
  type ValueFormat,
  type Format,
  type Direction,
  type Comparison,
  coordinate,
  formatMetricValue,
  changeOf,
  compare,
  ratio,
  weightedAverage,
  seriesColor,
} from './metric-values';
import type { Bucket } from './metric-values';

export type Range = { from: string; to: string };

export type ComparePeriod =
  | 'none'
  | 'previous'
  | 'week'
  | 'month'
  | 'year'
  | 'custom';

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Period = {
  /** ISO weekday. Missing on older saved reports means Monday. */
  weekStart?: Weekday;
  range: Range;
  zone: string;
  compare: ComparePeriod;
  custom?: Range;
  calendar?: 'week' | 'month' | 'quarter' | 'year';
};

const date = (day: string) => new Date(day + 'T00:00:00Z');

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function validRange(r: Range) {
  const valid = (s: string) =>
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(+date(s)) &&
    iso(date(s)) === s;

  return !!r && valid(r.from) && valid(r.to) && r.from <= r.to;
}

export function addDays(day: string, n: number) {
  return iso(new Date(+date(day) + n * 86400000));
}

function shift(day: string, months: number) {
  const d = date(day);
  const last = new Date(d);
  last.setUTCMonth(d.getUTCMonth() + months + 1, 0);
  last.setUTCDate(Math.min(last.getUTCDate(), d.getUTCDate()));
  return iso(last);
}

export function comparisonRange({
  range: { from, to },
  compare,
  custom,
  calendar,
}: Period): Range | null {
  if (compare === 'none') {
    return null;
  }

  if (compare === 'custom') {
    return custom ?? null;
  }

  const length = (+date(to) - +date(from)) / 86400000 + 1;
  const unit = compare === 'previous' ? calendar : compare;

  if (!unit) {
    return { from: addDays(from, -length), to: addDays(from, -1) };
  }

  if (unit === 'week') {
    return { from: addDays(from, -7), to: addDays(to, -7) };
  }

  const months = { month: -1, quarter: -3, year: -12 }[unit];
  const start = shift(from, months);

  if (compare !== 'previous') {
    return { from: start, to: shift(to, months) };
  }

  const end = addDays(start, length - 1);
  return { from: start, to: end >= from ? addDays(from, -1) : end };
}

function validWeekday(day: number) {
  return Number.isInteger(day) && day >= 1 && day <= 7;
}

export function bucketStart(
  day: string,
  bucket: Bucket,
  weekStart: Weekday = 1,
) {
  if (!validWeekday(weekStart)) {
    throw RangeError('Invalid week start');
  }

  if (bucket === 'month') {
    return day.slice(0, 7) + '-01';
  }

  return bucket === 'week'
    ? addDays(day, -((date(day).getUTCDay() + 7 - weekStart) % 7))
    : day;
}

export function bucketsOf(
  range: Range,
  bucket: Bucket,
  ...[limit = 500, weekStart = 1]: [limit?: number, weekStart?: Weekday]
) {
  if (!validRange(range)) {
    throw RangeError('Invalid reporting range');
  }

  const days: Array<string> = [];

  for (
    let d = bucketStart(range.from, bucket, weekStart);
    d <= range.to;
    d = bucket === 'month' ? shift(d, 1) : addDays(d, bucket === 'week' ? 7 : 1)
  ) {
    if (days.length >= limit) {
      throw RangeError('Too many buckets');
    }

    days.push(d);
  }

  return days;
}

const dates = new Map<string, Intl.DateTimeFormat>();

export function formatBucket(day: string, bucket: Bucket, locale = 'en-US') {
  const key = locale + bucket;
  let formatter = dates.get(key);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      month: 'short',
      ...(bucket === 'month' ? { year: 'numeric' } : { day: 'numeric' }),
    });

    if (dates.size > 50) {
      dates.clear();
    }

    dates.set(key, formatter);
  }

  return formatter.format(date(day));
}

export type InternalRange = {
  start: Date;
  end: Date;
  bucket: Bucket;
  token:
    | 'last7Days'
    | 'last30Days'
    | 'thisWeek'
    | 'lastWeek'
    | 'thisMonth'
    | 'lastMonth'
    | 'thisYear'
    | 'lastYear'
    | null;
};

// Internal Tools uses UTC-midnight boundaries with the end excluded.
export function previousRange({
  start,
  end,
  bucket,
  token,
}: InternalRange): InternalRange {
  const calendar: Partial<
    Record<NonNullable<InternalRange['token']>, NonNullable<Period['calendar']>>
  > = {
    thisWeek: 'week',
    lastWeek: 'week',
    thisMonth: 'month',
    lastMonth: 'month',
    thisYear: 'year',
    lastYear: 'year',
  };

  const unit = token && calendar[token];
  const range = { from: iso(start), to: addDays(iso(end), -1) };

  if (
    !validRange(range) ||
    +date(range.from) !== +start ||
    +date(iso(end)) !== +end
  ) {
    throw RangeError('Expected UTC day boundaries');
  }

  const prior = comparisonRange({
    range,
    zone: 'UTC',
    compare: 'previous',
    ...(unit ? { calendar: unit } : {}),
  })!;

  return {
    start: date(prior.from),
    end: date(addDays(prior.to, 1)),
    bucket,
    token: null,
  };
}

export type InternalMetric = {
  bucket: Bucket;
  buckets: ReadonlyArray<string>;
  lines: ReadonlyArray<{
    key: string;
    values: ReadonlyArray<number | null>;
    total: number | null;
  }>;
  truncated: boolean;
  total?: number | null;
  previous?: number | null;
  name?: string;
  aggregate?: 'count' | 'sum' | 'avg';
};

export function fromInternal<T extends InternalMetric>(
  input: T,
  label: (key: string) => string,
) {
  const { lines, buckets, bucket } = input;

  if (
    lines.length > 10 ||
    buckets.length > { day: 92, week: 104, month: 36 }[bucket] ||
    new Set(lines.map((l) => l.key)).size !== lines.length ||
    lines.some((l) => l.values.length !== buckets.length)
  ) {
    throw RangeError('Invalid Internal Tools vectors');
  }

  const series = lines.map((l) => ({
    id: l.key,
    label: label(l.key),
    values: l.values,
    total: l.total,
  }));

  return {
    ...input,
    series,
    rows: buckets.map((day, i) => ({
      day,
      values: series.map((s) => s.values[i] ?? null),
    })),
  };
}

export type Placement = { id: string; span: 4 | 6 | 8 | 12; hidden: boolean };

export function readLayout(
  value: unknown,
  defaults: ReadonlyArray<Placement>,
): Array<Placement> {
  if (
    !Array.isArray(value) ||
    value.length !== defaults.length ||
    new Set(value.map((v) => v?.id)).size !== defaults.length ||
    !value.every(
      (v) =>
        defaults.some((d) => d.id === v?.id) &&
        typeof v.hidden === 'boolean' &&
        [4, 6, 8, 12].includes(v.span),
    )
  ) {
    return [...defaults];
  }

  return value.map(({ id, span, hidden }) => ({ id, span, hidden }));
}

export function moveWidget(
  layout: ReadonlyArray<Placement>,
  id: string,
  by: 1 | -1,
) {
  const i = layout.findIndex((p) => p.id === id);
  const result = [...layout];

  if (i >= 0 && layout[i + by]) {
    result.splice(i + by, 0, ...result.splice(i, 1));
  }

  return result;
}

export type ChartKind = 'bar' | 'line' | 'area';

export type Choice<Id extends string = string> = {
  id: Id;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
};

export type MetricDefinition<
  M extends string = string,
  D extends string = string,
> = Choice<M> & {
  dimensions: ReadonlyArray<D>;
  aggregations: ReadonlyArray<string>;
  charts: ReadonlyArray<ChartKind>;
  /** Ordered intervals. Omit for all supported intervals. */
  buckets?: ReadonlyArray<Bucket>;
};

const intervals: ReadonlyArray<Bucket> = Object.freeze([
  'day',
  'week',
  'month',
]);

export function metricBuckets(metric: MetricDefinition): ReadonlyArray<Bucket> {
  if (metric.buckets === undefined) {
    return intervals;
  }

  if (!Array.isArray(metric.buckets)) {
    return [];
  }

  return [...new Set(metric.buckets)].filter((key) => intervals.includes(key));
}

export type ReportDefinition<
  M extends string = string,
  D extends string = string,
  F = unknown,
> = {
  version: 1;
  metric: M;
  dimension: D;
  aggregation: string;
  period: Period;
  bucket: Bucket;
  filters: F;
  chart: ChartKind;
  sort: 'asc' | 'desc';
  limit: number;
  format: 'full' | 'compact';
};

export type ReportCombination = Pick<
  ReportDefinition,
  'metric' | 'dimension' | 'aggregation' | 'bucket' | 'chart'
>;

export type Catalog = {
  /** Require weekly reports to use this ISO weekday, including restored definitions. */
  weekStart?: Weekday;
  /** Additional restrictions on a combination of individually allowed choices. */
  validateCombination?: (
    candidate: Readonly<ReportCombination>,
  ) => string | undefined;
  metrics: ReadonlyArray<MetricDefinition>;
  dimensions: ReadonlyArray<Choice>;
  zones: ReadonlyArray<string>;
  maxRows: number;
  maxBuckets: number;
  validateFilters: (filters: unknown) => boolean;
};

function combinationError(candidate: ReportCombination, catalog: Catalog) {
  const { metric, dimension, aggregation, bucket, chart } = candidate;

  try {
    return catalog.validateCombination?.({
      metric,
      dimension,
      aggregation,
      bucket,
      chart,
    });
  } catch {
    return 'Unsupported combination';
  }
}

/** Resolve the allowed intervals for a candidate grouping and visualization. */
export function reportBuckets(candidate: ReportCombination, catalog: Catalog) {
  const metric = catalog.metrics.find(
    (m) => !m.disabled && m.id === candidate.metric,
  );

  if (
    !metric ||
    !metric.dimensions.includes(candidate.dimension) ||
    !catalog.dimensions.some(
      (d) => d.id === candidate.dimension && !d.disabled,
    ) ||
    !metric.aggregations.includes(candidate.aggregation) ||
    !metric.charts.includes(candidate.chart)
  ) {
    return [];
  }

  return metricBuckets(metric).filter(
    (bucket) => !combinationError({ ...candidate, bucket }, catalog),
  );
}

/**
 * Complete a deliberate edit, keeping the chosen metric and edited field fixed.
 * Prefer the current grouping, aggregation, chart and bucket in that order.
 * Never use this to repair submitted or restored definitions automatically.
 */
export function resolveReportCombination(
  candidate: Readonly<ReportCombination>,
  catalog: Catalog,
  fixed?: 'dimension' | 'aggregation' | 'chart',
): ReportCombination | undefined {
  const metric = catalog.metrics.find(
    (m) => m.id === candidate.metric && !m.disabled,
  );

  if (!metric) {
    return;
  }

  const authorized = new Set(
    catalog.dimensions.filter((d) => !d.disabled).map((d) => d.id),
  );

  function preferred<K extends string>(
    values: ReadonlyArray<K>,
    current: K,
    locked = false,
  ): ReadonlyArray<K> {
    if (!values.includes(current)) {
      return locked ? [] : values;
    }

    return locked
      ? [current]
      : [current, ...values.filter((value) => value !== current)];
  }

  const dimensions = preferred(
    metric.dimensions,
    candidate.dimension,
    fixed === 'dimension',
  );

  const aggregations = preferred(
    metric.aggregations,
    candidate.aggregation,
    fixed === 'aggregation',
  );

  const charts = preferred(metric.charts, candidate.chart, fixed === 'chart');
  const buckets = preferred(metricBuckets(metric), candidate.bucket);

  for (const dimension of dimensions) {
    if (!authorized.has(dimension)) {
      continue;
    }

    for (const aggregation of aggregations) {
      for (const chart of charts) {
        for (const bucket of buckets) {
          const next = {
            metric: metric.id,
            dimension,
            aggregation,
            chart,
            bucket,
          };

          if (!combinationError(next, catalog)) {
            return next;
          }
        }
      }
    }
  }
}

function keys(value: unknown, allowed: Array<string>) {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).every((k) => allowed.includes(k))
  );
}

export function reportError(value: unknown, c: Catalog): string | null {
  if (
    !keys(value, [
      'version',
      'metric',
      'dimension',
      'aggregation',
      'period',
      'bucket',
      'filters',
      'chart',
      'sort',
      'limit',
      'format',
    ])
  ) {
    return 'Invalid report';
  }

  const r = value as ReportDefinition;
  const m = c.metrics.find((x) => x.id === r.metric && !x.disabled);

  if (!Object.hasOwn(r, 'filters')) {
    return 'Missing filters';
  }

  if (r.version !== 1 || !m) {
    return 'Metric or version unavailable';
  }

  if (
    !m.dimensions.includes(r.dimension) ||
    !c.dimensions.some((x) => x.id === r.dimension && !x.disabled)
  ) {
    return 'Unsupported grouping';
  }

  if (!m.aggregations.includes(r.aggregation) || !m.charts.includes(r.chart)) {
    return 'Unsupported aggregation or chart';
  }

  if (
    !Number.isInteger(r.limit) ||
    r.limit < 1 ||
    r.limit > c.maxRows ||
    !['asc', 'desc'].includes(r.sort) ||
    !['full', 'compact'].includes(r.format)
  ) {
    return 'Invalid sorting, format or limit';
  }

  const p = r.period;

  const rangeOK = (range: Range) =>
    keys(range, ['from', 'to']) && validRange(range);

  if (
    !keys(p, ['range', 'custom', 'compare', 'zone', 'calendar', 'weekStart']) ||
    !rangeOK(p.range) ||
    (p.weekStart !== undefined && !validWeekday(p.weekStart)) ||
    !c.zones.includes(p.zone) ||
    !['none', 'previous', 'week', 'month', 'year', 'custom'].includes(
      p.compare,
    ) ||
    (p.calendar !== undefined &&
      !['week', 'month', 'quarter', 'year'].includes(p.calendar)) ||
    (p.custom !== undefined && !rangeOK(p.custom)) ||
    !intervals.includes(r.bucket)
  ) {
    return 'Invalid period';
  }

  if (!metricBuckets(m).includes(r.bucket)) {
    return 'Unsupported interval for this metric';
  }

  const issue = combinationError(r, c);

  if (issue) {
    return issue;
  }

  if (
    r.bucket === 'week' &&
    c.weekStart !== undefined &&
    (p.weekStart ?? 1) !== c.weekStart
  ) {
    return 'Review the week start for this report';
  }

  try {
    bucketsOf(p.range, r.bucket, c.maxBuckets, p.weekStart);
    const before = comparisonRange(p);

    if (p.compare !== 'none' && !before) {
      return 'Select comparison dates';
    }

    if (before) {
      bucketsOf(before, r.bucket, c.maxBuckets, p.weekStart);
    }
  } catch {
    return 'Unsupported reporting range';
  }

  try {
    if (c.validateFilters(r.filters)) {
      return null;
    }
  } catch {
    return 'Invalid filters';
  }

  return 'Invalid filters';
}

export function reportEmailRows(
  rows: ReadonlyArray<{ label: string; current: string; previous: string }>,
) {
  return rows
    .map((r) => [r.label, r.current, r.previous].join(' · '))
    .join('\n');
}
