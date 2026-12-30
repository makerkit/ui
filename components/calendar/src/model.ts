import { Temporal } from 'temporal-polyfill/implementation';

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type View = 'month' | 'week' | 'day' | 'agenda';
export type Span =
  | { kind: 'date'; date: string }
  | { kind: 'allDay'; date: string; until: string }
  | { kind: 'timed'; start: string; end: string };
export type EventData = Span & {
  id: string;
  title: string;
  subtitle?: string;
  status?: string;
  location?: string;
  participants?: ReadonlyArray<string>;
  resources?: ReadonlyArray<string>;
  color?: 'accent' | 'positive' | 'warning' | 'neutral';
  readOnly?: boolean;
  version?: number | string;
};
export type Source<T> = { events: ReadonlyArray<T> } & (
  | { getEvent: (record: T) => EventData }
  | { events: ReadonlyArray<T & EventData>; getEvent?: never }
);
export function entries<T>(source: Source<T>) {
  return source.events.map((record) => ({
    record,
    event: source.getEvent ? source.getEvent(record) : (record as EventData),
  }));
}
export type Entry<T> = { record: T; event: EventData };
export const weekdays: Array<Weekday> = [1, 2, 3, 4, 5, 6, 7];
export function day(value: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) {
    throw RangeError('Expected YYYY-MM-DD');
  }

  return Temporal.PlainDate.from(value);
}
export const addDays = (date: string, days: number) =>
  day(date).add({ days }).toString();
export const weekday = (date: string) => day(date).dayOfWeek as Weekday;
export function startWeek(date: string, first: Weekday = 1) {
  return addDays(date, -((weekday(date) - first + 7) % 7));
}
export function navigate(date: string, view: View, step: number) {
  if (view === 'month') {
    return day(date).add({ months: step }).toString();
  }

  return addDays(date, step * { day: 1, week: 7, agenda: 30 }[view]);
}
export function range(date: string, view: View, first: Weekday = 1) {
  const month = day(date).with({ day: 1 });
  let from = date;

  if (view === 'month') {
    from = startWeek(month.toString(), first);
  }

  if (view === 'week') {
    from = startWeek(date, first);
  }

  const until =
    view === 'month'
      ? addDays(
          startWeek(
            month.add({ months: 1 }).subtract({ days: 1 }).toString(),
            first,
          ),
          7,
        )
      : navigate(from, view, 1);

  const days = Array.from(
    { length: day(from).until(day(until)).days },
    (_, i) => addDays(from, i),
  );

  return { from, until, days };
}
export type Range = ReturnType<typeof range>;
export const iso = (ms: number) => new Date(ms).toISOString();
export const instant = (text: string) =>
  Temporal.Instant.from(text).epochMilliseconds;
export const zoned = (text: string, zone: string) =>
  Temporal.Instant.from(text).toZonedDateTimeISO(zone);
export const civil = (text: string, zone: string) =>
  zoned(text, zone).toPlainDate().toString();
export function wall(text: string, zone: string) {
  return zoned(text, zone)
    .toPlainDateTime()
    .toString({ smallestUnit: 'millisecond' });
}
export function resolveLocal(text: string, zone: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:[0-5]\d(\.\d{1,3})?)?$/.test(text)) {
    throw RangeError('Invalid local date and time');
  }

  return iso(
    Temporal.PlainDateTime.from(text).toZonedDateTime(zone, {
      disambiguation: 'reject',
    }).epochMilliseconds,
  );
}
export function bounds(date: string, zone: string) {
  const d = day(date);

  return {
    start: d.toZonedDateTime(zone).epochMilliseconds,
    end: d.add({ days: 1 }).toZonedDateTime(zone).epochMilliseconds,
  };
}
export function formatDay(
  date: string,
  locale = 'en',
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
) {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(date));
}
const clocks = new Map<string, Intl.DateTimeFormat>();

