'use client';
import { useId, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { useCurrentTime } from './current-time';
import {
  addDays,
  clock,
  day,
  formatDay,
  startWeek,
  type Weekday,
  validTime,
  zoned,
  pickerLabels,
} from './model';

export type Control<T> = {
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  label?: string;
};
export type DateRange = { from: string; to: string };

export function presets(
  today: string,
  weekStart: Weekday = 1,
): Record<string, DateRange> {
  const date = day(today);
  const week = startWeek(today, weekStart);
  const month = date.with({ day: 1 });

  const relative = (a: number, b: number) => ({
    from: addDays(today, a),
    to: addDays(today, b),
  });

  const months = (offset: number, length = 1) => {
    const start = month.add({ months: offset });

    return {
      from: start.toString(),
      to: start.add({ months: length }).subtract({ days: 1 }).toString(),
    };
  };

  return {
    Today: relative(0, 0),
    Yesterday: relative(-1, -1),
    'This week': { from: week, to: addDays(week, 6) },
    'Last week': { from: addDays(week, -7), to: addDays(week, -1) },
    'This month': months(0),
    'Last month': months(-1),
    'Next 7 days': relative(0, 6),
    'Next 30 days': relative(0, 29),
    'Last 30 days': relative(-29, 0),
    'This quarter': months(-((date.month - 1) % 3), 3),
    'This year': months(1 - date.month, 12),
  };
}

export function DateRangePicker({
  value,
  onChange,
  label = 'Choose dates',
  min,
  max,
  disabled,
  disabledDate,
  months = 1,
  locale,
  today: providedToday,
  weekStart = 1,
  choices: providedChoices,
}: Control<DateRange | null> & {
  min?: string;
  max?: string;
  disabledDate?: (date: string) => boolean;
  months?: 1 | 2;
  locale?: string;
  today?: string;
  weekStart?: Weekday;
  choices?: Record<string, DateRange>;
}) {
  const [open, set] = useState(false);
  const today = useCurrentTime(providedToday).slice(0, 10);
  const choices = providedChoices ?? presets(today, weekStart);
  const [draft, update] = useState(value);
  const [month, setMonth] = useState(value?.from ?? today);

  const invalid = (d: string) =>
    !!((min && d < min) || (max && d > max) || disabledDate?.(d));

  function allowed(r: DateRange) {
    if (invalid(r.from) || invalid(r.to) || r.from > r.to) {
      return false;
    }

    if (disabledDate) {
      for (let d = r.from; d < r.to; d = addDays(d, 1)) {
        if (invalid(d)) {
          return false;
        }
      }
    }

    return true;
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        update(value);
        setMonth(value?.from ?? today);
        set(v);
      }}
    >
      <PopoverTrigger
        render={
          <Button type="button" variant="outline" disabled={!!disabled} />
        }
      >
        {value
          ? formatDay(value.from, locale) + ' – ' + formatDay(value.to, locale)
          : label}
      </PopoverTrigger>

      <PopoverContent className="max-h-[85dvh] w-auto max-w-[95vw] overflow-auto overscroll-contain">
        <div className="flex flex-wrap gap-3">
          <div className="flex max-h-24 max-w-full flex-wrap gap-1 overflow-auto sm:grid sm:max-h-72">
            {Object.entries(choices).map(([name, r]) => (
              <Button
                key={name}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={draft?.from === r.from && draft?.to === r.to}
                className="aria-pressed:bg-muted justify-start"
                disabled={!allowed(r)}
                onClick={() => {
                  update(r);
                  setMonth(r.from);
                }}
              >
                {name}
              </Button>
            ))}
          </div>

          <Picker
            mode="range"
            weekStartsOn={weekStart === 7 ? 0 : weekStart}
            timeZone="UTC"
            labels={pickerLabels(locale)}
            numberOfMonths={months}
            month={new Date(month)}
            onMonthChange={(d) => setMonth(d.toISOString().slice(0, 10))}
            today={new Date(today)}
            disabled={(d) => invalid(d.toISOString().slice(0, 10))}
            selected={
              draft
                ? {
                    from: new Date(draft.from),
                    to: draft.to ? new Date(draft.to) : undefined,
                  }
                : undefined
            }
            onSelect={(_, date) => {
              const d = date.toISOString().slice(0, 10);

              update(
                !draft || draft.to
                  ? { from: d, to: '' }
                  : {
                      from: d < draft.from ? d : draft.from,
                      to: d < draft.from ? draft.from : d,
                    },
              );
            }}
          />
        </div>

        <div className="bg-popover sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t pt-3">
          {draft && (
            <span
              role="status"
              className="text-muted-foreground me-auto text-xs"
            >
              {formatDay(draft.from, locale)} –{' '}
              {draft.to ? formatDay(draft.to, locale) : 'Choose end date'}
            </span>
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange(null);
              set(false);
            }}
          >
            Clear
          </Button>

          <Button type="button" variant="outline" onClick={() => set(false)}>
            Cancel
          </Button>

          <Button
            type="button"
            disabled={!draft?.to || !allowed(draft)}
            onClick={() => {
              onChange(draft);
              set(false);
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function TimePicker({
  value,
  onChange,
  label = 'Time',
  disabled,
  min = '00:00',
  max,
  step = 1,
  end = false,
  disabledTime,
  locale,
  hour12,
}: Control<string> & {
  min?: string;
  max?: string;
  step?: number;
  end?: boolean;
  disabledTime?: (time: string) => boolean;
  locale?: string;
  hour12?: boolean;
}) {
  const id = useId();

  if (!Number.isInteger(step) || step < 1 || step > 1440) {
    throw RangeError('Choose a step from 1 to 1440 minutes');
  }

  const valid = (s: string) =>
    validTime(s, end) &&
    s >= min &&
    s <= (max ?? '24:00') &&
    !disabledTime?.(s) &&
    (+s.slice(0, 2) * 60 + +s.slice(-2)) % step === 0;

  const fmt = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    ...(hour12 === undefined ? {} : { hour12 }),
  });

  const display = (s: string) =>
    s === '24:00' ? s : fmt.format(new Date('2000-01-01T' + s + 'Z'));

  const error = value !== '' && !valid(value);
  const increment = step * Math.ceil(15 / step);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Input
        type="text"
        list={id}
        className="h-8 w-24 max-w-full tabular-nums"
        placeholder="HH:MM"
        value={value}
        aria-label={label}
        aria-invalid={error}
        disabled={!!disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') {
            return;
          }

          e.preventDefault();
          const up = e.key === 'ArrowUp';
          const boundary = up ? -1 : 1441;

          const current = validTime(value, end)
            ? Number(value.slice(0, 2)) * 60 + Number(value.slice(-2))
            : boundary;

          const next = up
            ? (Math.floor(current / step) + 1) * step
            : (Math.ceil(current / step) - 1) * step;

          for (let n = next; n >= 0 && n <= 1440; n += up ? step : -step) {
            const t = minutes(n);

            if (valid(t)) {
              onChange(t);
              break;
            }
          }
        }}
      />
      <datalist id={id}>
        {Array.from({ length: Math.floor(1440 / increment) + 1 }, (_, n) =>
          minutes(n * increment),
        )
          .filter(valid)
          .map((t) => (
            <option key={t} value={t}>
              {display(t)}
            </option>
          ))}
      </datalist>
      {error ? (
        <span role="alert" className="text-destructive text-xs">
          Check time
        </span>
      ) : (
        value && hour12 !== undefined && <small>{display(value)}</small>
      )}
    </div>
  );
}
function minutes(n: number) {
  return (
    String(Math.floor(n / 60)).padStart(2, '0') +
    ':' +
    String(n % 60).padStart(2, '0')
  );
}

