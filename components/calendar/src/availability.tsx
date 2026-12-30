'use client';
import { useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Switch } from '@kit/ui/switch';

import { TimePicker, TimezonePicker, type Control } from './controls';
import {
  addDays,
  formatDay,
  validHours,
  validSchedule,
  weekdays,
  type Hours,
  type Schedule,
  type Weekday,
  pickerLabels,
} from './model';

const business = { start: '09:00', end: '17:00' };

function Intervals({ value, onChange, label }: Control<Array<Hours>>) {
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
        <p role="alert" className="text-destructive text-xs">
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
  const paused = useRef(new Map<Weekday, Array<Hours>>());

  const [undo, setUndo] = useState<{
    before: Schedule['rules'];
    after: Schedule['rules'];
  }>();

  const [copy, setCopy] = useState<Weekday>();

  function replace(days: Array<Weekday>, hours: Array<Hours>, bulk = false) {
    const rules = value.rules.filter((r) => !days.includes(r.weekday));

    for (const weekday of days) {
      for (const h of hours) {
        rules.push({ weekday, start: h.start, end: h.end });
      }
    }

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
                  if (!enabled) {
                    paused.current.set(w, hours);
                  }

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
                    <p className="text-muted-foreground my-2 text-xs">
                      {hours.map((h) => h.start + ' – ' + h.end).join(', ')}.
                      Replaces hours on the chosen days.
                    </p>
                    <Button
                      type="button"
                      disabled={!targets.length || !validHours(hours)}
                      className="h-auto w-full flex-col py-2 whitespace-normal"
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
                            <span className="text-muted-foreground text-xs">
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
              <span className="text-muted-foreground flex min-h-8 items-center">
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
  const previous = useRef(new Map<string, Array<Hours>>());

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
                if (d) {
                  onChange(
                    [
                      ...value,
                      { date: d.toISOString().slice(0, 10), intervals: [] },
                    ].sort((a, b) => a.date.localeCompare(b.date)),
                  );
                }

                set(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      {value.map((o) => {
        const change = (intervals: Array<Hours>) =>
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
                  if (closed) {
                    previous.current.set(o.date, o.intervals);
                  }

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
