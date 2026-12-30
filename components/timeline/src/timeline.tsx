import {
  memo,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@kit/ui/collapsible';
import { ItemGroup, ItemSeparator } from '@kit/ui/item';
import { Separator } from '@kit/ui/separator';
import { Skeleton } from '@kit/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@kit/ui/tabs';

import { AnchoredList } from './anchor';
import { Comment } from './comment';
import {
  ActivityItem,
  ActivityChanges,
  Format,
  type ActivityFormat,
} from './item';
import {
  activityClock,
  mergeActivities,
  groupActivities,
  uniqueActivities,
  type Timestamp,
  type Activity,
  type Calendar,
} from './model';

export interface ActivityGroupProps {
  label: ReactNode;
  children: ReactNode;
  collapsible?: boolean;
  /** Pass the host CollapsibleTrigger render prop. Its children include the label. */
  trigger?: ComponentProps<typeof CollapsibleTrigger>['render'];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ActivityGroup({
  label,
  children,
  collapsible,
  trigger,
  open,
  defaultOpen = true,
  onOpenChange,
}: ActivityGroupProps) {
  const [local, set] = useState(defaultOpen);

  const header = (
    <div
      data-slot="activity-heading"
      className="text-muted-foreground flex min-w-0 items-center gap-3 py-3 text-xs font-medium [overflow-wrap:anywhere]"
    >
      {collapsible ? (
        <CollapsibleTrigger
          render={
            trigger ?? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="group h-auto max-w-full px-0 text-xs whitespace-normal"
              />
            )
          }
        >
          <span aria-hidden className="group-aria-expanded:rotate-90">
            ›
          </span>
          {label}
        </CollapsibleTrigger>
      ) : (
        label
      )}
      <Separator className="min-w-3 flex-1" />
    </div>
  );

  if (!collapsible) {
    return (
      <section>
        {header}
        {children}
      </section>
    );
  }

  return (
    <Collapsible
      open={open ?? local}
      onOpenChange={(value) => {
        set(value);
        onOpenChange?.(value);
      }}
    >
      {header}
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

// Memoize built-in rows while preserving caller-controlled renders.
const DefaultEvent = memo(ActivityEvent);

function Description({ event }: { event: Activity }) {
  const { translate: t } = useContext(Format);

  switch (event.kind) {
    case 'created':
      return t('created');
    case 'deleted':
      return t('deleted');
    case 'restored':
      return t('restored');
    case 'archived':
      return t('archived');
    case 'updated':
      return <ActivityChanges fields={event.fields} />;
    case 'status':
    case 'imported':
    case 'assigned':
    case 'reassigned':
    case 'unassigned': {
      const phrase = {
        status: 'changed status',
        imported: 'imported a status',
        assigned: 'assigned the record',
        reassigned: 'reassigned the record',
        unassigned: 'removed the owner',
      };

      return (
        <>
          {t(phrase[event.kind])}
          {event.from && (
            <>
              {' '}
              {t('from')} <span className="text-foreground">{event.from}</span>
            </>
          )}
          {event.to && (
            <>
              {' '}
              {t('to')}{' '}
              <span className="text-foreground font-medium">{event.to}</span>
            </>
          )}
        </>
      );
    }
    case 'self-assigned':
      return t('assigned themselves');
    case 'linked':
    case 'unlinked':
      return (
        <>
          {t(event.kind)} {event.target ?? t('a record')}
        </>
      );
    case 'attachment-added':
    case 'attachment-removed':
      return (
        <>
          {t(event.kind === 'attachment-added' ? 'attached' : 'removed')}{' '}
          {event.target ?? t('a file')}
        </>
      );
    case 'approval':
      return t(
        {
          requested: 'requested approval',
          approved: 'approved the request',
          rejected: 'rejected the request',
          reassigned: 'reassigned approval',
        }[event.decision],
      );
    case 'custom':
      return event.description;
    default:
      return t('updated the record');
  }
}

export type ActivityDescription = (
  event: Exclude<Activity, { kind: 'comment' }>,
  parts: { description: ReactNode; subject: ReactNode; content: ReactNode },
) => ReactNode;

export function ActivityEvent({
  event,
  subject,
  actions,
  renderDescription,
}: {
  event: Activity;
  subject?: ReactNode;
  actions?: ReactNode;
  renderDescription?: ActivityDescription | undefined;
}) {
  const { translate: t } = useContext(Format);
  const target = subject ?? event.subject;

  if (event.kind === 'comment') {
    return (
      <Comment
        author={event.actor}
        createdAt={event.createdAt}
        editedAt={event.editedAt}
        actions={actions}
        metadata={target}
      >
        {event.body}
      </Comment>
    );
  }

  const lifecycle = ['created', 'archived', 'restored', 'deleted'].includes(
    event.kind,
  );

  const renderTarget = () => {
    if (target) {
      return (
        <span className="text-foreground font-medium">
          {!lifecycle && t('on')} {target}
        </span>
      );
    }

    if (lifecycle) {
      return t('the record');
    }

    return null;
  };

  const description = <Description event={event} />;

  const content = (
    <>
      {description} {renderTarget()}
    </>
  );

  const replacement = renderDescription?.(event, {
    description,
    subject: target,
    content,
  });

  return (
    <ActivityItem
      actor={event.actor}
      timestamp={event.createdAt}
      actions={actions}
    >
      {replacement === undefined ? content : replacement}
    </ActivityItem>
  );
}

export interface HistoryOptions extends Calendar {
  density?: 'compact' | 'comfortable';
  translate?: ActivityFormat['translate'];
  formatTimestamp?: ActivityFormat['formatTimestamp'];
  composer?: ReactNode;
  filters?: ReactNode;
  loading?: boolean;
  empty?: ReactNode;
  error?: ReactNode;
  onRetry?: () => void;
  onLoadMore?: () => void;
  loadMoreLabel?: string;
  navigation?: ReactNode;
  newActivity?: { count: number; show: () => void; label?: string };
  className?: string;
}

export interface ActivityListProps<T> extends HistoryOptions {
  items: ReadonlyArray<T>;
  getId: (item: T) => string;
  getTimestamp: (item: T) => Timestamp;
  renderItem: (item: T) => ReactNode;
  groupBy?:
    | 'day'
    | 'month'
    | false
    | ((item: T) => { key: string; label: ReactNode });
  renderHeading?: (label: ReactNode) => ReactNode;
  /** Configure the disclosure for each contiguous run in display order. */
  groupProps?: (group: {
    key: string;
    label: ReactNode;
    occurrence: number;
    items: ReadonlyArray<T>;
  }) =>
    | Pick<
        ActivityGroupProps,
        'collapsible' | 'open' | 'defaultOpen' | 'onOpenChange' | 'trigger'
      >
    | undefined;
  /** Reverse only if input and display order differ. */
  reverse?: boolean;
}

export interface BuiltInProps extends Omit<
  ActivityListProps<Activity>,
  'getId' | 'getTimestamp' | 'renderItem'
> {
  renderSubject?: (item: Activity) => ReactNode;
  /** Customize the sentence without rebuilding actor, time and action controls. */
  renderDescription?: ActivityDescription;
  renderActions?: (item: Activity) => ReactNode;
}

type History<T> =
  | ActivityListProps<T>
  | BuiltInProps
  | (HistoryOptions & { children: ReactNode });

const original = (label: string) => label;

function content<T>({
  p,
  format,
  feed,
  limit,
}: {
  p: History<T>;
  format: ActivityFormat;
  feed: boolean;
  limit?: number | undefined;
}) {
  if ('children' in p) {
    return p.children;
  }

  function list<R>(rows: ActivityListProps<R>) {
    const values = uniqueActivities(rows.items, rows.getId);

    if (rows.reverse) {
      values.reverse();
    }

    const items = values.slice(0, limit);

    if (!items.length) {
      return null;
    }

    const by = rows.groupBy ?? (feed ? false : 'day');

    const groups = groupActivities(items, (row) => {
      if (typeof by === 'function') {
        return by(row);
      }

      if (by) {
        return format.clock.group(rows.getTimestamp(row), by);
      }

      return { key: 'all', label: null };
    });

    const occurrences = new Map<string, number>();

    return groups.map((group) => {
      const occurrence = occurrences.get(group.key) ?? 0;
      occurrences.set(group.key, occurrence + 1);

      const children = (
        <ItemGroup
          key={group.key}
          className="relative gap-0 has-data-[size=sm]:gap-0 has-data-[size=xs]:gap-0"
        >
          {group.items.map((row, index) => (
            <div
              role="listitem"
              key={rows.getId(row)}
              data-activity=""
              data-slot="activity-row"
              className="relative min-w-0"
            >
              {!feed && group.items.length > 1 && (
                <span
                  aria-hidden
                  className={
                    'bg-border absolute start-3.5 w-px ' +
                    (index === 0 ? 'top-5' : 'top-0') +
                    ' ' +
                    (index === group.items.length - 1
                      ? 'bottom-[calc(100%-1.25rem)]'
                      : 'bottom-0')
                  }
                />
              )}
              <div className="relative">{rows.renderItem(row)}</div>
              {feed && index < group.items.length - 1 && (
                <ItemSeparator className="my-0" />
              )}
            </div>
          ))}
        </ItemGroup>
      );

      return by ? (
        <ActivityGroup
          {...rows.groupProps?.({ ...group, occurrence })}
          key={group.key + '-' + occurrence}
          label={rows.renderHeading?.(group.label) ?? group.label}
        >
          {children}
        </ActivityGroup>
      ) : (
        children
      );
    });
  }

  if ('getId' in p) {
    return list(p);
  }

  return list<Activity>({
    ...p,
    items: mergeActivities<Activity>([], p.items),
    getId: (item) => item.id,
    getTimestamp: (item) => item.createdAt,
    renderItem: (event) => (
      <DefaultEvent
        event={event}
        renderDescription={p.renderDescription}
        subject={p.renderSubject?.(event)}
        actions={p.renderActions?.(event)}
      />
    ),
  });
}

function HistoryView<T>({
  options: p,
  feed = false,
  limit,
}: {
  options: History<T>;
  feed?: boolean;
  limit?: number | undefined;
}) {
  const {
    locale = 'en-US',
    timeZone = 'UTC',
    now,
    translate: t = original,
    formatTimestamp,
  } = p;

  const format = useMemo(
    () => ({
      locale,
      clock: activityClock({
        locale,
        timeZone,
        ...(now !== undefined ? { now } : {}),
      }),
      translate: t,
      formatTimestamp,
    }),
    [locale, timeZone, now, t, formatTimestamp],
  );

  const body = content({ p, format, feed, limit });

  return (
    <Format.Provider value={format}>
      <div
        data-slot="activity-history"
        className={'group/history min-w-0 text-sm ' + (p.className ?? '')}
        data-density={p.density ?? (feed ? 'compact' : 'comfortable')}
      >
        {p.composer}
        {p.filters}
        {p.newActivity && p.newActivity.count > 0 && (
          <div className="sticky top-1 z-10 flex justify-center">
            <Button type="button" size="sm" onClick={p.newActivity.show}>
              {p.newActivity.label ??
                p.newActivity.count +
                  ' ' +
                  t(
                    p.newActivity.count === 1
                      ? 'new activity'
                      : 'new activities',
                  )}
            </Button>
          </div>
        )}
        <AnchoredList>{body}</AnchoredList>
        {!body && !p.loading && !p.error && (
          <div className="text-muted-foreground py-8 text-center">
            {p.empty ?? t('No activity yet')}
          </div>
        )}
        {p.loading && (
          <div role="status" className="space-y-3 py-3">
            <span className="sr-only">{t('Loading activity')}</span>
            <Skeleton className="h-6 w-3/4 motion-reduce:animate-none" />
            <Skeleton className="h-6 w-1/2 motion-reduce:animate-none" />
          </div>
        )}
        {p.error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 py-3">
            {p.error}
            {p.onRetry && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={p.loading}
                onClick={p.onRetry}
              >
                {t('Retry')}
              </Button>
            )}
          </div>
        )}
        {p.onLoadMore && !p.error && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="my-2 w-full"
            disabled={p.loading}
            onClick={p.onLoadMore}
          >
            {p.loadMoreLabel ?? t('Load older activity')}
          </Button>
        )}
        {p.navigation}
      </div>
    </Format.Provider>
  );
}

