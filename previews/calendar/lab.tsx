'use client';
import { useRef, useState } from 'react';

import {
  Agenda,
  Calendar,
  CalendarEvent,
  CalendarToolbar,
  type EventData,
  type View,
} from '@kit/calendar';
import { iso, wall, addDays, resolveLocal } from '@kit/calendar/model';
import {
  TimezonePicker,
  TimePicker,
  DateRangePicker,
  DurationPicker,
  EventEditor,
  type DateRange,
  type Draft,
} from '@kit/calendar/scheduling';
import { EntityMultiPicker, entityOption } from '@kit/entity-picker';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Switch } from '@kit/ui/switch';

import { owners } from '../kanban-preview/fixtures';

const people = owners.map((label) => ({ id: label, label }));

const roomOptions = [
  { id: 'west', label: 'West room' },
  { id: 'east', label: 'East room' },
];

const date = '2027-01-11',
  now = date + 'T10:15:00Z';

const appointments = [
  ['Discovery', '11T10:15', 60, 'accent'],
  ['Portfolio review', '11T10:30', 60, 'positive'],
  ['Launch debrief', '11T11:00', 60, 'accent'],
  ['Planning', '11T11:45', 60, 'positive'],
  ['Design review', '12T09:00', 60, 'accent'],
  ['Office hours', '12T13:00', 90, 'positive'],
  ['Site visit', '13T11:30', 90, 'warning'],
  ['Handoff', '14T09:30', 60, 'positive'],
  ['Client check-in', '14T14:00', 60, 'accent'],
  ['Team retro', '15T13:30', 60, 'warning'],
] as const;

