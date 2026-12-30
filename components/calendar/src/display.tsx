'use client';
import { useState, type ReactNode } from 'react';

import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';
import { ButtonGroup } from '@kit/ui/button-group';
import { Calendar as Picker } from '@kit/ui/calendar';
import { Item } from '@kit/ui/item';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
  SelectItem,
} from '@kit/ui/select';

import { useCurrentTime } from './current-time';
import {
  addDays,
  civil,
  clock,
  clockRange,
  entries,
  eventStart,
  formatDay,
  navigate,
  range,
  startWeek,
  type View,
  type Weekday,
  type EventData,
  type Source,
  pickerLabels,
} from './model';
export type Labels = Partial<
  Record<
    | View
    | 'today'
    | 'tomorrow'
    | 'next'
    | 'previous'
    | 'jump'
    | 'empty'
    | 'unavailable'
    | 'loading'
    | 'retry'
    | 'more'
    | 'move'
    | 'cancel'
    | 'save'
    | 'allDay'
    | 'load'
    | 'view'
    | 'partial',
    string
  >
>;
export function Choice<V extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: ReadonlyArray<{ value: V; label: string }>;
  value: V;
  onChange: (value: V) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      // Removing a choice must not reset a controlled edit to the initial item.
      value={options.some((option) => option.value === value) ? value : null}
      disabled={!!disabled}
      onValueChange={(v) => {
        const item = options.find((o) => o.value === v);

        if (item) {
          onChange(item.value);
        }
      }}
    >
      <SelectTrigger aria-label={label} className="h-8 max-w-full min-w-0">
        <SelectValue>
          {options.find((o) => o.value === value)?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export type ToolbarProps = {
  date: string;
  view: View;
  onDateChange: (day: string) => void;
  onViewChange: (view: View) => void;
  views?: ReadonlyArray<View>;
  weekStart?: Weekday;
  locale?: string;
  today?: string;
  timeZone?: string;
  labels?: Labels;
  actions?: ReactNode;
};
export function CalendarToolbar({
  date,
  view,
  onDateChange,
  onViewChange,
  weekStart = 1,
  locale = 'en',
  timeZone = 'UTC',
  today: suppliedToday,
  views = ['month', 'week', 'day', 'agenda'],
  labels: l = {},
  actions,
}: ToolbarProps) {
  const instant = useCurrentTime(suppliedToday);
  const today = suppliedToday ?? civil(instant, timeZone);
  const [open, set] = useState(false);
  const { from, until } = range(date, view, weekStart);

  let title =
    formatDay(from, locale, { day: 'numeric', month: 'short' }) +
    ' – ' +
    formatDay(addDays(until, -1), locale);

  if (view === 'month') {
    title = formatDay(date, locale, { month: 'long', year: 'numeric' });
  }

  if (view === 'day') {
    title = formatDay(date, locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 py-3">
      <ButtonGroup>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={l.previous ?? 'Previous'}
          onClick={() => onDateChange(navigate(date, view, -1))}
        >
          ‹
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onDateChange(today)}
        >
          {l.today ?? 'Today'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={l.next ?? 'Next'}
          onClick={() => onDateChange(navigate(date, view, 1))}
        >
          ›
        </Button>
      </ButtonGroup>
      <Popover open={open} onOpenChange={set}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              className="h-8 max-w-full min-w-0 text-base tracking-tight"
              aria-label={(l.jump ?? 'Jump to date') + ' ' + title}
            />
          }
        >
          <span aria-live="polite" className="truncate">
            {title}
          </span>{' '}
          <span className="text-muted-foreground">⌄</span>
        </PopoverTrigger>
        <PopoverContent className="w-auto">
          <Picker
            mode="single"
            timeZone="UTC"
            labels={pickerLabels(locale)}
            weekStartsOn={weekStart === 7 ? 0 : weekStart}
            defaultMonth={new Date(date)}
            selected={new Date(date)}
            onSelect={(d) => {
              if (d) {
                onDateChange(d.toISOString().slice(0, 10));
                set(false);
              }
            }}
          />
        </PopoverContent>
      </Popover>
      <div className="ms-auto flex max-w-full flex-wrap items-center gap-2">
        {actions}
        {views.length > 1 && (
          <Choice
            label={l.view ?? 'Calendar view'}
            options={views.map((v) => ({
              value: v,
              label: l[v] ?? v[0]!.toUpperCase() + v.slice(1),
            }))}
            value={view}
            onChange={onViewChange}
          />
        )}
      </div>
    </div>
  );
}
const palette = {
  accent: 'bg-sky-500/12 text-sky-900 dark:text-sky-200 border-sky-500',
  positive:
    'bg-emerald-500/12 text-emerald-900 dark:text-emerald-200 border-emerald-500',
  warning:
    'bg-amber-500/15 text-amber-950 dark:text-amber-200 border-amber-500',
  neutral: 'bg-muted text-foreground border-muted-foreground',
};
export type Display = {
  timeZone?: string;
  locale?: string;
  labels?: Labels;
  today?: string;
  weekStart?: Weekday;
};
export function CalendarEvent({
  event: e,
  variant = 'month',
  timeZone = 'UTC',
  locale,
  pending,
  tabIndex,
  icon,
  children,
  onClick,
  labels,
}: Display & {
  event: EventData;
  variant?: View | 'resource' | 'allDay';
  pending?: boolean;
  tabIndex?: number;
  icon?: ReactNode;
  children?: ReactNode;
  onClick?: () => void;
}) {
  const compact = variant === 'month' || variant === 'allDay';
  let time = compact ? '' : (labels?.allDay ?? 'All day');

  if (e.kind === 'timed') {
    time = compact
      ? clock(e.start, timeZone, locale)
      : clockRange(e.start, e.end, timeZone, locale);
  }

  const detail = [
    e.subtitle,
    e.location,
    e.participants?.join(', '),
    e.resources?.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');

  const name = [e.title, time, e.status, detail].filter(Boolean).join(' · ');

  const body = children ?? (
    <span className="block w-full min-w-0 text-start">
      <span
        className={
          variant === 'agenda'
            ? 'block break-words whitespace-normal'
            : 'block truncate'
        }
      >
        {icon}
        {pending ? '… ' : ''}
        {compact && time && (
          <span className="me-1 font-normal tabular-nums">{time}</span>
        )}
        {e.title}
        {e.status && <span className="ms-1 font-normal">· {e.status}</span>}
      </span>
      {!compact && (
        <span className="block text-[11px] font-normal text-balance whitespace-normal tabular-nums">
          {time}
        </span>
      )}
      {!compact && detail && (
        <span
          className={
            variant === 'agenda'
              ? 'block font-normal break-words whitespace-normal'
              : 'block truncate font-normal'
          }
        >
          {detail}
        </span>
      )}
    </span>
  );

  let height = ' h-full items-start py-1';

  if (compact) {
    height = children ? ' min-h-6 h-auto py-0.5' : ' h-6';
  }

  if (variant === 'agenda') {
    height = ' min-h-10 h-auto py-2';
  }

  const style =
    'flex w-full min-w-0 justify-start overflow-hidden rounded-sm border-0 border-s-2 px-1.5 text-xs font-medium ' +
    palette[e.color ?? 'accent'] +
    height;

  return onClick ? (
    <Button
      type="button"
      variant="ghost"
      aria-busy={!!pending}
      className={style}
      title={name}
      aria-description={name}
      tabIndex={tabIndex}
      onClick={onClick}
    >
      {body}
    </Button>
  ) : (
    <div className={style} title={name}>
      {body}
    </div>
  );
}
export type Presentation<T> = Display & {
  onEventClick?: (record: T) => void;
  renderEvent?: (record: T, view: View) => ReactNode;
  actions?: (record: T) => ReactNode;
  loadMore?: () => void;
  emptyState?: ReactNode;
  partial?: boolean;
  filtered?: boolean;
  onClearFilters?: () => void;
};
export type AgendaProps<T> = Source<T> &
  Presentation<T> & {
    groupBy?: 'day' | 'week' | ((record: T) => string);
    direction?: 'past' | 'upcoming' | 'all';
    now?: string;
  };
export function emptyMessage(partial?: boolean, filtered?: boolean) {
  if (partial) {
    return 'No events on this page. More results may be available.';
  }

  if (filtered) {
    return 'No events match the current filters.';
  }

  return 'No events in this range';
}
export function Agenda<T = EventData>(props: AgendaProps<T>) {
  const now = useCurrentTime(props.now);

  const {
    timeZone = 'UTC',
    locale,
    today = civil(now, timeZone),
    groupBy,
    labels = {},
    direction = 'all',
  } = props;

  const groups = new Map<string, ReturnType<typeof entries<T>>>();

  const rows = entries<T>(props)
    .map((row) => ({ ...row, date: eventStart(row.event, timeZone) }))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.event.kind === 'timed' ? Date.parse(a.event.start) : 0) -
          (b.event.kind === 'timed' ? Date.parse(b.event.start) : 0),
    );

  if (direction === 'past') {
    rows.reverse();
  }

  for (const row of rows) {
    const { date, event: e } = row;
    let past = date < today;

    if (e.kind === 'timed') {
      past = Date.parse(e.end) <= Date.parse(now);
    }

    if (e.kind === 'allDay') {
      past = e.until <= today;
    }

    if (direction !== 'all' && past !== (direction === 'past')) {
      continue;
    }

    let key = formatDay(date, locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    if (date === today) {
      key = labels.today ?? 'Today';
    }

    if (date === addDays(today, 1)) {
      key = labels.tomorrow ?? 'Tomorrow';
    }

    if (groupBy === 'week') {
      key = formatDay(startWeek(date, props.weekStart), locale);
    }

    if (typeof groupBy === 'function') {
      key = groupBy(row.record);
    }

    const bucket = groups.get(key) ?? [];
    bucket.push(row);
    groups.set(key, bucket);
  }

  return (
    <div className="grid gap-4">
      {!groups.size &&
        (props.emptyState ?? (
          <div className="text-muted-foreground grid justify-items-start gap-2 rounded-lg border border-dashed p-5 text-sm">
            <p>{labels.empty ?? emptyMessage(props.partial, props.filtered)}</p>
            {props.filtered && props.onClearFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={props.onClearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>
        ))}
      {[...groups].map(([key, bucket]) => (
        <section key={key}>
          <h3 className="mb-1 text-sm font-medium">
            {key} <Badge variant="secondary">{bucket.length}</Badge>
          </h3>
          {bucket.map(({ record, event }) => (
            <Item key={event.id} className="gap-2 px-0 py-1">
              {groupBy && groupBy !== 'day' && (
                <time className="text-xs">
                  {formatDay(eventStart(event, timeZone), locale)}
                </time>
              )}
              <div className="min-w-0 flex-1">
                <CalendarEvent
                  {...props}
                  variant="agenda"
                  event={event}
                  {...(props.onEventClick
                    ? { onClick: () => props.onEventClick?.(record) }
                    : {})}
                >
                  {props.renderEvent?.(record, 'agenda')}
                </CalendarEvent>
              </div>
              {props.actions?.(record)}
            </Item>
          ))}
        </section>
      ))}
      {props.loadMore && (
        <Button type="button" variant="outline" onClick={props.loadMore}>
          {labels.load ?? 'Load more'}
        </Button>
      )}
    </div>
  );
}
