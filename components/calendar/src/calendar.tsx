'use client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react';

import { Button } from '@kit/ui/button';
import { Calendar as Picker } from '@kit/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import {
  Agenda,
  CalendarEvent,
  emptyMessage,
  CalendarToolbar,
  Choice,
  type Presentation,
  type ToolbarProps,
} from './display';
import {
  civil,
  clock,
  entries,
  eventStart,
  formatDay,
  indexDays,
  iso,
  layout,
  overflow,
  range,
  resolveLocal,
  shift,
  slotsForDay,
  wall,
  weekday,
  weekdays,
  zoned,
  type Source,
  type Entry,
  type Span,
  type View,
  type Weekday,
  type EventData,
  type Range,
  pickerLabels,
} from './model';
export type Destination = {
  date: string;
  start?: string;
  end?: string;
  resource?: string;
};
export type Change<T> = {
  record: T;
  previous: EventData;
  next: Span;
  resource?: string;
  requestId: string;
};
export type Lane = {
  id: string;
  label: string;
  group?: string;
  capacity?: number;
  header?: ReactNode;
};
export type CalendarProps<T> = Source<T> &
  Presentation<T> & {
    date?: string;
    defaultDate?: string;
    view?: View;
    defaultView?: View;
    views?: readonly View[];
    now?: string;
    onDateChange?: (date: string) => void;
    onRangeChange?: (range: Range) => void;
    onViewChange?: (view: View) => void;
    visibleWeekdays?: readonly Weekday[];
    hours?: [number, number];
    interval?: number;
    initialHour?: number;
    working?: (slot: Destination) => boolean;
    disabledDate?: (date: string) => boolean;
    readOnly?: boolean;
    onSelectSlot?: (slot: Destination) => void;
    onMove?: (
      change: Change<T>,
    ) => Promise<'accepted' | 'rejected' | 'unknown'>;
    allowResize?: boolean;
    allowReassign?: boolean;
    lanes?: Lane[];
    renderDay?: (date: string) => ReactNode;
    toolbar?: (props: ToolbarProps) => ReactNode;
    toolbarActions?: ReactNode;
    compare?: (a: T, b: T) => number;
    limit?: number;
    showDayAgenda?: boolean;
    linkedResources?: boolean;
    totals?: Record<string, number>;
    loading?: boolean;
    error?: ReactNode;
    onRetry?: () => void;
  };