export function DurationPicker({
  value,
  onChange,
  min = 1,
  max = 527040,
  choices = [15, 30, 45, 60, 90, 120],
  disabled,
  label = 'Duration in minutes',
}: Control<number> & { min?: number; max?: number; choices?: Array<number> }) {
  const id = useId();

  return (
    <label className="grid gap-1 text-sm">
      {label}
      <span className="flex items-center gap-2">
        <Input
          type="number"
          list={id}
          min={min}
          max={max}
          step={1}
          required
          className="h-8 w-28 tabular-nums"
          disabled={!!disabled}
          value={value || ''}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="text-muted-foreground text-xs">
          {value > 0 &&
            Number.isInteger(value) &&
            [
              Math.floor(value / 60) ? Math.floor(value / 60) + ' hr' : '',
              value % 60 ? (value % 60) + ' min' : '',
            ]
              .filter(Boolean)
              .join(' ')}
        </span>
      </span>
      <datalist id={id}>
        {choices
          .filter((n) => n >= min && n <= max)
          .map((n) => (
            <option key={n} value={n} />
          ))}
      </datalist>
    </label>
  );
}

export function TimezonePicker({
  value,
  onChange,
  allowed,
  suggested = [],
  label = 'Time zone',
  at: suppliedAt,
  disabled,
  preview = true,
}: Control<string> & {
  allowed?: Array<string>;
  suggested?: Array<string>;
  at?: string;
  preview?: boolean;
}) {
  const [open, set] = useState(false),
    [query, search] = useState(''),
    [device] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
    at = useCurrentTime(suppliedAt);

  const name = value.replaceAll('_', ' ');
  const offset = value === 'UTC' ? '' : 'UTC' + zoned(at, value).offset;

  const zones = open
    ? [
        ...new Set([
          device,
          ...suggested,
          value,
          'UTC',
          ...(allowed ??
            Intl.supportedValuesOf('timeZone').map((id) =>
              id === 'Asia/Katmandu' ? 'Asia/Kathmandu' : id,
            )),
        ]),
      ].filter(
        (z) =>
          z &&
          (!allowed || allowed.includes(z)) &&
          z
            .replaceAll('_', ' ')
            .toLowerCase()
            .includes(query.toLowerCase().replaceAll('_', ' ')),
      )
    : [];

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        set(v);
        search('');
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            disabled={!!disabled}
            className="h-auto min-h-8 max-w-full min-w-0 justify-between gap-2 py-1.5"
            aria-label={label + ' ' + name + (offset ? ' · ' + offset : '')}
          />
        }
      >
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-start leading-5">
          <span className="wrap-anywhere whitespace-normal">{name}</span>
          {offset && (
            <span className="text-muted-foreground text-xs tabular-nums">
              {offset}
            </span>
          )}
        </span>
        <svg
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </PopoverTrigger>
      <PopoverContent>
        <Input
          aria-label="Find time zone"
          placeholder="City or region"
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              e.currentTarget.parentElement?.querySelector('button')?.focus();
            }
          }}
        />
        <div
          className="grid max-h-64 grid-cols-1 overflow-auto overscroll-contain"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const el = e.target as HTMLElement;

              if (e.key === 'ArrowUp' && !el.previousElementSibling) {
                el.parentElement?.parentElement
                  ?.querySelector('input')
                  ?.focus();

                return;
              }

              (
                (e.key === 'ArrowDown'
                  ? el.nextElementSibling
                  : el.previousElementSibling) as HTMLElement | null
              )?.focus();
            }
          }}
        >
          {!zones.length && 'No matching zones'}
          {zones.slice(0, 60).map((z) => (
            <Button
              type="button"
              key={z}
              variant={z === value ? 'secondary' : 'ghost'}
              className="h-8 min-w-0 justify-between text-xs tabular-nums"
              onClick={() => {
                onChange(z);
                set(false);
              }}
            >
              <span className="truncate">
                {z.replaceAll('_', ' ')}
                {device === z ? ' (device)' : ''}
              </span>
              {preview ? clock(at, z, 'en', true) : 'UTC' + zoned(at, z).offset}
            </Button>
          ))}
          {zones.length > 60 && <small>Search to narrow the list</small>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