function clockFormat(zone: string, locale = 'en', offset = false) {
  const key = [zone, locale, offset].join('|');
  let fmt = clocks.get(key);

  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
      ...(offset ? { timeZoneName: 'shortOffset' } : {}),
    });

    if (clocks.size >= 64) {
      clocks.clear();
    }

    clocks.set(key, fmt);
  }

  return fmt;
}
export function clock(
  value: string,
  zone: string,
  ...[locale = 'en', offset = false]: [locale?: string, offset?: boolean]
) {
  return clockFormat(zone, locale, offset).format(new Date(value));
}
export function clockRange(
  start: string,
  end: string,
  ...[zone, locale = 'en', showOffset = false]: [
    zone: string,
    locale?: string,
    showOffset?: boolean,
  ]
) {
  const from = zoned(start, zone);
  const to = zoned(end, zone);
  const transition = showOffset || from.offset !== to.offset;

  if (from.toPlainDate().equals(to.toPlainDate()) && !transition) {
    return clockFormat(zone, locale).formatRange(
      new Date(start),
      new Date(end),
    );
  }

  const label = (value: string) =>
    formatDay(civil(value, zone), locale, { month: 'short', day: 'numeric' }) +
    ' ' +
    clock(value, zone, locale, transition);

  if (from.toPlainDate().equals(to.toPlainDate())) {
    return (
      clock(start, zone, locale, true) + ' – ' + clock(end, zone, locale, true)
    );
  }

  return label(start) + ' – ' + label(end);
}
export function eventStart(e: Span, zone: string) {
  return e.kind === 'timed' ? civil(e.start, zone) : e.date;
}
export function indexDays<T>(
  rows: Array<Entry<T>>,
  days: Array<string>,
  ...[zone, compare]: [zone: string, compare?: (a: T, b: T) => number]
) {
  const map = new Map<string, Array<Entry<T>>>();

  if (!rows.length) {
    return map;
  }

  const times = days.map((d) => ({ d, ...bounds(d, zone) }));
  const checked = new Set(days);

  function checkDate(date: string) {
    if (checked.has(date)) {
      return;
    }

    day(date);
    checked.add(date);
  }

  for (const row of rows) {
    const e = row.event;

    if (e.kind !== 'timed') {
      checkDate(e.date);
    }

    if (e.kind === 'allDay') {
      checkDate(e.until);
    }

    const a = e.kind === 'timed' ? instant(e.start) : 0,
      b = e.kind === 'timed' ? instant(e.end) : 0;

    if (
      (e.kind === 'timed' && a >= b) ||
      (e.kind === 'allDay' && e.until <= e.date)
    ) {
      throw RangeError('Invalid event interval');
    }

    for (const { d, start, end } of times) {
      let visible = false;

      if (e.kind === 'timed') {
        visible = start < end && a < end && b > start;
      }

      if (e.kind === 'date') {
        visible = e.date === d;
      }

      if (e.kind === 'allDay') {
        visible = e.date <= d && e.until > d;
      }

      if (visible) {
        const bucket = map.get(d) ?? [];
        bucket.push(row);
        map.set(d, bucket);
      }
    }
  }

  for (const bucket of map.values()) {
    bucket.sort((a, b) =>
      compare ? compare(a.record, b.record) : order(a.event, b.event),
    );
  }

  return map;
}
function order(a: EventData, b: EventData) {
  return (
    (a.kind === 'timed' ? Date.parse(a.start) : -Infinity) -
      (b.kind === 'timed' ? Date.parse(b.start) : -Infinity) ||
    a.id.localeCompare(b.id)
  );
}
export function overflow(
  loaded: number,
  limit: number,
  ...[partial = false, total]: [partial?: boolean, total?: number]
) {
  const hidden = Math.max(0, (total ?? loaded) - Math.min(loaded, limit));

  return hidden
    ? String(hidden) + (partial && total === undefined ? '+' : '')
    : '';
}
export type Interval = { start: number; end: number; id: string };
export function layout<T extends Interval>(
  items: Array<T>,
  from: number,
  until: number,
) {
  const result = items
    .map((item) => ({
      item,
      start: Math.max(from, item.start),
      end: Math.min(until, item.end),
      column: 0,
      columns: 1,
    }))
    .filter((i) => i.start < i.end)
    .sort(
      (a, b) =>
        a.start - b.start ||
        b.end - a.end ||
        a.item.id.localeCompare(b.item.id),
    );

  let ends: Array<number> = [],
    first = 0,
    edge = -Infinity;

  function finish(i: number) {
    for (let j = first; j < i; j++) {
      result[j]!.columns = ends.length;
    }

    ends = [];
    first = i;
  }

  result.forEach((box, i) => {
    if (box.start >= edge) {
      finish(i);
    }

    const free = ends.findIndex((end) => end <= box.start);
    box.column = free < 0 ? ends.length : free;
    ends[box.column] = box.end;
    edge = Math.max(edge, box.end);
  });

  finish(result.length);
  return result;
}
export function slotsForDay(
  date: string,
  zone: string,
  ...[step = 30, hours = [0, 24]]: [step?: number, hours?: [number, number]]
) {
  if (
    !Number.isInteger(step) ||
    step < 1 ||
    step > 1440 ||
    !hours.every(Number.isInteger) ||
    hours[0] < 0 ||
    hours[1] > 24 ||
    hours[0] >= hours[1]
  ) {
    throw RangeError('Invalid grid');
  }

  const d = day(date);

  function boundary(hour: number) {
    if (hour === 24) {
      return d.add({ days: 1 }).toZonedDateTime(zone);
    }

    const wallTime = d.toPlainDateTime({ hour });
    const local = wallTime.toZonedDateTime(zone);
    // A boundary in a gap starts at the transition, even for partial-hour gaps.
    if (!wallTime.equals(local.toPlainDateTime())) {
      return (
        local.add({ nanoseconds: 1 }).getTimeZoneTransition('previous') ?? local
      );
    }

    return local;
  }

  const start = boundary(hours[0]).epochMilliseconds;
  const end = boundary(hours[1]).epochMilliseconds;
  const slots: Array<Interval> = [];

  for (let t = start; t < end; t += step * 60000) {
    slots.push({ id: iso(t), start: t, end: Math.min(end, t + step * 60000) });
  }

  return slots;
}
export function shift(
  e: Span,
  date: string,
  ...[zone, at]: [zone: string, at?: string]
): Span {
  if (e.kind === 'date') {
    return { kind: 'date', date };
  }

  if (e.kind === 'allDay') {
    return {
      kind: 'allDay',
      date,
      until: addDays(date, day(e.date).until(day(e.until)).days),
    };
  }

  const start = at ?? resolveLocal(date + wall(e.start, zone).slice(10), zone);

  return {
    kind: 'timed',
    start,
    end: iso(instant(start) + instant(e.end) - instant(e.start)),
  };
}
export type Hours = { start: string; end: string };
export type Schedule = {
  timeZone: string;
  rules: Array<Hours & { weekday: Weekday }>;
  overrides: Array<{ date: string; intervals: Array<Hours> }>;
};
export function validTime(s: string, end = false) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) || (end && s === '24:00');
}
export function validHours(values: Array<Hours>) {
  return [...values]
    .sort((a, b) => a.start.localeCompare(b.start))
    .every(
      ({ start, end }, i, list) =>
        validTime(start) &&
        validTime(end, true) &&
        start < end &&
        (!i || list[i - 1]!.end <= start),
    );
}
export function validSchedule(value: Schedule) {
  try {
    if (!/^[a-z]/i.test(value.timeZone)) {
      return false;
    }

    new Intl.DateTimeFormat('en', { timeZone: value.timeZone });

    return (
      value.rules.every((r) => weekdays.includes(r.weekday)) &&
      weekdays.every((w) =>
        validHours(value.rules.filter((r) => r.weekday === w)),
      ) &&
      new Set(value.overrides.map((o) => day(o.date).toString())).size ===
        value.overrides.length &&
      value.overrides.every((o) => validHours(o.intervals))
    );
  } catch {
    return false;
  }
}
export type Recurrence = {
  frequency: 'daily' | 'weekly';
  count: number;
  timeZone: string;
};
export function occurrences(start: string, r: Recurrence) {
  if (r.frequency !== 'daily' && r.frequency !== 'weekly') {
    throw RangeError('Choose daily or weekly recurrence');
  }

  if (!Number.isInteger(r.count) || r.count < 2 || r.count > 52) {
    throw RangeError('Choose 2 to 52 occurrences');
  }

  const local = wall(start, r.timeZone);

  return Array.from({ length: r.count }, (_, i) => {
    if (!i) {
      return start;
    }

    const date = addDays(
      local.slice(0, 10),
      i * (r.frequency === 'weekly' ? 7 : 1),
    );

    try {
      const at = Temporal.PlainDateTime.from(date + local.slice(10));

      const value = at.toZonedDateTime(r.timeZone, {
        disambiguation: 'earlier',
      });

      if (!at.equals(value.toPlainDateTime())) {
        throw RangeError();
      }

      return iso(value.epochMilliseconds);
    } catch {
      throw RangeError(
        'Check occurrence ' +
          (i + 1) +
          ' on ' +
          date +
          ' across the clock change',
      );
    }
  });
}

