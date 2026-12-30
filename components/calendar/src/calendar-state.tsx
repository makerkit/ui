'use client';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';

import type { Destination, CalendarProps } from './calendar';
import { destination, permitsMove, selection } from './calendar-move';
import { useCurrentTime } from './current-time';
import {
  civil,
  entries,
  eventStart,
  indexDays,
  range,
  shift,
  weekday,
  weekdays,
  type Entry,
  type Span,
  type View,
  type EventData,
} from './model';

export function useCalendarState<T = EventData>(props: CalendarProps<T>) {
  const {
    labels: l = {},
    locale = 'en',
    timeZone: zone = 'UTC',
    weekStart = 1,
    visibleWeekdays = weekdays,
    limit = 3,
  } = props;

  const now = useCurrentTime(props.now),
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

  const days = useMemo(
    () =>
      windowRange.days.filter(
        (d) => view === 'day' || visibleWeekdays.includes(weekday(d)),
      ),
    [view, visibleWeekdays, windowRange],
  );

  const indexed = useMemo(
    () =>
      indexDays(
        props.loading ? [] : entries<T>(props),
        windowRange.days,
        zone,
        props.compare,
      ),
    [props, windowRange, zone],
  );

  const loaded = [
    ...new Map(
      days.flatMap((d) =>
        (indexed.get(d) ?? []).map((r) => [r.event.id, r] as const),
      ),
    ).values(),
  ];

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

  const suppress = useRef(false);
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
      if (origin.current?.isConnected) {
        origin.current.focus();
      } else {
        root.current?.focus();
      }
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
    ) {
      return;
    }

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

    if (!permitsMove({ props, row: latest, next, resource })) {
      announce(l.unavailable ?? 'This time is unavailable.');
      return;
    }

    lock.current = true;
    busy(e.id);
    announce('Saving ' + e.title);

    try {
      const result = await props.onMove({
        record: latest.record,
        previous: latest.event,
        next,
        requestId: crypto.randomUUID(),
        ...(props.allowReassign && resource ? { resource } : {}),
      });

      const messages = {
        accepted: e.title + ' moved',
        rejected: 'Move refused',
        unknown: 'Refresh to check this move',
      };

      if (result === 'unknown') {
        markUnresolved(e);
      }

      announce(messages[result]);
    } catch {
      markUnresolved(e);
      announce('Could not verify move. Refresh before retrying.');
    } finally {
      busy('');
      lock.current = false;
    }
  }

  function selectable(slot: Destination) {
    return (
      !blocked &&
      !!props.onSelectSlot &&
      !props.disabledDate?.(slot.date) &&
      props.canSelectSlot?.(slot) !== false
    );
  }

  function previewAllowed(dest: Destination) {
    const state = drag.current;

    if (state?.row) {
      if (
        dest.resource &&
        !props.allowReassign &&
        !state.row.event.resources?.includes(dest.resource)
      ) {
        return false;
      }

      let next;

      try {
        next = shift(state.row.event, dest.date, zone, dest.start);
      } catch {
        return false;
      }

      return permitsMove({
        props,
        row: state.row,
        next,
        resource: dest.resource,
      });
    }

    const range = state?.slot && selection(state.slot, dest);
    return !!range && selectable(range);
  }

  function track(e: PointerEvent) {
    const state = drag.current;

    if (
      !state ||
      (Math.hypot(state.x - e.clientX, state.y - e.clientY) < 5 &&
        !state.active)
    ) {
      return;
    }

    state.active = true;
    const node = document.elementFromPoint(e.clientX, e.clientY);
    const dest = root.current?.contains(node) ? destination(node) : undefined;
    highlight(dest && previewAllowed(dest) ? dest : undefined);
    const scroller = node?.closest('[data-scroll]');

    if (scroller) {
      const r = scroller.getBoundingClientRect();

      function scrollSpeed(at: number, lo: number, hi: number) {
        if (at > hi - 26) {
          return 22;
        }

        return at < lo + 26 ? -22 : 0;
      }

      scroller.scrollBy(
        scrollSpeed(e.clientX, r.left, r.right),
        scrollSpeed(e.clientY, r.top, r.bottom),
      );
    }
  }

  function drop(e: PointerEvent) {
    const state = drag.current;
    cancel();

    if (!state?.active) {
      return;
    }

    suppress.current = true;

    setTimeout(() => {
      suppress.current = false;
    }, 0);

    const node = document.elementFromPoint(e.clientX, e.clientY);
    const dest = root.current?.contains(node) ? destination(node) : undefined;

    if (!dest || blocked) {
      return;
    }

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
    } else if (state.slot) {
      const range = selection(state.slot, dest);

      if (range && selectable(range)) {
        props.onSelectSlot?.(range);
      } else if (range) {
        announce(l.unavailable ?? 'This time is unavailable.');
      }
    }
  }

  return {
    l,
    locale,
    zone,
    weekStart,
    visibleWeekdays,
    limit,
    now,
    today,
    date,
    view,
    navigate,
    switchView,
    windowRange,
    days,
    indexed,
    loaded,
    pending,
    message,
    editing,
    edit,
    target,
    origin,
    drag,
    root,
    highlighted,
    link,
    pinned,
    pin,
    focusDay,
    entryDay,
    focusedSlot,
    focusSlot,
    awaiting,
    blocked,
    cancel,
    close,
    move,
    selectable,
    track,
    suppress,
    drop,
  };
}
