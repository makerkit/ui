'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Switch } from '@kit/ui/switch';

import {
  addDays,
  bounds,
  clock,
  civil,
  formatDay,
  zoned,
  clockRange,
  iso,
  personalSchedule,
  startWeek,
  type Weekday,
  type OverlayQuery,
  type PersonalEvent,
  type PersonalInterval,
} from './model';
import type { Slot } from './resources';

export type CalendarSource = {
  /** Change this for each viewer, account or access revision. */
  scope: string;
  calendars: ReadonlyArray<{ id: string; label: string }>;
  load: (
    query: OverlayQuery,
    signal: AbortSignal,
  ) => Promise<ReadonlyArray<PersonalEvent>>;
  /** App-owned connection or account controls. */
  manage?: ReactNode;
};

export type OverlayController = {
  source: CalendarSource;
  enabled: boolean;
  calendarIds: ReadonlyArray<string>;
  setEnabled: (enabled: boolean) => void;
  setCalendarIds: (ids: ReadonlyArray<string>) => void;
};

export function useCalendarOverlay(source: CalendarSource): OverlayController {
  const [preferences, set] = useState<{
    scope: string;
    enabled: boolean;
    ids: ReadonlyArray<string>;
  }>();

  if (preferences && preferences.scope !== source.scope) {
    set(undefined);
  }

  const ids = source.calendars.map((c) => c.id);
  const current = preferences?.scope === source.scope ? preferences : undefined;

  const calendarIds = current
    ? ids.filter((id) => current.ids.includes(id))
    : ids;

  const enabled = !!current?.enabled && calendarIds.length > 0;

  return {
    source,
    enabled,
    calendarIds,
    setEnabled(next) {
      set({
        scope: source.scope,
        enabled: next,
        ids: calendarIds.length ? calendarIds : ids,
      });
    },
    setCalendarIds(next) {
      set({ scope: source.scope, enabled: next.length > 0, ids: next });
    },
  };
}

export type OverlayWeek =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; schedule: ReturnType<typeof personalSchedule> };

export function useOverlayWeek(
  overlay: OverlayController | undefined,
  date: string,
  ...[timeZone, refresh = 0, weekStart = 1]: [
    timeZone: string,
    refresh?: number,
    weekStart?: Weekday,
  ]
): OverlayWeek | undefined {
  const [attempt, retry] = useState(0);

  const [page, save] = useState<{
    key: string;
    schedule?: ReturnType<typeof personalSchedule>;
  }>();

  const from = overlay?.enabled ? startWeek(date, weekStart) : undefined;

  const query: OverlayQuery | undefined =
    from && overlay
      ? {
          from,
          until: addDays(from, 7),
          timeZone,
          calendarIds: overlay.calendarIds,
        }
      : undefined;

  const key = JSON.stringify([overlay?.source.scope, query, refresh, attempt]);
  // A new callback identity alone must not restart a request on each parent render.
  const request = useRef({ query, load: overlay?.source.load });

  useEffect(() => {
    request.current = { query, load: overlay?.source.load };
  });

  if (page && page.key !== key) {
    save(undefined);
  }

  useEffect(() => {
    const { query, load } = request.current;

    if (!query || !load) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    async function read(
      input: OverlayQuery,
      loadEvents: CalendarSource['load'],
    ) {
      try {
        const events = await loadEvents(input, signal);

        if (!signal.aborted) {
          save({ key, schedule: personalSchedule(events, input) });
        }
      } catch {
        if (!signal.aborted) {
          save({ key });
        }
      }
    }

    void read(query, load);
    return () => controller.abort();
  }, [key]);

  if (!query) {
    return;
  }

  if (page?.key !== key) {
    return { status: 'loading' };
  }

  if (!page.schedule) {
    return { status: 'error', retry: () => retry((n) => n + 1) };
  }

  return { status: 'ready', schedule: page.schedule };
}

