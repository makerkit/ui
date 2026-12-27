'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Switch } from '@kit/ui/switch';
import { Textarea } from '@kit/ui/textarea';

import {
  DurationPicker,
  TimePicker,
  TimezonePicker,
  type Control,
} from './controls';
import { Choice } from './display';
import {
  addDays,
  civil,
  clock,
  day,
  formatDay,
  iso,
  occurrences,
  resolveLocal,
  validHours,
  validSchedule,
  wall,
  weekdays,
  zoned,
  type EventData,
  type Hours,
  type Recurrence,
  type Schedule,
  type Weekday,
  pickerLabels,
} from './model';

export function RecurrenceEditor({
  value,
  onChange,
  start,
  disabled,
  conflictIndex,
  frequencies = ['daily', 'weekly'],
}: Control<Recurrence> & {
  start: string;
  conflictIndex?: number | undefined;
  frequencies?: Recurrence['frequency'][];
}) {
  let preview: string[] = [],
    error = '';
  try {
    preview = occurrences(start, value);
  } catch (e) {
    error = e instanceof Error ? e.message : 'Review the session dates.';
  }
  return (
    <fieldset disabled={!!disabled} className="grid min-w-0 gap-3 text-sm">
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <span className="font-medium">Frequency</span>
          <Choice
            label="Frequency"
            options={frequencies.map((f) => ({
              value: f,
              label: f === 'daily' ? 'Daily' : 'Weekly',
            }))}
            value={value.frequency}
            onChange={(frequency) => onChange({ ...value, frequency })}
          />
        </div>
        <label className="grid gap-1.5 font-medium">
          Occurrences
          <Input
            className="h-8 w-24"
            type="number"
            required
            aria-label="Occurrences"
            min={2}
            max={52}
            value={value.count || ''}
            onChange={(e) =>
              onChange({ ...value, count: Number(e.target.value) })
            }
          />
        </label>
        <div className="grid min-w-0 gap-1.5">
          <span className="font-medium">Time zone</span>
          <TimezonePicker
            at={start}
            value={value.timeZone}
            onChange={(timeZone) => onChange({ ...value, timeZone })}
          />
        </div>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <p>
            Every{' '}
            {value.frequency === 'daily'
              ? 'day'
              : formatDay(civil(start, value.timeZone), 'en', {
                  weekday: 'long',
                })}{' '}
            at {clock(start, value.timeZone)} · {value.count} sessions
          </p>
          <ol className="max-h-56 divide-y overflow-auto overscroll-contain rounded-lg border text-sm tabular-nums">
            {preview.map((s, i) => (
              <li
                key={s}
                className={
                  'flex flex-wrap items-center justify-between gap-2 px-3 py-2 ' +
                  (conflictIndex === i
                    ? 'bg-destructive/5 font-medium text-destructive'
                    : '')
                }
              >
                <span>
                  {formatDay(civil(s, value.timeZone), 'en', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
                <time dateTime={s}>{clock(s, value.timeZone, 'en', true)}</time>
                {conflictIndex === i && <span>Unavailable</span>}
              </li>
            ))}
          </ol>
          {preview.some(
            (t) =>
              zoned(t, value.timeZone).offset !==
              zoned(start, value.timeZone).offset,
          ) && (
            <small>
              Clocks change during this series. Local times stay the same.
              Repeated times after the first session use the earlier offset.
            </small>
          )}
        </>
      )}
    </fieldset>
  );
}

export type Draft = {
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  timeZone: string;
  participants?: string[];
  resources?: string[];
  recurrence?: Recurrence;
};
export function eventSpan(draft: Draft) {
  const { start, end, timeZone } = draft;
  if (draft.allDay) {
    const date = start.slice(0, 10),
      until = end.slice(0, 10);
    day(date);
    day(until);
    if (until <= date)
      throw RangeError('Choose an exclusive end after the first day.');
    return { kind: 'allDay', date, until } as const;
  }
  const a = resolveLocal(start, timeZone),
    b = resolveLocal(end, timeZone);
  if (b <= a) throw RangeError('End must follow start.');

  return { kind: 'timed', start: a, end: b } as const;
}