function destination(node: Element | null): Destination | undefined {
  const hit = node?.closest<HTMLElement>('[data-drop]');
  if (hit?.dataset.drop) return JSON.parse(hit.dataset.drop) as Destination;
}
function Move<T>({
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
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-sm">
        <DialogTitle className="wrap-anywhere">
          {l?.move ?? 'Move'} · {e.title}
        </DialogTitle>
        <Picker
          timeZone="UTC"
          labels={pickerLabels()}
          mode="single"
          className="mx-auto"
          month={new Date(month)}
          onMonthChange={(next) => browse(next.toISOString().slice(0, 10))}
          selected={new Date(date)}
          disabled={(d) => !!props.disabledDate?.(d.toISOString().slice(0, 10))}
          onSelect={(d) => {
            if (d) pickDate(d.toISOString().slice(0, 10));
          }}
        />
        <form
          className="grid gap-3 text-sm [&_label]:grid [&_label]:gap-1.5"
          onSubmit={(ev) => {
            ev.preventDefault();
            try {
              if (props.disabledDate?.(date)) throw Error();
              if (e.kind !== 'timed') submit(shift(e, date, zone), resource);
              else {
                const start = resolveLocal(date + 'T' + time, zone);
                if (!(length > 0)) throw Error();
                submit(
                  {
                    kind: 'timed',
                    start,
                    end: iso(Date.parse(start) + length * 60000),
                  },
                  resource,
                );
              }
            } catch {
              setError('Choose a valid, unambiguous date and time.');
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
                if (ev.target.value) pickDate(ev.target.value);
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
          {error && <p role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>
              {l?.cancel ?? 'Cancel'}
            </Button>
            <Button type="submit">{l?.save ?? 'Save move'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Calendar<T = EventData>(props: CalendarProps<T>) {
  const {
    labels: l = {},
    locale = 'en',
    timeZone: zone = 'UTC',
    weekStart = 1,
    visibleWeekdays = weekdays,
    limit = 3,
  } = props;
  const [tick, setTick] = useState(() => new Date().toISOString());
  useEffect(() => {
    if (props.now) return;
    const id = setInterval(() => setTick(new Date().toISOString()), 60000);
    return () => clearInterval(id);
  }, [props.now]);
  const now = props.now ?? tick,
    today = props.today ?? civil(now, zone);
  const [anchor, setAnchor] = useState(props.defaultDate ?? today),
    [mode, setMode] = useState<View>(
      props.defaultView ?? props.views?.[0] ?? 'month',
    );
  const date = props.date ?? anchor,
    view = props.view ?? mode;
  const navigate = (d: string) => {
    focusDay(d);
    setAnchor(d);
    props.onDateChange?.(d);
  };
  const switchView = (v: View) => {
    setMode(v);
    props.onViewChange?.(v);
  };
  const windowRange = useMemo(
    () => range(date, view, weekStart),
    [date, view, weekStart],
  );
  const callback = useRef(props.onRangeChange);
  useEffect(() => {
    callback.current = props.onRangeChange;
  });
  useEffect(() => {
    callback.current?.(windowRange);
  }, [windowRange, zone]);
  const days = windowRange.days.filter(
    (d) => view === 'day' || visibleWeekdays.includes(weekday(d)),
  );
  const indexed = useMemo(
    () =>
      indexDays(
        props.loading ? [] : entries<T>(props),
        windowRange.days,
        zone,
        props.compare,
      ),
    [
      props.events,
      props.loading,
      props.getEvent,
      props.compare,
      windowRange,
      zone,
    ],
  );
  const [unresolved, reconcile] = useState(
    () => new Map<string, EventData['version']>(),
  );
  function markUnresolved(event: EventData) {
    reconcile((previous) => new Map(previous).set(event.id, event.version));
  }
  const [pending, busy] = useState(''),
    [message, announce] = useState(''),
    [editing, edit] = useState<Entry<T>>();
  const [target, highlight] = useState<Destination>();
  const origin = useRef<HTMLElement | null>(null);
  const drag = useRef<{
    row?: Entry<T>;
    slot?: Destination;
    x: number;
    y: number;
    active: boolean;
  } | null>(null);
  const lock = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const [highlighted, link] = useState('');
  const [pinned, pin] = useState('');
  const [focusedDay, focusDay] = useState('');
  const activeDay =
    days.includes(focusedDay) && !props.disabledDate?.(focusedDay)
      ? focusedDay
      : undefined;
  const entryDay =
    activeDay ??
    (days.includes(date) && !props.disabledDate?.(date)
      ? date
      : days.find((d) => !props.disabledDate?.(d)));
  const [focusedSlot, focusSlot] = useState('');
  const awaiting = (e: EventData) =>
    unresolved.has(e.id) && unresolved.get(e.id) === e.version;
  const blocked = props.loading || !!props.error || props.readOnly;
  const cancel = () => {
    drag.current = null;
    highlight(undefined);
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && drag.current) {
        suppress.current = true;
        cancel();
        announce('Move cancelled');
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  function close() {
    edit(undefined);
    requestAnimationFrame(() => {
      if (origin.current?.isConnected) origin.current.focus();
      else root.current?.focus();
    });
  }
  async function move(row: Entry<T>, next: Span, resource?: string) {
    const e = row.event;
    if (
      !props.onMove ||
      blocked ||
      lock.current ||
      awaiting(e) ||
      e.readOnly ||
      props.disabledDate?.(eventStart(next, zone))
    )
      return;
    const latest =
      indexed
        .get(eventStart(e, zone))
        ?.find((item) => item.event.id === e.id) ??
      loaded.find((item) => item.event.id === e.id);
    if (
      !latest ||
      latest.event.readOnly ||
      latest.event.version !== e.version
    ) {
      announce('Event changed. Open the latest version.');
      return;
    }
    lock.current = true;
    busy(e.id);
    announce('Saving ' + e.title);
    try {
      const result = await props.onMove({
        record: row.record,
        previous: e,
        next,
        requestId: crypto.randomUUID(),
        ...(props.allowReassign && resource ? { resource } : {}),
      });
      const messages = {
        accepted: e.title + ' moved',
        rejected: 'Move refused',
        unknown: 'Refresh to check this move',
      };
      if (result === 'unknown') markUnresolved(e);
      announce(messages[result]);
    } catch {
      markUnresolved(e);
      announce('Could not verify move. Refresh before retrying.');
    } finally {
      busy('');
      lock.current = false;
    }
  }
  function track(e: PointerEvent) {
    const state = drag.current;
    if (
      !state ||
      (Math.hypot(state.x - e.clientX, state.y - e.clientY) < 5 &&
        !state.active)
    )
      return;
    state.active = true;
    const node = document.elementFromPoint(e.clientX, e.clientY);
    const dest = root.current?.contains(node) ? destination(node) : undefined;
    highlight(dest);
    const scroller = node?.closest('[data-scroll]');
    if (scroller) {
      const r = scroller.getBoundingClientRect();
      function scrollSpeed(at: number, lo: number, hi: number) {
        if (at > hi - 26) return 22;
        return at < lo + 26 ? -22 : 0;
      }
      scroller.scrollBy(
        scrollSpeed(e.clientX, r.left, r.right),
        scrollSpeed(e.clientY, r.top, r.bottom),
      );
    }
  }
  const suppress = useRef(false);
  function drop(e: PointerEvent) {
    const state = drag.current;
    cancel();
    if (!state?.active) return;
    suppress.current = true;
    setTimeout(() => {
      suppress.current = false;
    }, 0);
    const node = document.elementFromPoint(e.clientX, e.clientY);
    const dest = root.current?.contains(node) ? destination(node) : undefined;
    if (!dest || blocked) return;
    if (state.row) {
      const row = state.row;
      if (
        dest.resource &&
        !props.allowReassign &&
        !row.event.resources?.includes(dest.resource)
      ) {
        announce('Resource change unavailable');
        return;
      }
      try {
        void move(
          row,
          shift(row.event, dest.date, zone, dest.start),
          dest.resource,
        );
      } catch {
        announce('Choose an unambiguous time');
      }
    } else if (
      state.slot?.start &&
      dest.start &&
      state.slot.date === dest.date &&
      state.slot.resource === dest.resource
    ) {
      props.onSelectSlot?.({
        ...dest,
        start: state.slot.start < dest.start ? state.slot.start : dest.start,
        end: state.slot.start < dest.start ? dest.end! : state.slot.end!,
      });
    }
  }
  function controls(row: Entry<T>, inPanel = false, inline = false) {
    const e = row.event;
    return (
      <>
        {props.actions?.(row.record)}
        {!blocked && props.onMove && !e.readOnly && (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            disabled={!!pending || awaiting(e)}
            tabIndex={inline ? -1 : 0}
            aria-label={
              (l.move ?? 'Move') +
              ' ' +
              e.title +
              (inPanel ? ' from agenda' : '')
            }
            className={
              inPanel || view === 'agenda'
                ? 'size-8 shrink-0 cursor-grab touch-none text-muted-foreground'
                : 'touch-none cursor-grab group-hover/event:opacity-100 [@media(pointer:fine)]:absolute [@media(pointer:fine)]:end-0 [@media(pointer:fine)]:bg-background/90 pointer-fine:opacity-0 text-muted-foreground hover:bg-muted focus-visible:opacity-100'
            }
            onPointerDown={(ev) => {
              if (ev.button === 0) {
                suppress.current = false;
                ev.currentTarget.setPointerCapture(ev.pointerId);
                drag.current = {
                  row,
                  x: ev.clientX,
                  y: ev.clientY,
                  active: false,
                };
              }
            }}
            onClick={(ev) => {
              if (ev.detail === 0 || !suppress.current) {
                origin.current = ev.currentTarget;
                edit(row);
              }
            }}
          >
            ⠿
          </Button>
        )}
      </>
    );
  }

  function card(
    row: Entry<T>,
    variant: View | 'allDay' = view,
    inPanel = false,
    monthDate?: string,
  ) {
    const e = row.event;
    const inline =
      variant === 'month' && (props.showDayAgenda || monthDate !== entryDay);
    const linked = props.linkedResources && !!props.lanes;
    const selected = linked && (highlighted || pinned) === e.id;
    const activate = () => {
      if (linked) pin((old) => (old === e.id ? '' : e.id));
      props.onEventClick?.(row.record);
    };
    return (
      <div
        key={e.id}
        data-event-id={e.id}
        data-linked={selected || undefined}
        onPointerEnter={linked ? () => link(e.id) : undefined}
        onPointerLeave={linked ? () => link('') : undefined}
        onFocus={linked ? () => link(e.id) : undefined}
        onBlur={linked ? () => link('') : undefined}
        className={
          'group/event relative flex min-w-0 items-start rounded-md data-[linked]:ring-2 data-[linked]:ring-inset data-[linked]:ring-primary ' +
          (variant === 'week' || variant === 'day'
            ? 'h-full bg-background'
            : '')
        }
      >
        <div className="h-full min-w-0 flex-1">
          <CalendarEvent
            event={
              props.lanes && e.resources
                ? {
                    ...e,
                    resources: e.resources.map(
                      (id) =>
                        props.lanes?.find((lane) => lane.id === id)?.label ??
                        'Other resource',
                    ),
                  }
                : e
            }
            pending={pending === e.id}
            labels={l}
            locale={locale}
            timeZone={zone}
            variant={variant}
            {...(inline ? { tabIndex: -1 } : {})}
            {...(props.onEventClick || linked ? { onClick: activate } : {})}
          >
            {props.renderEvent?.(
              row.record,
              variant === 'allDay' ? view : variant,
            )}
          </CalendarEvent>
        </div>
        {controls(row, inPanel, inline)}
      </div>
    );
  }
  const toolbar: ToolbarProps = {
    date,
    view,
    onDateChange: navigate,
    onViewChange: switchView,
    weekStart,
    locale,
    today,
    timeZone: zone,
    labels: l,
    actions: props.toolbarActions,
    ...(props.views ? { views: props.views } : {}),
  };
  const loaded = [
    ...new Map(
      days.flatMap((d) =>
        (indexed.get(d) ?? []).map((r) => [r.event.id, r] as const),
      ),
    ).values(),
  ];
  const count = days.slice(0, 7).length || 1;
  const selectedRows = indexed.get(date) ?? [];
  const marker = {
    positive: 'bg-emerald-600',
    warning: 'bg-amber-600',
    accent: 'bg-sky-600',
    neutral: 'bg-muted-foreground',
  };
  const hasPanel = !!props.showDayAgenda;
  function dayAgenda() {
    const emptyDay = props.filtered
      ? 'No matching events on this day'
      : 'No events on this day';
    return (
      <aside
        className={
          (hasPanel ? '@5xl:border-s @5xl:border-t-0 ' : '@3xl:hidden ') +
          'min-w-0 border-t p-4'
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold" aria-live="polite">
            {formatDay(date, locale, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </h3>
          <span className="text-xs text-muted-foreground">{zone}</span>
        </div>
        <div className="grid max-h-[65dvh] min-w-0 gap-2 overflow-auto p-1">
          {!props.loading && !selectedRows.length && (
            <p className="text-sm text-muted-foreground">
              {props.partial ? emptyMessage(true) : emptyDay}
            </p>
          )}
          {selectedRows.map((row) => card(row, 'agenda', true))}
          {props.partial && props.loadMore && (
            <Button variant="outline" onClick={props.loadMore}>
              {l.load ?? 'Load more'}
            </Button>
          )}
          {!blocked && props.onSelectSlot && !props.disabledDate?.(date) && (
            <Button
              variant="outline"
              type="button"
              onClick={() => props.onSelectSlot?.({ date })}
            >
              Add event
            </Button>
          )}
        </div>
      </aside>
    );
  }
  function monthDay(d: string, i: number) {
    const rows = indexed.get(d) ?? [],
      muted = d.slice(0, 7) !== date.slice(0, 7),
      disabled = !!props.disabledDate?.(d);
    let tone = weekday(d) > 5 ? 'bg-muted/20' : '';
    if (muted || disabled) tone = 'bg-muted/50 text-muted-foreground';
    if (target?.date === d)
      tone = 'bg-primary/15 ring-primary ring-1 ring-inset';
    const more = overflow(rows.length, limit, props.partial, props.totals?.[d]);
    return (
      <div
        key={d}
        data-drop={disabled ? undefined : JSON.stringify({ date: d })}
        className={
          'min-w-0 p-0.5 @3xl:min-h-24 @3xl:border-e @3xl:border-b @3xl:p-1 ' +
          tone +
          (d === date
            ? ' rounded-md bg-primary/5 ring-1 ring-inset ring-primary/40 @3xl:rounded-none'
            : '')
        }
      >
        <div className="flex items-center justify-center @3xl:mb-1 @3xl:justify-between">
          <Button
            type="button"
            data-day={d}
            tabIndex={entryDay === d ? 0 : -1}
            onFocus={() => focusDay(d)}
            aria-current={today === d ? 'date' : undefined}
            aria-description={rows.length + ' events'}
            variant={today === d ? 'default' : 'ghost'}
            size="icon-xs"
            className={
              'relative h-11 w-full flex-col gap-1 rounded-md p-0 tabular-nums @3xl:size-6 @3xl:rounded-full ' +
              (date === d ? 'ring-primary/50 ring-2' : '')
            }
            aria-label={formatDay(d, locale, { dateStyle: 'full' })}
            aria-pressed={date === d}
            disabled={disabled}
            onKeyDown={(ev) => {
              const offset = (
                {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowDown: count,
                  ArrowUp: -count,
                } as Record<string, number>
              )[ev.key];
              if (offset) {
                ev.preventDefault();
                for (
                  let n = i + offset;
                  n >= 0 && n < days.length;
                  n += offset
                ) {
                  const button = root.current?.querySelector<HTMLButtonElement>(
                    '[data-day="' + days[n] + '"]',
                  );
                  if (button && !button.disabled) {
                    button.focus();
                    if (hasPanel && days[n]?.slice(0, 7) === date.slice(0, 7))
                      navigate(days[n]!);
                    break;
                  }
                }
              }
            }}
            onClick={() => {
              navigate(d);
              if (
                !blocked &&
                !hasPanel &&
                root.current
                  ?.querySelector('[data-month-events]')
                  ?.getClientRects().length
              )
                props.onSelectSlot?.({ date: d });
            }}
          >
            {Number(d.slice(-2))}
            <span
              className="flex h-1.5 items-center gap-0.5 @3xl:hidden"
              aria-hidden
            >
              {rows.slice(0, 3).map((r) => (
                <span
                  key={r.event.id}
                  className={
                    'size-1.5 rounded-full ' +
                    (today === d
                      ? 'bg-primary-foreground'
                      : marker[r.event.color ?? 'accent'])
                  }
                />
              ))}
              {rows.length > 3 ? '⁺' : ''}
            </span>
          </Button>
          {props.renderDay && (
            <span className="hidden @3xl:block">{props.renderDay(d)}</span>
          )}
        </div>
        <div data-month-events className="hidden gap-0.5 @3xl:grid">
          {rows.slice(0, limit).map((r) => card(r, 'month', false, d))}
        </div>
        {more && (
          <div className="hidden @3xl:block">
            <Dialog>
              <DialogTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    tabIndex={hasPanel || d !== entryDay ? -1 : 0}
                    className="text-muted-foreground"
                  />
                }
              >
                {more.endsWith('+') ? more : '+' + more} {l.more ?? 'more'}
              </DialogTrigger>
              <DialogContent className="max-h-[85dvh] overflow-auto">
                <DialogTitle>{formatDay(d, locale)}</DialogTitle>
                {rows.map((r) => card(r, 'agenda'))}
                {props.partial && props.loadMore && (
                  <Button onClick={props.loadMore}>
                    {l.load ?? 'Load more'}
                  </Button>
                )}
                {(!props.views || props.views.includes('day')) && (
                  <Button
                    onClick={() => {
                      navigate(d);
                      switchView('day');
                    }}
                  >
                    {l.day ?? 'Day'}
                  </Button>
                )}
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>
    );
  }
  const hasAllDay = loaded.some((r) => r.event.kind !== 'timed');
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grid.current)
      grid.current.scrollTop =
        grid.current.querySelector<HTMLElement>('[data-initial]')?.offsetTop ??
        0;
  }, [date, view, props.initialHour, zone]);
  const scale = 36 / ((props.interval ?? 30) * 60000);
  const columns = useMemo(() => {
    if (view !== 'day' && view !== 'week') return [];
    return days.flatMap((d) => {
      const slots = slotsForDay(d, zone, props.interval, props.hours).map(
        (s) => {
          const local = zoned(s.id, zone);
          return {
            ...s,
            hour: local.hour,
            minute: local.minute,
            offset: local.offset,
          };
        },
      );
      const gap = slots.some((s) => s.offset !== slots[0]?.offset);
      return (props.lanes ?? [undefined]).map((resource) => {
        const rows = (indexed.get(d) ?? []).filter(
          (r) => !resource || r.event.resources?.includes(resource.id),
        );

        const from = slots[0]?.start ?? 0,
          until = slots.at(-1)?.end ?? 0;
        const blocks = layout(
          rows.flatMap((row) =>
            row.event.kind === 'timed'
              ? [
                  {
                    row,
                    id: row.event.id,
                    start: Date.parse(row.event.start),
                    end: Date.parse(row.event.end),
                  },
                ]
              : [],
          ),
          from,
          until,
        );
        return { d, resource, slots, gap, from, until, rows, blocks };
      });
    });
  }, [
    indexed,
    view,
    zone,
    visibleWeekdays,
    props.lanes,
    windowRange,
    props.interval,
    props.hours,
  ]);
  const axis = columns[0]?.slots ?? [];
  const sharedAxis = columns.every(
    (c) =>
      !c.gap &&
      c.slots.length === axis.length &&
      c.slots.every(
        (s, i) => s.hour === axis[i]?.hour && s.minute === axis[i]?.minute,
      ),
  );
  const canSelect = (d: string) =>
    !blocked && !!props.onSelectSlot && !props.disabledDate?.(d);
  const startColumn = columns.find((c) => canSelect(c.d) && c.slots.length);
  const startRow =
    startColumn?.slots.find((s) => s.hour >= (props.initialHour ?? 8)) ??
    startColumn?.slots[0];
  const baseSlot = startRow?.id + '|' + startColumn?.resource?.id;
  const entrySlot = columns.some(
    (c) =>
      canSelect(c.d) &&
      c.slots.some((s) => s.id + '|' + c.resource?.id === focusedSlot),
  )
    ? focusedSlot
    : baseSlot;
  function travel(
    ev: React.KeyboardEvent<HTMLButtonElement>,
    x: number,
    y: number,
  ) {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
      Home: [0, -y],
      End: [0, (columns[x]?.slots.length ?? 1) - 1 - y],
    };
    const delta = steps[ev.key];
    if (!delta) return;
    ev.preventDefault();
    const [dx, dy] = delta;
    let col = x + dx;
    while (dx && columns[col] && !canSelect(columns[col]!.d)) col += dx;
    const target = columns[col];
    if (!target) return;
    let row = y + dy;
    if (dx) {
      const origin = columns[x]?.slots[y];
      const same = target.slots.findIndex(
        (s) => s.hour === origin?.hour && s.minute === origin.minute,
      );
      if (same >= 0) row = same;
    }
    const button = grid.current?.querySelector<HTMLButtonElement>(
      '[data-coordinate="' + col + '-' + row + '"]',
    );
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const dayHeader = props.lanes ? 'h-14' : 'h-10';
  const headerHeight = hasAllDay ? 'h-24' : dayHeader;
  function lane(
    {
      d,
      resource,
      slots,
      gap,
      from,
      until,
      rows,
      blocks,
    }: (typeof columns)[number],
    column: number,
  ) {
    const name = [
      resource?.label,
      formatDay(d, locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }),
    ]
      .filter(Boolean)
      .join(' · ');
    const current = Date.parse(now);
    return (
      <section
        key={d + '-' + resource?.id}
        className="relative min-w-0 border-e"
        style={{
          minWidth: Math.max(
            resource ? 175 : 108,
            ...blocks.map(
              (b) =>
                (b.columns === 1 ? 100 : Math.min(8, b.columns) * 120) +
                (sharedAxis ? 8 : 58),
            ),
          ),
        }}
      >
        <header
          className={
            'sticky top-0 z-20 overflow-auto border-b bg-background p-2 text-xs ' +
            headerHeight
          }
        >
          {resource && (
            <div className="truncate font-semibold">
              {resource.header ??
                [
                  resource.label,
                  resource.capacity && '× ' + resource.capacity,
                  resource.group,
                ]
                  .filter(Boolean)
                  .join(' · ')}
            </div>
          )}
          <div
            className={
              'mb-1 font-medium ' +
              (d === today ? 'text-primary' : 'text-muted-foreground')
            }
          >
            {formatDay(d, locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
          </div>
          {rows
            .filter((r) => r.event.kind !== 'timed')
            .map((r) => card(r, 'allDay'))}
        </header>
        <div className="relative" style={{ height: (until - from) * scale }}>
          {slots.map((s, row) => {
            const slot = {
              date: d,
              start: s.id,
              end: iso(s.end),
              ...(resource ? { resource: resource.id } : {}),
            };
            const h = s.hour,
              working =
                props.working?.(slot) ?? (weekday(d) <= 5 && h >= 9 && h < 17);
            const selected =
              target?.start === s.id && target.resource === slot.resource;
            const label = clock(s.id, zone, locale, gap);
            const background = working ? '' : 'bg-muted/50';
            const hourMark = s.minute === 0;
            return (
              <div
                key={s.id}
                data-initial={h === (props.initialHour ?? 8) || undefined}
                data-drop={
                  props.disabledDate?.(d) ? undefined : JSON.stringify(slot)
                }
                className={
                  'absolute flex w-full border-t ' +
                  (hourMark ? '' : 'border-dashed border-border/35 ') +
                  (selected ? 'bg-primary/20' : background)
                }
                style={{
                  top: (s.start - from) * scale,
                  height: (s.end - s.start) * scale,
                }}
              >
                {!sharedAxis && (
                  <span className="sticky start-0 w-14 shrink-0 ps-1 text-[10px] tabular-nums text-muted-foreground">
                    {(hourMark || gap) && label}
                  </span>
                )}
                {!blocked && props.onSelectSlot && !props.disabledDate?.(d) && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="relative h-full min-w-0 flex-1 scroll-ms-20 scroll-mt-28 rounded-none hover:bg-primary/10 focus-visible:z-10 focus-visible:ring-inset"
                    aria-label={name + ' ' + label}
                    data-coordinate={column + '-' + row}
                    tabIndex={entrySlot === s.id + '|' + resource?.id ? 0 : -1}
                    onFocus={() => focusSlot(s.id + '|' + resource?.id)}
                    onKeyDown={(ev) => travel(ev, column, row)}
                    onClick={() => {
                      if (!suppress.current) props.onSelectSlot?.(slot);
                    }}
                    onPointerDown={(ev) => {
                      if (ev.button === 0) {
                        suppress.current = false;
                        ev.currentTarget.setPointerCapture(ev.pointerId);
                        drag.current = {
                          slot,
                          x: ev.clientX,
                          y: ev.clientY,
                          active: false,
                        };
                      }
                    }}
                  />
                )}
              </div>
            );
          })}
          <div
            className={
              'pointer-events-none absolute inset-y-0 end-1 ' +
              (sharedAxis ? 'start-1' : 'start-14')
            }
          >
            {blocks.map((b) => (
              <div
                key={b.item.id}
                className="pointer-events-auto absolute z-[2] scroll-ms-20 scroll-mt-28 overflow-hidden rounded-sm pe-px focus-within:z-10 focus-within:overflow-visible"
                style={{
                  top: (b.start - from) * scale,
                  height: Math.max(2, (b.end - b.start) * scale),
                  width: 100 / b.columns + '%',
                  left: (100 * b.column) / b.columns + '%',
                }}
              >
                {card(b.item.row)}
              </div>
            ))}
            {current >= from && current < until && (
              <div
                className={
                  'absolute z-[1] w-full border-t border-destructive ' +
                  (!resource || resource === props.lanes?.[0]
                    ? 'before:absolute before:-start-1 before:-top-1 before:size-2 before:rounded-full before:bg-destructive'
                    : '')
                }
                style={{ top: (current - from) * scale }}
              />
            )}
          </div>
        </div>
      </section>
    );
  }
  return (
    <div
      ref={root}
      tabIndex={-1}
      className="min-w-0 text-sm outline-none"
      onPointerMove={track}
      onPointerUp={drop}
      onPointerCancel={cancel}
    >
      {props.toolbar ? (
        props.toolbar(toolbar)
      ) : (
        <CalendarToolbar {...toolbar} />
      )}
      <div role="status" className="text-xs text-muted-foreground">
        {message}
        {props.partial && (l.partial ?? ' Partial results')}
        {props.loading && (l.loading ?? ' Loading…')}
      </div>
      {props.error ? (
        <div role="alert">
          {props.error}{' '}
          {props.onRetry && (
            <Button type="button" onClick={props.onRetry}>
              {l.retry ?? 'Retry'}
            </Button>
          )}
        </div>
      ) : null}
      {!props.error && !props.loading && view === 'agenda' && (
        <Agenda<T>
          key="agenda"
          groupBy="day"
          {...props}
          getEvent={props.getEvent ?? ((row) => row as EventData)}
          events={loaded.map((r) => r.record)}
          today={today}
          actions={(r) => {
            const row = loaded.find((x) => x.record === r);
            return row && controls(row);
          }}
        />
      )}
      {!props.error && view === 'month' && (
        <div className="@container">
          <div
            className={
              'grid min-w-0 overflow-hidden rounded-xl border ' +
              (hasPanel ? '@5xl:grid-cols-[minmax(0,1fr)_17rem]' : '')
            }
          >
            <div data-scroll className="min-w-0 overflow-auto">
              <div
                className="grid @3xl:min-w-(--month-width)"
                style={
                  {
                    gridTemplateColumns: 'repeat(' + count + ',minmax(0,1fr))',
                    '--month-width': count * 104 + 'px',
                  } as React.CSSProperties
                }
              >
                {days.slice(0, count).map((d) => (
                  <div
                    key={d}
                    className="bg-muted/30 py-2 text-center text-xs font-medium text-muted-foreground @3xl:border-e @3xl:border-b @3xl:px-2 @3xl:text-start"
                  >
                    {formatDay(d, locale, { weekday: 'short' })}
                  </div>
                ))}
                {days.map(monthDay)}
              </div>
            </div>
            {dayAgenda()}
          </div>
        </div>
      )}
      {!props.error && (view === 'week' || view === 'day') && (
        <>
          {(!sharedAxis || zone.length > 8) && (
            <div className="mb-1 text-xs text-muted-foreground">{zone}</div>
          )}
          <div
            key={view}
            ref={grid}
            data-scroll
            className="grid max-h-[68dvh] scroll-ms-20 scroll-mt-28 overflow-auto overscroll-contain rounded-lg border"
            style={{
              gridTemplateColumns: sharedAxis ? '4.75rem' : undefined,
              gridAutoFlow: 'column',
              gridAutoColumns: 'minmax(min-content,1fr)',
            }}
          >
            {sharedAxis && (
              <div className="sticky start-0 z-30 border-e bg-background">
                <div
                  className={
                    'sticky top-0 flex items-center justify-end border-b bg-background pe-2 text-xs font-medium text-muted-foreground ' +
                    headerHeight
                  }
                >
                  {zone.length <= 8 && zone}
                </div>
                {axis.map((s) => (
                  <div
                    key={s.id}
                    aria-hidden
                    className="pe-2 pt-0.5 text-end text-xs font-medium tabular-nums text-muted-foreground"
                    style={{ height: (s.end - s.start) * scale }}
                  >
                    {(s.minute === 0 || s === axis[0]) &&
                      clock(s.id, zone, locale)}
                  </div>
                ))}
              </div>
            )}
            {columns.map(lane)}
          </div>
        </>
      )}
      {view !== 'agenda' && !props.error && !props.loading && (
        <div className="mt-2 text-xs text-muted-foreground">
          {!loaded.length &&
            (props.emptyState ??
              l.empty ??
              emptyMessage(props.partial, props.filtered))}
          {!loaded.length && props.filtered && props.onClearFilters && (
            <Button
              type="button"
              variant="outline"
              onClick={props.onClearFilters}
            >
              Clear filters
            </Button>
          )}
          {props.loadMore && (
            <Button variant="outline" onClick={props.loadMore}>
              {l.load ?? 'Load more'}
            </Button>
          )}
        </div>
      )}
      {editing &&
        !blocked &&
        loaded.some(
          (row) => row.event.id === editing.event.id && !row.event.readOnly,
        ) && (
          <Move
            row={editing}
            props={props}
            zone={zone}
            close={close}
            submit={(next, resource) => {
              close();
              void move(editing, next, resource);
            }}
          />
        )}
    </div>
  );
}
