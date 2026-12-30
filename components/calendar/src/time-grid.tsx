'use client';
import { useEffect, useMemo, useRef } from 'react';

import { Button } from '@kit/ui/button';

import type { CalendarProps } from './calendar';
import {
  clock,
  formatDay,
  iso,
  layout,
  slotsForDay,
  weekday,
  zoned,
  type EventData,
} from './model';
import { useMonthGrid } from './month-grid';

export function useTimeGrid<T = EventData>(props: CalendarProps<T>) {
  const sessionState = useMonthGrid(props);

  const {
    locale,
    zone,
    now,
    today,
    date,
    view,
    days,
    indexed,
    target,
    drag,
    focusedSlot,
    focusSlot,
    selectable,
    suppress,
    card,
    loaded,
  } = sessionState;

  const hasAllDay = loaded.some((r) => r.event.kind !== 'timed');

  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (grid.current) {
      grid.current.scrollTop =
        grid.current.querySelector<HTMLElement>('[data-initial]')?.offsetTop ??
        0;
    }
  }, [date, view, props.initialHour, zone]);

  const scale = 36 / ((props.interval ?? 30) * 60000);

  const columns = useMemo(() => {
    if (view !== 'day' && view !== 'week') {
      return [];
    }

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
  }, [indexed, view, zone, days, props.lanes, props.interval, props.hours]);

  const axis = columns[0]?.slots ?? [];

  const sharedAxis = columns.every(
    (c) =>
      !c.gap &&
      c.slots.length === axis.length &&
      c.slots.every(
        (s, i) => s.hour === axis[i]?.hour && s.minute === axis[i]?.minute,
      ),
  );

  const destinations = columns.map(({ d, slots, resource }) =>
    slots.map((s) => {
      const slot = {
        date: d,
        start: s.id,
        end: iso(s.end),
        ...(resource ? { resource: resource.id } : {}),
      };

      return {
        slot,
        key: s.id + '|' + resource?.id,
        hour: s.hour,
        allowed: selectable(slot),
      };
    }),
  );

  const firstColumn = destinations.find((column) =>
    column.some((s) => s.allowed),
  );

  const firstSlot =
    firstColumn?.find((s) => s.allowed && s.hour >= (props.initialHour ?? 8)) ??
    firstColumn?.find((s) => s.allowed);

  const entrySlot = destinations.some((column) =>
    column.some((s) => s.allowed && s.key === focusedSlot),
  )
    ? focusedSlot
    : firstSlot?.key;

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

    if (!delta) {
      return;
    }

    ev.preventDefault();
    const [dx, dy] = delta;
    let col = x + dx;
    let row = y + dy;

    if (dx) {
      const origin = columns[x]?.slots[y];

      while (columns[col]) {
        const same = columns[col]!.slots.findIndex(
          (s) =>
            s.hour === origin?.hour &&
            s.minute === origin.minute &&
            s.offset === origin.offset,
        );

        const local =
          same >= 0
            ? same
            : columns[col]!.slots.findIndex(
                (s) => s.hour === origin?.hour && s.minute === origin.minute,
              );

        row = local >= 0 ? local : y;

        if (destinations[col]?.[row]?.allowed) {
          break;
        }

        col += dx;
      }
    } else {
      let step = dy;

      if (ev.key === 'Home') {
        step = 1;
      }

      if (ev.key === 'End') {
        step = -1;
      }

      while (destinations[col]?.[row] && !destinations[col]![row]!.allowed) {
        row += step;
      }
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
            'bg-background sticky top-0 z-20 overflow-auto border-b p-2 text-xs ' +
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
            .map((r) => card({ row: r, variant: 'allDay' }))}
        </header>
        <div className="relative" style={{ height: (until - from) * scale }}>
          {slots.map((s, row) => {
            const { slot, allowed } = destinations[column]![row]!;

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
                  (hourMark ? '' : 'border-border/35 border-dashed ') +
                  (selected ? 'bg-primary/20' : background)
                }
                style={{
                  top: (s.start - from) * scale,
                  height: (s.end - s.start) * scale,
                }}
              >
                {!sharedAxis && (
                  <span className="text-muted-foreground sticky start-0 w-14 shrink-0 ps-1 text-[10px] tabular-nums">
                    {(hourMark || gap) && label}
                  </span>
                )}
                {allowed && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="hover:bg-primary/10 relative h-full min-w-0 flex-1 scroll-ms-20 scroll-mt-28 rounded-none focus-visible:z-10 focus-visible:ring-inset"
                    aria-label={name + ' ' + label}
                    data-coordinate={column + '-' + row}
                    tabIndex={entrySlot === s.id + '|' + resource?.id ? 0 : -1}
                    onFocus={() => focusSlot(s.id + '|' + resource?.id)}
                    onKeyDown={(ev) => travel(ev, column, row)}
                    onClick={(event) => {
                      if (event.detail === 0 || !suppress.current) {
                        props.onSelectSlot?.(slot);
                      }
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
                {card({ row: b.item.row })}
              </div>
            ))}
            {current >= from && current < until && (
              <div
                className={
                  'border-destructive absolute z-[1] w-full border-t ' +
                  (!resource || resource === props.lanes?.[0]
                    ? 'before:bg-destructive before:absolute before:-start-1 before:-top-1 before:size-2 before:rounded-full'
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

  return {
    ...sessionState,
    grid,
    scale,
    columns,
    axis,
    sharedAxis,
    headerHeight,
    lane,
  };
}