export function CalendarOverlay({
  overlay,
  week,
}: {
  overlay: OverlayController;
  week: OverlayWeek | undefined;
}) {
  const { source, enabled, calendarIds, setEnabled, setCalendarIds } = overlay;

  if (!source.calendars.length) {
    return <>{source.manage}</>;
  }

  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="flex min-h-8 cursor-pointer items-center gap-2 font-medium">
          <Switch checked={enabled} onCheckedChange={setEnabled} />
          Overlay my calendar
        </label>
        {enabled && (
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-2"
                  aria-description="Choose calendars to check"
                />
              }
            >
              {calendarIds.length}{' '}
              {calendarIds.length === 1 ? 'calendar' : 'calendars'}
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                aria-hidden
              >
                <path d="m2 4 4 4 4-4" strokeWidth="1.5" />
              </svg>
            </PopoverTrigger>
            <PopoverContent className="grid max-h-[70dvh] w-64 gap-2 overflow-auto p-3 text-sm">
              <strong className="font-medium">My calendars</strong>
              {source.calendars.map((c) => {
                const selected = calendarIds.includes(c.id);

                return (
                  <label
                    key={c.id}
                    className="flex min-h-9 cursor-pointer items-center justify-between gap-2 wrap-anywhere"
                  >
                    {c.label}
                    <Switch
                      checked={selected}
                      onCheckedChange={(next) =>
                        setCalendarIds(
                          next
                            ? [...calendarIds, c.id]
                            : calendarIds.filter((id) => id !== c.id),
                        )
                      }
                    />
                  </label>
                );
              })}
              {source.manage}
            </PopoverContent>
          </Popover>
        )}
        {week?.status === 'loading' && (
          <span role="status" className="text-foreground/75 text-xs">
            Checking your calendar…
          </span>
        )}
        {week?.status === 'ready' && (
          <span className="text-foreground/75 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span>Only visible to you</span>
            <span className="inline-flex items-center gap-1">
              <ConflictMark inline /> Calendar conflict
            </span>
          </span>
        )}
      </div>
      {week?.status === 'error' && (
        <div
          role="alert"
          className="bg-muted flex flex-wrap items-center gap-2 rounded-lg p-2"
        >
          Calendar unavailable. Times are unchecked.
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={week.retry}
          >
            Retry calendar
          </Button>
        </div>
      )}
    </div>
  );
}

