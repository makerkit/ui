export type Quantity = number | bigint;
export type MetricSummary = { value: number | null; previous?: number | null };
export type Bucket = 'day' | 'week' | 'month';
export type MetricSeries = {
  id: string;
  label: string;
  values: readonly (number | null)[];
  total?: number | null;
};
export type MetricResult = {
  bucket: Bucket;
  buckets: readonly string[];
  series: readonly MetricSeries[];
  truncated?: boolean;
};
export type Category = {
  id: string;
  label: string;
  value: number;
  previous?: number | null;
  color?: string;
};
export type ValueFormat = (
  | {
      type:
        | 'integer'
        | 'decimal'
        | 'percent'
        | 'ratio'
        | 'duration'
        | 'bytes'
        | 'compact'
        | 'unit';
    }
  | { type: 'currency'; currency: string; minor?: boolean }
) & { precision?: number; prefix?: string; suffix?: string };
export type Format =
  | ValueFormat
  | ((value: Quantity, locale: string, compact: boolean) => string);
export type Direction = 'higher' | 'lower' | 'neutral';
export type Comparison = 'relative' | 'absolute' | 'points';
const formats = new Map<string, Intl.NumberFormat>();
function numbers(locale: string, options: Intl.NumberFormatOptions) {
  const key = JSON.stringify([locale, options]);
  let nf = formats.get(key);
  if (!nf) {
    nf = new Intl.NumberFormat(locale, options);
    if (formats.size >= 100) formats.clear();
    formats.set(key, nf);
  }
  return nf;
}
export function coordinate(n: Quantity) {
  if (
    typeof n === 'bigint' &&
    (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER))
  )
    return null;
  return Number.isFinite(Number(n)) &&
    Math.abs(Number(n)) <= Number.MAX_SAFE_INTEGER
    ? Number(n)
    : null;
}
export function formatMetricValue(
  value: Quantity | null | undefined,
  format: Format = { type: 'decimal' },
  locale = 'en-US',
  compact = false,
) {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value)))
    return '—';
  if (typeof format === 'function') return format(value, locale, compact);
  const { type, precision, prefix = '', suffix = '' } = format;
  const options: Intl.NumberFormatOptions = {
    notation: compact || type === 'compact' ? 'compact' : 'standard',
  };
  let raw: number | bigint | string = value;
  let unit = '';
  if (format.type === 'currency') {
    options.style = 'currency';
    options.currency = format.currency;
    if (format.minor) {
      if (typeof value === 'number' && !Number.isSafeInteger(value))
        throw RangeError('Expected integer minor units');
      const digits =
        numbers(locale, {
          style: 'currency',
          currency: format.currency,
        }).resolvedOptions().maximumFractionDigits ?? 2;
      const s = String(value)
        .replace('-', '')
        .padStart(digits + 1, '0');
      if (digits)
        raw =
          (value < 0 ? '-' : '') + s.slice(0, -digits) + '.' + s.slice(-digits);
    }
  } else {
    options.maximumFractionDigits = type === 'integer' ? 0 : 2;
    if (type === 'percent') options.style = 'percent';
    if (type === 'ratio') unit = ':1';
    if (type === 'duration') {
      const n = coordinate(value);
      if (n === null) return numbers(locale, {}).format(value) + ' s';
      const seconds = Math.abs(n);
      const parts = [
        Math.floor(seconds / 3600),
        Math.floor(seconds / 60) % 60,
        seconds % 60,
      ];
      const text = parts
        .map((p, i) =>
          p || (!seconds && i === 2)
            ? numbers(locale, { maximumFractionDigits: precision ?? 2 }).format(
                p,
              ) + ['h', 'm', 's'][i]
            : null,
        )
        .filter(Boolean)
        .join(' ');
      return prefix + (n < 0 ? '−' : '') + text + suffix;
    }
    if (type === 'bytes') {
      const n = coordinate(value);
      if (n === null) return numbers(locale, {}).format(value) + ' B';
      const scale = Math.min(
        5,
        Math.floor(Math.log10(Math.max(1, Math.abs(n))) / 3),
      );
      raw = n / 1000 ** scale;
      unit = ' ' + ['B', 'kB', 'MB', 'GB', 'TB', 'PB'][scale];
    }
  }
  if (precision !== undefined) {
    options.minimumFractionDigits = precision;
    options.maximumFractionDigits = precision;
  } else if (options.notation === 'compact') options.maximumFractionDigits = 1;
  // ECMA-402 accepts exact decimal strings, including sub-unit negative amounts.
  return (
    prefix +
    numbers(locale, options).format(raw as number | bigint) +
    unit +
    suffix
  );
}
export function changeOf({ value, previous }: MetricSummary) {
  if (value == null || !previous) return null;
  const result = (value - previous) / Math.abs(previous);
  return Number.isFinite(result) ? result : null;
}
export function compare(
  summary: MetricSummary,
  mode: Comparison = 'relative',
  direction: Direction = 'higher',
) {
  const { value, previous } = summary;
  if (value == null || previous == null) return null;
  const delta = value - previous;
  let amount: number | null = delta;
  if (mode === 'points') amount = delta * 100;
  if (mode === 'relative')
    amount = previous === 0 && value === 0 ? 0 : changeOf(summary);
  if (amount === null || !Number.isFinite(amount)) return null;
  const sign = direction === 'lower' ? -1 : 1;
  return {
    amount,
    trend: Math.sign(delta),
    desirability: direction === 'neutral' ? 0 : Math.sign(delta * sign),
  };
}
export function ratio(sum: number, count: number) {
  return count > 0 && Number.isFinite(sum / count) ? sum / count : null;
}
export function weightedAverage(
  rows: readonly { sum: number; count: number }[],
) {
  return ratio(
    rows.reduce((s, r) => s + r.sum, 0),
    rows.reduce((s, r) => s + r.count, 0),
  );
}
export function seriesColor(id: string, color?: string) {
  if (
    color &&
    /^(?:#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})|var\(--[a-z][\w-]*\))$/i.test(
      color,
    )
  )
    return color;
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return 'var(--chart-' + String(1 + (hash % 5)) + ')';
}
export type Range = { from: string; to: string };
export type ComparePeriod =
  | 'none'
  | 'previous'
  | 'week'
  | 'month'
  | 'year'
  | 'custom';