// Separate overloads give group callbacks the correct item type in JSX.
export function ActivityTimeline<T>(
  props: ActivityListProps<T>,
): React.JSX.Element;
export function ActivityTimeline(props: BuiltInProps): React.JSX.Element;
export function ActivityTimeline<T>(props: History<T>): React.JSX.Element;
export function ActivityTimeline<T>(props: History<T>) {
  return <HistoryView options={props} />;
}

type FeedOptions = {
  limit?: number;
  viewAll?: ReactNode;
};

export function ActivityFeed<T>(
  props: ActivityListProps<T> & FeedOptions,
): React.JSX.Element;
export function ActivityFeed(
  props: BuiltInProps & FeedOptions,
): React.JSX.Element;
export function ActivityFeed<T>(
  props: (ActivityListProps<T> | BuiltInProps) & FeedOptions,
): React.JSX.Element;
export function ActivityFeed<T>(
  props: (ActivityListProps<T> | BuiltInProps) & FeedOptions,
) {
  return (
    <>
      <HistoryView<T> options={props} feed limit={props.limit} />
      {props.viewAll}
    </>
  );
}

export function ActivityFilters<K extends string>({
  value,
  options,
  onChange,
  label = 'Activity categories',
}: {
  value: K;
  options: ReadonlyArray<{
    value: K;
    label: string;
    icon?: ReactNode;
    count?: number;
    disabled?: boolean;
    render?: ComponentProps<typeof TabsTrigger>['render'];
  }>;
  onChange: (value: K) => void;
  label?: string;
}) {
  return (
    <Tabs
      className="min-w-0 overflow-x-auto py-1"
      value={value}
      onValueChange={(next) => {
        const match = options.find((option) => option.value === next);

        if (match && !match.disabled) {
          onChange(match.value);
        }
      }}
    >
      <TabsList variant="line" aria-label={label}>
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            render={option.render}
            className="text-muted-foreground px-2 text-xs"
          >
            {option.icon}
            {option.label}
            {option.count !== undefined && (
              <span className="text-muted-foreground tabular-nums">
                {option.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
