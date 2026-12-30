'use client';
import { useState } from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import type { Destination, CalendarProps } from './calendar';
import { Choice } from './display';
import {
  eventStart,
  iso,
  resolveLocal,
  shift,
  wall,
  type Entry,
  type Span,
  pickerLabels,
} from './model';

export function destination(node: Element | null): Destination | undefined {
  const hit = node?.closest<HTMLElement>('[data-drop]');

  if (hit?.dataset.drop) {
    return JSON.parse(hit.dataset.drop) as Destination;
  }
}

export function permitsMove<T>({
  props,
  row,
  next,
  resource,
}: {
  props: CalendarProps<T>;
  row: Entry<T>;
  next: Span;
  resource?: string | undefined;
}) {
  const e = row.event;
  const destination = resource ?? e.resources?.[0];

  if (!props.onMove || e.readOnly || props.readOnly) {
    return false;
  }

  // Capabilities and resource pages can refresh while a dialog is open.
  if (
    !props.allowResize &&
    next.kind === 'timed' &&
    e.kind === 'timed' &&
    Date.parse(next.end) - Date.parse(next.start) !==
      Date.parse(e.end) - Date.parse(e.start)
  ) {
    return false;
  }

  if (resource) {
    if (props.lanes && !props.lanes.some((lane) => lane.id === resource)) {
      return false;
    }

    if (
      (!props.allowReassign || !props.lanes) &&
      !e.resources?.includes(resource)
    ) {
      return false;
    }
  }

  return (
    props.canMove?.({
      record: row.record,
      previous: row.event,
      next,
      ...(destination ? { resource: destination } : {}),
    }) !== false
  );
}

export function selection(
  start: Destination,
  end: Destination,
): Destination | undefined {
  if (
    !start.start ||
    !end.start ||
    start.date !== end.date ||
    start.resource !== end.resource
  ) {
    return;
  }

  return {
    ...end,
    start: start.start < end.start ? start.start : end.start,
    end: start.start < end.start ? end.end! : start.end!,
  };
}

export function Move<T>({
  row,
  zone,
  props,
  submit,
  close,
}: {
  row: Entry<T>;
  zone: string;
  props: CalendarProps<T>;
  submit: (next: Span, resource?: string) => void;
  close: () => void;
}) {
  const e = row.event,
    l = props.labels;

  const [date, setDate] = useState(eventStart(e, zone));
  const [month, browse] = useState(date);

  function pickDate(day: string) {
    setDate(day);
    browse(day);
  }

  const [time, setTime] = useState(
    e.kind === 'timed' ? wall(e.start, zone).slice(11) : '',
  );

  const [length, resize] = useState(
    e.kind === 'timed' ? (Date.parse(e.end) - Date.parse(e.start)) / 60000 : 0,
  );

  const [resource, setResource] = useState(e.resources?.[0]);
  const [error, setError] = useState('');

  function proposal(): Span | undefined {
    try {
      if (props.disabledDate?.(date)) {
        return;
      }

      if (e.kind !== 'timed') {
        return shift(e, date, zone);
      }

      if (!(length > 0)) {
        return;
      }

      const start = resolveLocal(date + 'T' + time, zone);

      return {
        kind: 'timed',
        start,
        end: iso(Date.parse(start) + length * 60000),
      };
    } catch {
      return;
    }
  }

  const next = proposal();

  const denied =
    next &&
    ((!props.allowReassign && resource !== e.resources?.[0]) ||
      !permitsMove({ props, row, next, resource }));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-sm">
        <DialogTitle className="wrap-anywhere">
          {l?.move ?? 'Move'} · {e.title}
        </DialogTitle>
        <Picker
          timeZone="UTC"
          labels={pickerLabels()}
          weekStartsOn={props.weekStart === 7 ? 0 : (props.weekStart ?? 1)}
          mode="single"
          className="mx-auto"
          month={new Date(month)}
          onMonthChange={(next) => browse(next.toISOString().slice(0, 10))}
          selected={new Date(date)}
          disabled={(d) => !!props.disabledDate?.(d.toISOString().slice(0, 10))}
          onSelect={(d) => {
            if (d) {
              pickDate(d.toISOString().slice(0, 10));
            }
          }}
        />
        <form
          className="grid gap-3 text-sm [&_label]:grid [&_label]:gap-1.5"
          onSubmit={(ev) => {
            ev.preventDefault();

            if (!next) {
              setError('Choose a valid, unambiguous date and time.');
            } else if (!denied) {
              submit(next, resource);
            }
          }}
        >
          <label>
            Date
            <Input
              required
              type="date"
              value={date}
              onChange={(ev) => {
                if (ev.target.value) {
                  pickDate(ev.target.value);
                }
              }}
            />
          </label>
          {e.kind === 'timed' && (
            <>
              <label>
                Time · {zone}
                <Input
                  type="time"
                  step="any"
                  required
                  value={time}
                  onChange={(ev) => setTime(ev.target.value)}
                />
              </label>
              {props.allowResize && (
                <label>
                  Duration in minutes
                  <Input
                    type="number"
                    min={1}
                    required
                    value={Number.isFinite(length) ? length : ''}
                    onChange={(ev) => resize(ev.target.valueAsNumber)}
                  />
                </label>
              )}
            </>
          )}
          {props.allowReassign && props.lanes && (
            <Choice
              label="Resource"
              options={props.lanes.map((r) => ({
                value: r.id,
                label: r.label,
              }))}
              value={resource ?? ''}
              onChange={setResource}
            />
          )}
          {denied ? (
            <p role="alert">{l?.unavailable ?? 'This time is unavailable.'}</p>
          ) : (
            !next && error && <p role="alert">{error}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>
              {l?.cancel ?? 'Cancel'}
            </Button>
            <Button type="submit" disabled={!!denied}>
              {l?.save ?? 'Save move'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
