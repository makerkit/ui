export const presets = {
  today: 'Today',
  yesterday: 'Yesterday',
  tomorrow: 'Tomorrow',
  last7Days: 'Last 7 days',
  last30Days: 'Last 30 days',
  thisWeek: 'This week',
  lastWeek: 'Last week',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  thisYear: 'This year',
  lastYear: 'Last year',
  next7Days: 'Next 7 days',
  next30Days: 'Next 30 days',
  thisQuarter: 'This quarter',
  lastQuarter: 'Last quarter',
  nextQuarter: 'Next quarter',
  monthToDate: 'Month to date',
  yearToDate: 'Year to date',
};
export type Days = { start: string; end: string };
export type Preset = { label: string; range: (today: string) => Days };
export interface Clock {
  now: Date;
  zone?: string;
  weekStart?: number;
}
const dayMs = 86400000;

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function isDay(value: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    value >= '0001-01-01' &&
    value < '9999-01-01' &&
    Number.isFinite(Date.parse(value)) &&
    iso(new Date(value)) === value
  );
}
/** Explicit-offset ISO timestamps only. Never infer the runtime's local zone. */
export function instantTime(value: unknown): number | undefined {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : undefined;
  }

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      value,
    ) ||
    !isDay(value.slice(0, 10))
  ) {
    return undefined;
  }

  const time = Date.parse(value);
  return Number.isFinite(time) ? time : undefined;
}
export function dayInZone(instant: Date, zone = 'UTC') {
  if (zone === 'UTC') {
    return iso(instant);
  }

  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}
// Find the first instant of a civil day, even when a zone skips midnight.
function midnight(day: string, zone: string) {
  const utc = Date.parse(day);

  if (zone === 'UTC') {
    return new Date(utc);
  }

  const format = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  let low = utc - 2 * dayMs,
    high = utc + 2 * dayMs;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);

    if (format.format(mid) < day) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return new Date(low);
}
export function dayBounds(days: Days, zone = 'UTC') {
  if (!isDay(days.start) || !isDay(days.end) || days.end < days.start) {
    throw Error('Invalid day range');
  }

  return {
    start: midnight(days.start, zone),
    end: midnight(iso(new Date(Date.parse(days.end) + dayMs)), zone),
  };
}
export function relativeDays(
  token: string,
  { now, zone = 'UTC', weekStart = 1 }: Clock,
  custom: Record<string, Preset> = {},
): Days {
  if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6) {
    throw Error('Invalid week start');
  }

  const today = dayInZone(now, zone);

  if (Object.hasOwn(custom, token)) {
    return custom[token]!.range(today);
  }

  const date = new Date(today);

  function shift(delta: number) {
    return iso(new Date(+date + dayMs * delta));
  }

  function span(from: number, to = from) {
    return { start: shift(from), end: shift(to) };
  }

  const week = -((date.getUTCDay() + 7 - weekStart) % 7);
  const month = date.getUTCMonth();
  const quarter = month - (month % 3);

  function months(start: number, count?: number) {
    const first = new Date(today);
    first.setUTCMonth(start, 1);
    const last = new Date(today);

    if (count) {
      last.setUTCMonth(start + count, 0);
    }

    return { start: iso(first), end: iso(last) };
  }

  switch (token) {
    case 'today':
      return span(0);
    case 'yesterday':
      return span(-1);
    case 'tomorrow':
      return span(1);
    case 'last7Days':
      return span(-6, 0);
    case 'last30Days':
      return span(-29, 0);
    case 'next7Days':
      return span(0, 6);
    case 'next30Days':
      return span(0, 29);
    case 'thisWeek':
      return span(week, week + 6);
    case 'lastWeek':
      return span(week - 7, week - 1);
    case 'thisMonth':
      return months(month, 1);
    case 'lastMonth':
      return months(month - 1, 1);
    case 'thisYear':
      return months(0, 12);
    case 'lastYear':
      return months(-12, 12);
    case 'monthToDate':
      return months(month);
    case 'yearToDate':
      return months(0);
    case 'thisQuarter':
      return months(quarter, 3);
    case 'lastQuarter':
      return months(quarter - 3, 3);
    case 'nextQuarter':
      return months(quarter + 3, 3);
    default:
      throw Error('Unknown relative date');
  }
}