// Numeric day labels match the text rendered by the host date picker.
export function pickerLabels(locale?: string) {
  return {
    labelDayButton: (date: Date, modifiers: Record<string, boolean>) =>
      formatDay(date.toISOString().slice(0, 10), locale, {
        dateStyle: 'full',
      }) + (modifiers.selected ? ', selected' : ''),
  };
}

/** Viewer-local civil days or absolute instants. Omit titles for free/busy-only access. */
export type PersonalEvent = Span & {
  calendarId: string;
  title?: string;
  busy?: boolean;
};
export type OverlayQuery = {
  calendarIds: ReadonlyArray<string>;
  from: string;
  until: string;
  timeZone: string;
};
export type PersonalInterval = {
  calendarId: string;
  title: string;
  busy: boolean;
  allDay: boolean;
  start: number;
  end: number;
};

/** Index selected calendars separately from the bookable slots. */
export function personalSchedule(
  events: ReadonlyArray<PersonalEvent>,
  query: OverlayQuery,
) {
  const { from, until, timeZone } = query;
  const selected = new Set(query.calendarIds);
  const first = bounds(from, timeZone).start;
  const last = bounds(until, timeZone).start;

  if (until <= from) {
    throw RangeError('Invalid calendar range');
  }

  const intervals: Array<PersonalInterval> = [];

  for (const event of events) {
    if (!selected.has(event.calendarId)) {
      continue;
    }

    const timed = event.kind === 'timed';

    const start = timed
      ? instant(event.start)
      : bounds(event.date, timeZone).start;

    const end = timed
      ? instant(event.end)
      : bounds(
          event.kind === 'date' ? addDays(event.date, 1) : event.until,
          timeZone,
        ).start;

    if (!timed && event.kind === 'allDay' && event.until <= event.date) {
      throw RangeError('Invalid all-day event');
    }

    if (!timed && start === end) {
      continue;
    } // A skipped civil day.
    if (!(end > start)) {
      throw RangeError('Invalid calendar event');
    }

    if (end <= first || start >= last) {
      continue;
    }

    const busy = event.busy !== false;

    intervals.push({
      start,
      end,
      busy,
      allDay: !timed,
      calendarId: event.calendarId,
      title: event.title?.trim() || (busy ? 'Busy' : 'Free'),
    });
  }

  intervals.sort((a, b) => a.start - b.start || b.end - a.end);

  function during(start: number, end: number) {
    return intervals.filter((i) => i.start < end && i.end > start);
  }

  return {
    covers(slot: { startsAt: string; endsAt: string }) {
      return instant(slot.startsAt) >= first && instant(slot.endsAt) <= last;
    },
    onDay(date: string) {
      if (date < from || date >= until) {
        return [];
      }

      const { start, end } = bounds(date, timeZone);
      return start === end ? [] : during(start, end);
    },
    conflicts(slot: { startsAt: string; endsAt: string }) {
      const start = instant(slot.startsAt),
        end = instant(slot.endsAt);

      return during(start, end).filter((i) => i.busy);
    },
  };
}