export function EventEditor({
  initial,
  onSave,
  onCancel,
  readOnly,
  fields,
  description,
  allowRecurrence = false,
  version,
  onDirtyChange,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  initial: Draft;
  version?: EventData['version'];
  readOnly?: boolean;
  allowRecurrence?: boolean;
  fields?: (draft: Draft, update: (draft: Draft) => void) => ReactNode;
  description?: ReactNode;
  onCancel: () => void;
  onSave: (
    draft: Draft,
    span: ReturnType<typeof eventSpan>,
    version: EventData['version'],
  ) => Promise<void | string>;
}) {
  const [unverified, setUnverified] = useState(false);
  const [base] = useState({ initial, version }),
    [draft, set] = useState(initial);
  const [error, warn] = useState(''),
    [pending, busy] = useState(false);
  const lock = useRef(false);
  function patch(p: Partial<Draft>) {
    const next = { ...draft, ...p };
    if (next.allDay) delete next.recurrence;
    else if (next.recurrence) {
      const zone = p.recurrence?.timeZone ?? next.timeZone;
      next.timeZone = zone;
      next.recurrence = { ...next.recurrence, timeZone: zone };
    }
    set(next);
  }
  let span: ReturnType<typeof eventSpan> | undefined;
  try {
    span = eventSpan(draft);
  } catch {
    /* Keep invalid drafts editable. */
  }
  const conflict = base.version !== version;
  const dirty = JSON.stringify(base.initial) !== JSON.stringify(draft);
  useLayoutEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  return (
    <form
      data-dirty={dirty}
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current || readOnly || conflict || unverified) return;
        if (!span || !draft.title.trim()) {
          warn(
            'Check the title and time range. Skipped or repeated local times need a different time.',
          );
          return;
        }
        if (draft.recurrence && span.kind === 'timed') {
          try {
            occurrences(span.start, draft.recurrence);
          } catch {
            warn('Check the recurrence preview.');
            return;
          }
        }
        lock.current = true;
        busy(true);
        warn('');
        try {
          warn((await onSave(draft, span, base.version)) ?? '');
        } catch {
          setUnverified(true);
          warn('Save unverified. Refresh this event before retrying.');
        } finally {
          lock.current = false;
          busy(false);
        }
      }}
    >
      <fieldset
        disabled={pending || !!readOnly}
        className="grid min-w-0 gap-3 text-sm"
      >
        <label className="grid gap-1.5 font-medium">
          Title
          <Input
            required
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2">
          <Switch
            checked={draft.allDay}
            onCheckedChange={(allDay) =>
              patch({
                allDay,
                end:
                  allDay &&
                  draft.start &&
                  draft.start.slice(0, 10) === draft.end.slice(0, 10)
                    ? addDays(draft.start.slice(0, 10), 1) + 'T00:00'
                    : draft.end,
              })
            }
          />
          All day
        </label>
        {(['start', 'end'] as const).map((key) => (
          <label className="grid gap-1.5 font-medium" key={key}>
            {key === 'start' ? 'Start' : 'End'}
            {key === 'end' && draft.allDay && ' (exclusive)'}
            <Input
              required
              type={draft.allDay ? 'date' : 'datetime-local'}
              step="any"
              value={draft.allDay ? draft[key].slice(0, 10) : draft[key]}
              onChange={(e) =>
                patch({
                  [key]:
                    e.target.value +
                    (draft.allDay && e.target.value ? 'T00:00' : ''),
                })
              }
            />
          </label>
        ))}
        {!draft.allDay && (
          <>
            <TimezonePicker
              at={
                span?.kind === 'timed' ? span.start : new Date().toISOString()
              }
              value={draft.timeZone}
              onChange={(timeZone) => patch({ timeZone })}
            />
            <small>
              Changing zone keeps local hours and changes the instant.
            </small>
            {span?.kind === 'timed' && (
              <DurationPicker
                value={(Date.parse(span.end) - Date.parse(span.start)) / 60000}
                onChange={(minutes) => {
                  if (minutes > 0 && minutes <= 527040)
                    patch({
                      end: wall(
                        iso(Date.parse(span.start) + minutes * 60000),
                        draft.timeZone,
                      ),
                    });
                }}
              />
            )}
            {allowRecurrence && (
              <>
                <label className="flex gap-2">
                  <Switch
                    checked={!!draft.recurrence}
                    onCheckedChange={(checked) => {
                      const next = { ...draft };
                      if (checked)
                        next.recurrence = {
                          frequency: 'weekly',
                          timeZone: draft.timeZone,
                          count: 3,
                        };
                      else delete next.recurrence;
                      set(next);
                    }}
                  />
                  Repeat
                </label>
                {draft.recurrence && span?.kind === 'timed' && (
                  <RecurrenceEditor
                    start={span.start}
                    value={draft.recurrence}
                    onChange={(recurrence) => patch({ recurrence })}
                  />
                )}
              </>
            )}
          </>
        )}
        <label className="grid gap-1.5 font-medium">
          Location
          <Input
            value={draft.location}
            onChange={(e) => patch({ location: e.target.value })}
          />
        </label>
        {description ?? (
          <label className="grid gap-1.5 font-medium">
            Description
            <Textarea
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
        )}
        {fields?.(draft, set)}
      </fieldset>
      {(conflict || error) && (
        <p role="alert">
          {conflict
            ? 'Event changed. Reopen it to review the latest version.'
            : error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </Button>
        {!readOnly && (
          <Button type="submit" disabled={pending || conflict || unverified}>
            {pending ? 'Saving…' : 'Save event'}
          </Button>
        )}
      </div>
    </form>
  );
}

const business = { start: '09:00', end: '17:00' };
function Intervals({ value, onChange, label }: Control<Hours[]>) {
  return (
    <div className="grid min-w-0 gap-1.5">
      {value.map((h, i) => (
        <div key={i} className="flex items-center gap-1.5">
          {(['start', 'end'] as const).map((key) => (
            <div key={key} className="flex min-w-0 items-center gap-1.5">
              {key === 'end' && (
                <span aria-hidden className="text-muted-foreground">
                  –
                </span>
              )}
              <TimePicker
                label={label + ' ' + key + ' ' + (i + 1)}
                end={key === 'end'}
                value={h[key]}
                onChange={(text) =>
                  onChange(
                    value.map((r, n) => (i === n ? { ...r, [key]: text } : r)),
                  )
                }
              />
            </div>
          ))}
          <Button
            type="button"
            size="icon"
            className="text-muted-foreground hover:text-destructive"
            aria-label={'Remove interval ' + (i + 1) + ' for ' + label}
            variant="ghost"
            onClick={() => onChange(value.filter((_, n) => n !== i))}
          >
            ×
          </Button>
        </div>
      ))}
      {!validHours(value) && (
        <p role="alert" className="text-xs text-destructive">
          Use complete non-overlapping hours within one day.
        </p>
      )}
      <Button
        type="button"
        className="h-8 w-fit text-xs font-medium"
        aria-label={'Add interval for ' + label}
        variant="ghost"
        onClick={() =>
          onChange([...value, value.length ? { start: '', end: '' } : business])
        }
      >
        + Add interval
      </Button>
    </div>
  );
}

export function AvailabilityEditor({
  value,
  onChange,
  disabled,
  locale = 'en',
}: Control<Schedule> & { locale?: string }) {
  const paused = useRef(new Map<Weekday, Hours[]>());
  const [undo, setUndo] = useState<{
    before: Schedule['rules'];
    after: Schedule['rules'];
  }>();
  const [copy, setCopy] = useState<Weekday>();
  function replace(days: Weekday[], hours: Hours[], bulk = false) {
    const rules = value.rules.filter((r) => !days.includes(r.weekday));
    for (const weekday of days)
      for (const h of hours)
        rules.push({ weekday, start: h.start, end: h.end });
    rules.sort((a, b) => a.weekday - b.weekday);
    if (bulk) {
      setUndo({ before: value.rules, after: rules });
      setCopy(undefined);
    }
    onChange({ ...value, rules });
  }
  const name = (w: Weekday) =>
    formatDay(addDays('2027-01-03', w), locale, { weekday: 'long' });
  return (
    <fieldset
      disabled={!!disabled}
      className="@container min-w-0 divide-y text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <h3 className="font-semibold">Weekly hours</h3>
        <TimezonePicker
          value={value.timeZone}
          onChange={(timeZone) => onChange({ ...value, timeZone })}
          disabled={!!disabled}
        />
      </div>
      {weekdays.map((w) => {
        const hours = value.rules.filter((r) => r.weekday === w);
        const targets = weekdays.filter(
          (d) => d <= 5 && d !== w && value.rules.some((r) => r.weekday === d),
        );
        return (
          <div
            key={w}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-3 @lg:grid-cols-[9rem_minmax(0,1fr)_auto]"
          >
            <label className="flex min-h-8 min-w-0 items-center gap-2 font-medium wrap-anywhere">
              <Switch
                checked={!!hours.length}
                onCheckedChange={(enabled) => {
                  if (!enabled) paused.current.set(w, hours);
                  replace(
                    [w],
                    enabled ? (paused.current.get(w) ?? [business]) : [],
                  );
                }}
              />
              {name(w)}
            </label>
            {hours.length ? (
              <>
                <div className="col-span-2 row-start-2 min-w-0 @lg:col-span-1 @lg:col-start-2 @lg:row-start-1">
                  <Intervals
                    label={name(w)}
                    value={hours}
                    onChange={(h) => replace([w], h)}
                  />
                </div>
                <Popover
                  open={copy === w}
                  onOpenChange={(open) => setCopy(open ? w : undefined)}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        className="col-start-2 row-start-1 ms-auto h-8 text-xs @lg:col-start-3"
                        aria-label={'Copy hours from ' + name(w)}
                        variant="outline"
                        disabled={!!disabled}
                      />
                    }
                  >
                    Copy hours
                  </PopoverTrigger>
                  <PopoverContent className="max-h-[75dvh] w-64 overflow-auto">
                    <p className="text-sm font-medium">Copy {name(w)} hours</p>
                    <p className="my-2 text-xs text-muted-foreground">
                      {hours.map((h) => h.start + ' – ' + h.end).join(', ')}.
                      Replaces hours on the chosen days.
                    </p>
                    <Button
                      type="button"
                      disabled={!targets.length || !validHours(hours)}
                      className="h-auto w-full flex-col whitespace-normal py-2"
                      onClick={() => replace(targets, hours, true)}
                    >
                      Apply to open weekdays
                      <span className="text-xs font-normal">
                        {targets.map(name).join(', ')}
                      </span>
                    </Button>
                    <div className="mt-2 grid">
                      {weekdays
                        .filter((d) => d !== w)
                        .map((d) => (
                          <Button
                            key={d}
                            type="button"
                            variant="ghost"
                            className="justify-between"
                            disabled={!validHours(hours)}
                            onClick={() => replace([d], hours, true)}
                          >
                            {name(d)}{' '}
                            <span className="text-xs text-muted-foreground">
                              {value.rules.some((r) => r.weekday === d)
                                ? 'Replace'
                                : 'Open day'}
                            </span>
                          </Button>
                        ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </>
            ) : (
              <span className="flex min-h-8 items-center text-muted-foreground">
                Unavailable
              </span>
            )}
          </div>
        );
      })}
      {undo?.after === value.rules && (
        <div role="status" className="flex items-center justify-between py-2">
          Hours copied{' '}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              onChange({ ...value, rules: undo.before });
              setUndo(undefined);
            }}
          >
            Undo copy
          </Button>
        </div>
      )}
      {!validSchedule(value) && (
        <p role="alert">Review the schedule before saving.</p>
      )}
    </fieldset>
  );
}

export function ScheduleOverrides({
  value,
  onChange,
  disabled,
  today,
}: Control<Schedule['overrides']> & { today?: string }) {
  const [open, set] = useState(false);
  const previous = useRef(new Map<string, Hours[]>());
  return (
    <fieldset disabled={!!disabled} className="grid min-w-0 gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Date exceptions</h3>
        <Popover open={open} onOpenChange={set}>
          <PopoverTrigger
            render={
              <Button type="button" variant="outline" disabled={!!disabled} />
            }
          >
            Add exception
          </PopoverTrigger>
          <PopoverContent className="w-auto">
            <Picker
              timeZone="UTC"
              labels={pickerLabels()}
              mode="single"
              {...(today ? { defaultMonth: new Date(today) } : {})}
              disabled={(d) =>
                value.some((o) => o.date === d.toISOString().slice(0, 10))
              }
              onSelect={(d) => {
                if (d)
                  onChange(
                    [
                      ...value,
                      { date: d.toISOString().slice(0, 10), intervals: [] },
                    ].sort((a, b) => a.date.localeCompare(b.date)),
                  );
                set(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      {value.map((o) => {
        const change = (intervals: Hours[]) =>
          onChange(value.map((row) => (o === row ? { ...o, intervals } : row)));
        return (
          <div
            key={o.date}
            className="flex min-w-0 flex-wrap items-start gap-2 border-t py-3"
          >
            <time className="flex min-h-8 items-center font-medium">
              {formatDay(o.date)}
            </time>
            <label className="flex min-h-8 items-center gap-2">
              <Switch
                checked={!o.intervals.length}
                aria-label={'Closed ' + o.date}
                onCheckedChange={(closed) => {
                  if (closed) previous.current.set(o.date, o.intervals);
                  change(
                    closed ? [] : (previous.current.get(o.date) ?? [business]),
                  );
                }}
              />
              Closed
            </label>
            {!!o.intervals.length && (
              <div className="order-last w-full">
                <Intervals
                  label={o.date}
                  value={o.intervals}
                  onChange={change}
                />
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              className="ms-auto h-8 text-xs"
              aria-label={'Remove exception ' + o.date}
              onClick={() => {
                previous.current.delete(o.date);
                onChange(value.filter((r) => r !== o));
              }}
            >
              Remove exception
            </Button>
          </div>
        );
      })}
    </fieldset>
  );
}
