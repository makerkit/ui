'use client';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { Move } from './calendar-move';
import {
  Agenda,
  emptyMessage,
  CalendarToolbar,
  type Presentation,
  type ToolbarProps,
} from './display';
import {
  clock,
  formatDay,
  type Source,
  type Span,
  type View,
  type Weekday,
  type EventData,
  type Range,
} from './model';
import { useTimeGrid } from './time-grid';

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
    className?: string;
    date?: string;
    defaultDate?: string;
    view?: View;
    defaultView?: View;
    views?: ReadonlyArray<View>;
    now?: string;
    onDateChange?: (date: string) => void;
    onRangeChange?: (range: Range) => void;
    onViewChange?: (view: View) => void;
    visibleWeekdays?: ReadonlyArray<Weekday>;
    hours?: [number, number];
    interval?: number;
    initialHour?: number;
    working?: (slot: Destination) => boolean;
    disabledDate?: (date: string) => boolean;
    /** Evaluated for each individual destination and the complete dragged selection. */
    canSelectSlot?: (slot: Destination) => boolean;
    /** Evaluated on the complete proposed span before a preview or write. */
    canMove?: (change: Omit<Change<T>, 'requestId'>) => boolean;
    readOnly?: boolean;
    onSelectSlot?: (slot: Destination) => void;
    onMove?: (
      change: Change<T>,
    ) => Promise<'accepted' | 'rejected' | 'unknown'>;
    allowResize?: boolean;
    allowReassign?: boolean;
    lanes?: Array<Lane>;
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

export function Calendar<T = EventData>(props: CalendarProps<T>) {
  const {
    l,
    locale,
    zone,
    today,
    view,
    days,
    message,
    editing,
    root,
    blocked,
    cancel,
    close,
    move,
    track,
    drop,
    controls,
    toolbar,
    loaded,
    count,
    hasPanel,
    dayAgenda,
    monthDay,
    grid,
    scale,
    columns,
    axis,
    sharedAxis,
    headerHeight,
    lane,
  } = useTimeGrid(props);

  return (
    <div
      ref={root}
      data-slot="calendar"
      data-view={view}
      tabIndex={-1}
      className={['min-w-0 text-sm outline-none', props.className]
        .filter(Boolean)
        .join(' ')}
      onPointerMove={track}
      onPointerUp={drop}
      onPointerCancel={cancel}
    >
      {props.toolbar ? (
        props.toolbar(toolbar)
      ) : (
        <CalendarToolbar {...toolbar} />
      )}
      <div
        data-slot="calendar-status"
        role="status"
        className="text-muted-foreground text-xs"
      >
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
        <div data-slot="calendar-month" className="@container">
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
                    className="bg-muted/30 text-muted-foreground py-2 text-center text-xs font-medium @3xl:border-e @3xl:border-b @3xl:px-2 @3xl:text-start"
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
            <div className="text-muted-foreground mb-1 text-xs">{zone}</div>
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
              <div className="bg-background sticky start-0 z-30 border-e">
                <div
                  className={
                    'bg-background text-muted-foreground sticky top-0 flex items-center justify-end border-b pe-2 text-xs font-medium ' +
                    headerHeight
                  }
                >
                  {zone.length <= 8 && zone}
                </div>
                {axis.map((s) => (
                  <div
                    key={s.id}
                    aria-hidden
                    className="text-muted-foreground pe-2 pt-0.5 text-end text-xs font-medium tabular-nums"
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
        <div className="text-muted-foreground mt-2 text-xs">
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
