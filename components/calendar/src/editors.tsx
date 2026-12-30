'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Switch } from '@kit/ui/switch';
import { Textarea } from '@kit/ui/textarea';

import { DurationPicker, TimezonePicker, type Control } from './controls';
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
  wall,
  zoned,
  type EventData,
  type Recurrence,
} from './model';
export { AvailabilityEditor, ScheduleOverrides } from './availability';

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
  frequencies?: Array<Recurrence['frequency']>;
}) {
  let preview: Array<string> = [],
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
                    ? 'bg-destructive/5 text-destructive font-medium'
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
  participants?: Array<string>;
  resources?: Array<string>;
  recurrence?: Recurrence;
};

export function eventSpan(draft: Draft) {
  const { start, end, timeZone } = draft;

  if (draft.allDay) {
    const date = start.slice(0, 10),
      until = end.slice(0, 10);

    day(date);
    day(until);

    if (until <= date) {
      throw RangeError('Choose an exclusive end after the first day.');
    }

    return { kind: 'allDay', date, until } as const;
  }

  const a = resolveLocal(start, timeZone),
    b = resolveLocal(end, timeZone);

  if (b <= a) {
    throw RangeError('End must follow start.');
  }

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

    if (next.allDay) {
      delete next.recurrence;
    } else if (next.recurrence) {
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

        if (lock.current || readOnly || conflict || unverified) {
          return;
        }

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
              {...(span?.kind === 'timed' ? { at: span.start } : {})}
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
                  if (minutes > 0 && minutes <= 527040) {
                    patch({
                      end: wall(
                        iso(Date.parse(span.start) + minutes * 60000),
                        draft.timeZone,
                      ),
                    });
                  }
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

                      if (checked) {
                        next.recurrence = {
                          frequency: 'weekly',
                          timeZone: draft.timeZone,
                          count: 3,
                        };
                      } else {
                        delete next.recurrence;
                      }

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
