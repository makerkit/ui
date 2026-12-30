export type Quantity = number | bigint;

export type MetricSummary = { value: number | null; previous?: number | null };

export type Bucket = 'day' | 'week' | 'month';

export type MetricSeries = {
  id: string;
  label: string;
  values: ReadonlyArray<number | null>;
  total?: number | null;
};

export type MetricResult = {
  bucket: Bucket;
  buckets: ReadonlyArray<string>;
  series: ReadonlyArray<MetricSeries>;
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

    if (formats.size >= 100) {
      formats.clear();
    }

    formats.set(key, nf);
  }

  return nf;
}

export function coordinate(n: Quantity) {
  if (
    typeof n === 'bigint' &&
    (n > BigInt(Number.MAX_SAFE_INTEGER) || n < BigInt(Number.MIN_SAFE_INTEGER))
  ) {
    return null;
  }

  return Number.isFinite(Number(n)) &&
    Math.abs(Number(n)) <= Number.MAX_SAFE_INTEGER
    ? Number(n)
    : null;
}

export function formatMetricValue(
  value: Quantity | null | undefined,
  format: Format = { type: 'decimal' },
  ...[locale = 'en-US', compact = false]: [locale?: string, compact?: boolean]
) {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value))) {
    return '—';
  }

  if (typeof format === 'function') {
    return format(value, locale, compact);
  }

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
      if (typeof value === 'number' && !Number.isSafeInteger(value)) {
        throw RangeError('Expected integer minor units');
      }

      const digits =
        numbers(locale, {
          style: 'currency',
          currency: format.currency,
        }).resolvedOptions().maximumFractionDigits ?? 2;

      const s = String(value)
        .replace('-', '')
        .padStart(digits + 1, '0');

      if (digits) {
        raw =
          (value < 0 ? '-' : '') + s.slice(0, -digits) + '.' + s.slice(-digits);
      }
    }
  } else {
    options.maximumFractionDigits = type === 'integer' ? 0 : 2;

    if (type === 'percent') {
      options.style = 'percent';
    }

    if (type === 'ratio') {
      unit = ':1';
    }

    if (type === 'duration') {
      const n = coordinate(value);

      if (n === null) {
        return numbers(locale, {}).format(value) + ' s';
      }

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

      if (n === null) {
        return numbers(locale, {}).format(value) + ' B';
      }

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
  } else if (options.notation === 'compact') {
    options.maximumFractionDigits = 1;
  }
  // ECMA-402 accepts exact decimal strings, including sub-unit negative amounts.
  return (
    prefix +
    numbers(locale, options).format(raw as number | bigint) +
    unit +
    suffix
  );
}

export function changeOf({ value, previous }: MetricSummary) {
  if (value == null || !previous) {
    return null;
  }

  const result = (value - previous) / Math.abs(previous);
  return Number.isFinite(result) ? result : null;
}

export function compare(
  summary: MetricSummary,
  mode: Comparison = 'relative',
  direction: Direction = 'higher',
) {
  const { value, previous } = summary;

  if (value == null || previous == null) {
    return null;
  }

  const delta = value - previous;
  let amount: number | null = delta;

  if (mode === 'points') {
    amount = delta * 100;
  }

  if (mode === 'relative') {
    amount = previous === 0 && value === 0 ? 0 : changeOf(summary);
  }

  if (amount === null || !Number.isFinite(amount)) {
    return null;
  }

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
  rows: ReadonlyArray<{ sum: number; count: number }>,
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
  ) {
    return color;
  }

  let hash = 0;

  for (const c of id) {
    hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  }

  return 'var(--chart-' + String(1 + (hash % 5)) + ')';
}