export function PersonalAgenda({
  week,
  date,
  timeZone,
  locale,
}: {
  week: OverlayWeek | undefined;
  date: string;
  timeZone: string;
  locale?: string | undefined;
}) {
  if (week?.status !== 'ready') {
    return null;
  }

  const events = week.schedule.onDay(date);

  return (
    <div className="bg-muted/25 grid gap-1.5 rounded-lg border p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="font-medium">My calendar</span>
        {!events.length && (
          <span className="text-foreground/75">No events</span>
        )}
      </div>
      {events.length > 0 && (
        <div className="grid max-h-32 gap-1.5 overflow-auto">
          {events.map((e, i) => (
            <div
              key={i}
              className="border-primary/40 flex flex-wrap items-baseline justify-between gap-x-2 border-s-2 ps-2 wrap-anywhere"
            >
              <span className="font-medium">
                {e.title}
                {!e.busy && ' · Free'}
              </span>
              <span className="text-foreground/75 tabular-nums">
                {eventTime(e, timeZone, locale)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function eventTime(event: PersonalInterval, zone: string, locale?: string) {
  return event.allDay
    ? 'All day'
    : clockRange(iso(event.start), iso(event.end), zone, locale);
}

export function conflictLabel(week: OverlayWeek | undefined, slot: Slot) {
  if (week?.status !== 'ready') {
    return;
  }

  const events = week.schedule.conflicts(slot);

  if (events.length) {
    return 'Overlaps ' + events.map((e) => e.title).join(', ');
  }
}

export const conflictStyle =
  'relative border-destructive/30 bg-destructive/5 hover:bg-destructive/10 dark:bg-destructive/10';
export function ConflictMark({ inline = false }: { inline?: boolean }) {
  return (
    <svg
      className={
        'text-destructive size-2.5 ' +
        (inline ? '' : 'absolute end-1.5 top-1.5')
      }
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M2 10 10 2" strokeLinecap="round" />
    </svg>
  );
}

export function ConflictNotice({
  week,
  slot,
}: {
  week: OverlayWeek | undefined;
  slot: Slot;
}) {
  if (!week) {
    return null;
  }

  const label = conflictLabel(week, slot);

  if (label) {
    return (
      <p
        role="status"
        className="rounded-lg bg-amber-500/10 p-3 text-sm wrap-anywhere text-amber-900 dark:text-amber-200"
      >
        <strong className="block font-medium">Calendar conflict</strong>
        {label}. You can still choose this time.
      </p>
    );
  }

  if (week.status === 'ready' && !week.schedule.covers(slot)) {
    return (
      <p role="status" className="text-sm">
        This time extends beyond the week checked. Review the rest of the
        appointment in your calendar.
      </p>
    );
  }

  if (week.status !== 'ready') {
    return (
      <p role="status" className="text-muted-foreground text-xs">
        {week.status === 'error'
          ? 'Your calendar could not be checked.'
          : 'Checking your calendar…'}
      </p>
    );
  }

  return null;
}

/** Align matching local start times across the week. Collapse to day groups on phones. */
export function PersonalWeek({
  weekStart = 1,
  date,
  timeZone,
  locale,
  slots,
  schedule,
  onSelect,
}: {
  date: string;
  timeZone: string;
  locale?: string | undefined;
  weekStart?: Weekday;
  slots: ReadonlyArray<Slot>;
  schedule: ReturnType<typeof personalSchedule>;
  onSelect: (slot: Slot) => void;
}) {
  const first = startWeek(date, weekStart);

  type Cell = {
    minute: number;
    events: Array<PersonalInterval>;
    slots: Array<Slot>;
  };

  const times = new Set<number>();
  const byDay = new Map<string, Array<Slot>>();

  for (const slot of slots) {
    if (slot.disabled) {
      continue;
    }

    const key = civil(slot.startsAt, timeZone);
    const group = byDay.get(key) ?? [];
    group.push(slot);
    byDay.set(key, group);
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(first, index);
    const dayBounds = bounds(day, timeZone);
    const cells = new Map<number, Cell>();

    function cell(start: number) {
      const minute = Math.floor((start - dayBounds.start) / 60000);
      const bucket = cells.get(minute) ?? { minute, events: [], slots: [] };
      cells.set(minute, bucket);
      times.add(minute);
      return bucket;
    }

    const options = byDay.get(day) ?? [];

    for (const slot of options) {
      cell(Date.parse(slot.startsAt)).slots.push(slot);
    }

    for (const e of schedule.onDay(day)) {
      cell(Math.max(dayBounds.start, e.start)).events.push(e);
    }

    const offsets = new Set(
      options.map((s) => zoned(s.startsAt, timeZone).offset),
    );

    return {
      day,
      count: options.length,
      clear: options.filter(
        (slot) => schedule.covers(slot) && !schedule.conflicts(slot).length,
      ).length,
      offsets: offsets.size > 1,
      cells: [...cells.values()].sort((a, b) => a.minute - b.minute),
    };
  });

  const rows = new Map(
    [...times].sort((a, b) => a - b).map((minute, i) => [minute, i + 2]),
  );

  return (
    <div className="@container min-w-0">
      <div
        className="grid max-h-[60dvh] min-w-0 overflow-auto overscroll-contain rounded-lg border @2xl:grid-cols-7 @2xl:grid-rows-[var(--rows)]"
        style={
          {
            '--rows':
              'auto ' + (times.size ? 'repeat(' + times.size + ',auto)' : ''),
          } as React.CSSProperties
        }
      >
        {days.map(({ day, cells, count, clear, offsets }) => {
          const label = formatDay(day, locale, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          });

          return (
            <section
              key={day}
              aria-label={label}
              className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(6rem,100%),1fr))] content-start gap-1.5 border-b px-2 pb-2 last:border-0 @2xl:row-span-full @2xl:grid-cols-1 @2xl:grid-rows-subgrid @2xl:border-e @2xl:border-b-0 @2xl:px-1"
            >
              <h5 className="bg-background sticky top-0 z-10 order-first col-span-full flex flex-wrap items-center justify-between gap-1 py-2 text-sm font-medium @2xl:grid @2xl:justify-center @2xl:text-center @2xl:text-xs">
                {label}
                <span className="text-muted-foreground text-xs font-normal">
                  {count ? clear + ' of ' + count + ' clear' : 'No openings'}
                </span>
              </h5>
              {cells.map((c) => (
                <div
                  key={c.minute}
                  style={{ '--row': rows.get(c.minute) } as React.CSSProperties}
                  className="contents min-w-0 flex-col gap-1 @2xl:row-start-[var(--row)] @2xl:flex"
                >
                  {c.slots.map((slot) => {
                    const conflicts = schedule.conflicts(slot);

                    const note = conflicts.length
                      ? 'Overlaps ' + conflicts.map((e) => e.title).join(', ')
                      : undefined;

                    return (
                      <Button
                        key={JSON.stringify([
                          slot.startsAt,
                          slot.endsAt,
                          slot.resourceIds,
                        ])}
                        type="button"
                        variant="outline"
                        className={
                          'h-auto min-h-11 w-full flex-wrap gap-y-0.5 px-1 text-xs whitespace-normal tabular-nums ' +
                          (note ? conflictStyle : '')
                        }
                        title={note}
                        aria-label={
                          slot.remaining === undefined
                            ? undefined
                            : clock(slot.startsAt, timeZone, locale, offsets)
                        }
                        aria-description={[
                          label,
                          timeZone,
                          slot.remaining === undefined
                            ? undefined
                            : slot.remaining +
                              (slot.remaining === 1
                                ? ' seat left'
                                : ' seats left'),
                          note,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        onClick={() => onSelect(slot)}
                      >
                        {clock(slot.startsAt, timeZone, locale, offsets)}
                        {slot.remaining !== undefined && (
                          <span className="block w-full font-normal">
                            {slot.remaining} left
                          </span>
                        )}
                        {note && <ConflictMark />}
                      </Button>
                    );
                  })}
                  {c.events.map((e, i) => (
                    <div
                      key={i}
                      className="border-primary/40 bg-muted order-first col-span-full flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 rounded-md border-s-2 p-1.5 text-xs leading-tight wrap-anywhere @2xl:order-last @2xl:grid @2xl:min-h-11 @2xl:content-center"
                    >
                      <span className="font-medium">
                        {e.title}
                        {!e.busy && ' · Free'}
                      </span>
                      <span className="text-foreground/80 text-[11px] text-balance tabular-nums">
                        {eventTime(e, timeZone, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
