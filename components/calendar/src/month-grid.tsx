'use client';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';

import type { CalendarProps } from './calendar';
import { useCalendarState } from './calendar-state';
import { CalendarEvent, emptyMessage, type ToolbarProps } from './display';
import {
  formatDay,
  overflow,
  weekday,
  type Entry,
  type View,
  type EventData,
} from './model';

export function useMonthGrid<T = EventData>(props: CalendarProps<T>) {
  const sessionState = useCalendarState(props);

  const {
    l,
    locale,
    zone,
    weekStart,
    limit,
    today,
    date,
    view,
    navigate,
    switchView,
    days,
    indexed,
    pending,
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
    awaiting,
    blocked,
    selectable,
    suppress,
  } = sessionState;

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
                ? 'text-muted-foreground size-8 shrink-0 cursor-grab touch-none'
                : '[@media(pointer:fine)]:bg-background/90 text-muted-foreground hover:bg-muted cursor-grab touch-none group-hover/event:opacity-100 focus-visible:opacity-100 pointer-fine:opacity-0 [@media(pointer:fine)]:absolute [@media(pointer:fine)]:end-0'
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

  function card({
    row,
    variant = view,
    inPanel = false,
    monthDate,
  }: {
    row: Entry<T>;
    variant?: View | 'allDay' | undefined;
    inPanel?: boolean | undefined;
    monthDate?: string | undefined;
  }) {
    const e = row.event;

    const inline =
      variant === 'month' && (props.showDayAgenda || monthDate !== entryDay);

    const linked = props.linkedResources && !!props.lanes;
    const selected = linked && (highlighted || pinned) === e.id;

    const activate = () => {
      if (linked) {
        pin((old) => (old === e.id ? '' : e.id));
      }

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
          'group/event data-[linked]:ring-primary relative flex min-w-0 items-start rounded-md data-[linked]:ring-2 data-[linked]:ring-inset ' +
          (variant === 'week' || variant === 'day'
            ? 'bg-background h-full'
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
          <span className="text-muted-foreground text-xs">{zone}</span>
        </div>
        <div className="grid max-h-[65dvh] min-w-0 gap-2 overflow-auto p-1">
          {!props.loading && !selectedRows.length && (
            <p className="text-muted-foreground text-sm">
              {props.partial ? emptyMessage(true) : emptyDay}
            </p>
          )}
          {selectedRows.map((row) =>
            card({ row, variant: 'agenda', inPanel: true }),
          )}
          {props.partial && props.loadMore && (
            <Button variant="outline" onClick={props.loadMore}>
              {l.load ?? 'Load more'}
            </Button>
          )}
          {selectable({ date }) && (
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

    if (muted || disabled) {
      tone = 'bg-muted/50 text-muted-foreground';
    }

    if (target?.date === d) {
      tone = 'bg-primary/15 ring-primary ring-1 ring-inset';
    }

    const more = overflow(rows.length, limit, props.partial, props.totals?.[d]);

    return (
      <div
        key={d}
        data-drop={disabled ? undefined : JSON.stringify({ date: d })}
        className={
          'min-w-0 p-0.5 @3xl:min-h-24 @3xl:border-e @3xl:border-b @3xl:p-1 ' +
          tone +
          (d === date
            ? ' bg-primary/5 ring-primary/40 rounded-md ring-1 ring-inset @3xl:rounded-none'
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

                    if (hasPanel && days[n]?.slice(0, 7) === date.slice(0, 7)) {
                      navigate(days[n]!);
                    }

                    break;
                  }
                }
              }
            }}
            onClick={() => {
              navigate(d);

              if (
                selectable({ date: d }) &&
                !hasPanel &&
                root.current
                  ?.querySelector('[data-month-events]')
                  ?.getClientRects().length
              ) {
                props.onSelectSlot?.({ date: d });
              }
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
          {rows
            .slice(0, limit)
            .map((r) =>
              card({ row: r, variant: 'month', inPanel: false, monthDate: d }),
            )}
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
                {rows.map((r) => card({ row: r, variant: 'agenda' }))}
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

  return {
    ...sessionState,
    controls,
    card,
    toolbar,
    count,
    hasPanel,
    dayAgenda,
    monthDay,
  };
}