export type Period = {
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
  if (compare === 'none') return null;
  if (compare === 'custom') return custom ?? null;
  const length = (+date(to) - +date(from)) / 86400000 + 1;
  const unit = compare === 'previous' ? calendar : compare;
  if (!unit) return { from: addDays(from, -length), to: addDays(from, -1) };
  if (unit === 'week') return { from: addDays(from, -7), to: addDays(to, -7) };
  const months = { month: -1, quarter: -3, year: -12 }[unit];
  const start = shift(from, months);
  if (compare !== 'previous') return { from: start, to: shift(to, months) };
  const end = addDays(start, length - 1);
  return { from: start, to: end >= from ? addDays(from, -1) : end };
}
export function bucketStart(day: string, bucket: Bucket) {
  if (bucket === 'month') return day.slice(0, 7) + '-01';
  return bucket === 'week'
    ? addDays(day, -((date(day).getUTCDay() + 6) % 7))
    : day;
}
export function bucketsOf(range: Range, bucket: Bucket, limit = 500) {
  if (!validRange(range)) throw RangeError('Invalid reporting range');
  const days: string[] = [];
  for (
    let d = bucketStart(range.from, bucket);
    d <= range.to;
    d = bucket === 'month' ? shift(d, 1) : addDays(d, bucket === 'week' ? 7 : 1)
  ) {
    if (days.length >= limit) throw RangeError('Too many buckets');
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
    if (dates.size > 50) dates.clear();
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
  )
    throw RangeError('Expected UTC day boundaries');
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
  buckets: readonly string[];
  lines: readonly {
    key: string;
    values: readonly (number | null)[];
    total: number | null;
  }[];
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
  )
    throw RangeError('Invalid Internal Tools vectors');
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
  defaults: readonly Placement[],
): Placement[] {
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
  )
    return [...defaults];
  return value.map(({ id, span, hidden }) => ({ id, span, hidden }));
}
export function moveWidget(
  layout: readonly Placement[],
  id: string,
  by: 1 | -1,
) {
  const i = layout.findIndex((p) => p.id === id);
  const result = [...layout];
  if (i >= 0 && layout[i + by])
    result.splice(i + by, 0, ...result.splice(i, 1));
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
  dimensions: readonly D[];
  aggregations: readonly string[];
  charts: readonly ChartKind[];
};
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
export type Catalog = {
  metrics: readonly MetricDefinition[];
  dimensions: readonly Choice[];
  zones: readonly string[];
  maxRows: number;
  maxBuckets: number;
  validateFilters: (filters: unknown) => boolean;
};
function keys(value: unknown, allowed: string[]) {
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
  )
    return 'Invalid report';
  const r = value as ReportDefinition;
  const m = c.metrics.find((x) => x.id === r.metric && !x.disabled);
  if (!Object.hasOwn(r, 'filters')) return 'Missing filters';
  if (r.version !== 1 || !m) return 'Metric or version unavailable';
  if (
    !m.dimensions.includes(r.dimension) ||
    !c.dimensions.some((x) => x.id === r.dimension && !x.disabled)
  )
    return 'Unsupported grouping';
  if (!m.aggregations.includes(r.aggregation) || !m.charts.includes(r.chart))
    return 'Unsupported aggregation or chart';
  if (
    !Number.isInteger(r.limit) ||
    r.limit < 1 ||
    r.limit > c.maxRows ||
    !['asc', 'desc'].includes(r.sort) ||
    !['full', 'compact'].includes(r.format)
  )
    return 'Invalid sorting, format or limit';
  const p = r.period;
  const rangeOK = (range: Range) =>
    keys(range, ['from', 'to']) && validRange(range);
  if (
    !keys(p, ['range', 'custom', 'compare', 'zone', 'calendar']) ||
    !rangeOK(p.range) ||
    !c.zones.includes(p.zone) ||
    !['none', 'previous', 'week', 'month', 'year', 'custom'].includes(
      p.compare,
    ) ||
    (p.calendar !== undefined &&
      !['week', 'month', 'quarter', 'year'].includes(p.calendar)) ||
    (p.custom !== undefined && !rangeOK(p.custom)) ||
    !['day', 'week', 'month'].includes(r.bucket)
  )
    return 'Invalid period';
  try {
    bucketsOf(p.range, r.bucket, c.maxBuckets);
    const before = comparisonRange(p);
    if (p.compare !== 'none' && !before) return 'Select comparison dates';
    if (before) bucketsOf(before, r.bucket, c.maxBuckets);
  } catch {
    return 'Unsupported reporting range';
  }
  try {
    if (c.validateFilters(r.filters)) return null;
  } catch {
    return 'Invalid filters';
  }
  return 'Invalid filters';
}

export function reportEmailRows(
  rows: readonly { label: string; current: string; previous: string }[],
) {
  return rows
    .map((r) => [r.label, r.current, r.previous].join(' · '))
    .join('\n');
}