const seed: EventData[] = appointments.map(([title, at, duration, color]) => {
  const start = Date.parse('2027-01-' + at + ':00Z');

  return {
    id: title,
    title,
    kind: 'timed',
    start: iso(start),
    end: iso(start + duration * 60000),
    color,
  };
});
export function Lab({ initial = 'week' }: { initial?: View }) {
  const [rows, set] = useState<(EventData & { description?: string })[]>(seed),
    [zone, change] = useState('UTC');

  const [view, show] = useState(initial),
    [anchor, navigate] = useState(date);

  const [state, simulate] = useState('Normal');
  const [item, open] = useState<EventData & { description?: string }>();
  const [narrow, resize] = useState(false);
  const [fixed, fixDuration] = useState(false);
  const [westOnly, restrictRooms] = useState(false);
  const [assigned, lockRoom] = useState(false);

  const [duration, length] = useState(30),
    [time, edit] = useState('10:00'),
    [dates, choose] = useState<DateRange | null>(null);

  const dirty = useRef(false);

  function mark(value: boolean) {
    dirty.current = value;
  }

  const [confirm, ask] = useState(false);

  function close() {
    if (dirty.current) ask(true);
    else open(undefined);
  }

  const locked = state === 'Read only';
  const rooms = state === 'Room hours';

  function free(resource?: string, start?: string, end?: string) {
    if (resource !== 'west' || !start || !end) return true;
    const day = wall(start, zone).slice(0, 10);

    return (
      Date.parse(end) <= Date.parse(resolveLocal(day + 'T12:00', zone)) ||
      Date.parse(start) >= Date.parse(resolveLocal(day + 'T13:00', zone))
    );
  }

  function create(
    start = resolveLocal(anchor + 'T10:00', zone),
    end = iso(Date.parse(start) + duration * 60000),
    resource = 'west',
  ) {
    open({
      id: crypto.randomUUID(),
      title: '',
      kind: 'timed',
      start,
      end,
      ...(rooms && { resources: [resource] }),
    });
  }

  const events =
    state === 'Dense'
      ? Array.from({ length: 500 }, (_, i): EventData => ({
          kind: 'date',
          title: 'Deadline ' + i,
          date: addDays('2027-01-01', i % 30),
          id: 'task' + i,
        }))
      : rows;

  const visibleEvents = rooms
    ? rows
        .filter(
          (row) =>
            row.id === 'Discovery' ||
            roomOptions.some((room) => row.resources?.includes(room.id)),
        )
        .map((row) => ({
          ...row,
          resources: row.resources?.length ? row.resources : ['west'],
        }))
    : events;

  const day = item && item.kind !== 'timed' ? item : undefined;
  const timed = item?.kind === 'timed' ? item : undefined;

  const draft: Draft = {
    title: item?.title ?? '',
    description: item?.description ?? '',
    participants: [...(item?.participants ?? [])],
    resources: [...(item?.resources ?? [])],
    timeZone: zone,
    location: item?.location ?? '',
    start: day ? day.date + 'T00:00' : wall(timed?.start ?? now, zone),
    end: day
      ? (day.kind === 'allDay' ? day.until : addDays(day.date, 1)) + 'T00:00'
      : wall(timed?.end ?? now, zone),
    allDay: !!day,
  };

  return (
    <div className={narrow ? 'max-w-sm' : 'min-w-0'}>
      <div className="flex flex-wrap items-center gap-1">
        {[
          'Normal',
          'Loading',
          'Empty',
          'Read only',
          'Room hours',
          'Reject move',
          'Version conflict',
          'Dense',
          'DST',
        ].map((s) => (
          <Button
            size="sm"
            aria-pressed={state === s}
            variant={state === s ? 'secondary' : 'ghost'}
            key={s}
            onClick={() => {
              if (state === 'DST' && s !== 'DST') change('UTC');
              simulate(s);
              navigate(s === 'DST' ? '2027-11-07' : date);

              if (s === 'Room hours') {
                change('UTC');
                show('day');
              }

              if (s === 'DST') {
                change('America/New_York');
                show('day');
              }
            }}
          >
            {s}
          </Button>
        ))}
        <label className="flex items-center gap-1 text-sm">
          <Switch checked={narrow} onCheckedChange={resize} />
          Narrow
        </label>
      </div>
      {rooms && (
        <div className="my-2 flex flex-wrap items-center gap-3 text-sm">
          <p>The west room closes from noon to 1 PM.</p>
          <label>
            <input
              type="checkbox"
              checked={fixed}
              onChange={(e) => fixDuration(e.target.checked)}
            />{' '}
            Fixed duration
          </label>
          <label>
            <input
              type="checkbox"
              checked={westOnly}
              onChange={(e) => restrictRooms(e.target.checked)}
            />{' '}
            West room only
          </label>
          <label>
            <input
              type="checkbox"
              checked={assigned}
              onChange={(e) => lockRoom(e.target.checked)}
            />{' '}
            Keep assigned room
          </label>
        </div>
      )}
      <Calendar<EventData>
        events={state === 'Empty' ? [] : visibleEvents}
        {...(rooms && {
          lanes: westOnly ? roomOptions.slice(0, 1) : roomOptions,
          hours: [9, 15] as [number, number],
          allowReassign: !assigned,
          working: (slot) => free(slot.resource, slot.start, slot.end),
          canSelectSlot: (slot) => free(slot.resource, slot.start, slot.end),
          canMove: ({ resource, next }) =>
            next.kind !== 'timed' || free(resource, next.start, next.end),
        })}
        view={view}
        date={anchor}
        timeZone={zone}
        now={now}
        onDateChange={navigate}
        onViewChange={show}
        readOnly={locked}
        loading={state === 'Loading'}
        initialHour={state === 'DST' ? 0 : 8}
        allowResize={!rooms || !fixed}
        toolbarActions={
          <>
            <TimezonePicker
              value={zone}
              onChange={change}
              at={anchor + 'T12:00Z'}
            />
            <Button disabled={locked} onClick={() => create()}>
              New event
            </Button>
          </>
        }
        onEventClick={open}
        onSelectSlot={(s) =>
          create(
            s.start ?? resolveLocal(s.date + 'T10:00', zone),
            s.end,
            s.resource,
          )
        }
        onMove={async ({ record, next, resource }) => {
          await new Promise((resolve) => setTimeout(resolve, 300));
          if (state === 'Reject move') return 'rejected';

          set((list) =>
            list.map((r) =>
              r.id === record.id
                ? {
                    ...r,
                    ...next,
                    ...(resource ? { resources: [resource] } : {}),
                  }
                : r,
            ),
          );

          return 'accepted';
        }}
      />
      <Dialog
        open={!!item}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain">
          <DialogTitle>Event details</DialogTitle>
          {item && (
            <EventEditor
              key={item.id}
              onDirtyChange={mark}
              initial={draft}
              readOnly={locked}
              fields={(value, update) => (
                <>
                  <EntityMultiPicker
                    {...entityOption}
                    label="Participants"
                    disabled={locked}
                    options={people}
                    value={value.participants ?? []}
                    onChange={(participants) =>
                      update({ ...value, participants })
                    }
                  />
                  <EntityMultiPicker
                    {...entityOption}
                    label="Resources"
                    disabled={locked}
                    options={
                      rooms
                        ? roomOptions
                        : [
                            { id: 'room', label: 'Meeting room' },
                            { id: 'screen', label: 'Presentation screen' },
                          ]
                    }
                    value={value.resources ?? []}
                    onChange={(resources) => update({ ...value, resources })}
                  />
                </>
              )}
              onCancel={close}
              onSave={async (d, span) => {
                if (state === 'Version conflict')
                  return 'Event changed. Refresh before saving.';

                if (rooms) {
                  if (d.resources?.length !== 1) return 'Choose one room.';

                  if (
                    span.kind === 'timed' &&
                    !free(d.resources[0], span.start, span.end)
                  )
                    return 'This time is unavailable.';
                }

                set((list) => [
                  ...list.filter((e) => e.id !== item.id),
                  {
                    id: item.id,
                    title: d.title,
                    location: d.location,
                    description: d.description,
                    participants: d.participants ?? [],
                    resources: d.resources ?? [],
                    ...span,
                  },
                ]);

                mark(false);
                open(undefined);
              }}
            />
          )}
          <Dialog open={confirm} onOpenChange={ask}>
            <DialogContent>
              <DialogTitle>Discard event changes?</DialogTitle>
              <p className="text-muted-foreground text-sm">
                Your edits have not been saved.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => ask(false)}>
                  Keep editing
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    ask(false);
                    open(undefined);
                    mark(false);
                  }}
                >
                  Discard changes
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>
      <details className="my-4">
        <summary className="cursor-pointer">Date and time controls</summary>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <DateRangePicker value={dates} onChange={choose} today={date} />
          <TimePicker hour12 step={15} value={time} onChange={edit} />
          <DurationPicker value={duration} onChange={length} />
        </div>
      </details>
      <details>
        <summary className="cursor-pointer">
          Standalone toolbar, event and agenda
        </summary>
        <CalendarToolbar
          date={anchor}
          view={view}
          onDateChange={navigate}
          onViewChange={show}
        />
        <CalendarEvent event={seed[0]!} variant="agenda" />
        <Agenda<EventData>
          events={rows}
          groupBy="week"
          timeZone={zone}
          onEventClick={open}
        />
      </details>
    </div>
  );
}
