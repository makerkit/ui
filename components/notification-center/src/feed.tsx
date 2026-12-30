'use client';
import {
  Bell,
  ChevronDown,
  Ellipsis,
  Inbox,
  LoaderCircle,
  MailCheck,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@kit/ui/dropdown-menu';
import { Skeleton } from '@kit/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kit/ui/tooltip';

import {
  english,
  notificationClock,
  type Notice,
  type TimeOptions,
  type Translate,
} from './model';
import {
  useNotificationCenter,
  type CenterOptions,
  type WriteState,
} from './state';

export interface RowSlots {
  leading?: ReactNode;
  content?: ReactNode;
  context?: ReactNode;
  actions?: ReactNode;
  unavailable?: string;
  menu?: ReadonlyArray<{
    id: string;
    label: string;
    disabled?: boolean;
    onSelect: () => void;
  }>;
}
export interface NotificationRowContext {
  /** Available when the current destination can be opened. */
  onActivate?: (() => void) | undefined;
  /** Marks an unread item or reconciles an uncertain receipt. */
  onMarkRead?: (() => void) | undefined;
  state?: WriteState | undefined;
}
export interface ItemProps extends RowSlots, NotificationRowContext {
  item: Notice;
  density?: 'compact' | 'comfortable' | undefined;
  clock?: ReturnType<typeof notificationClock>;
  translate?: Translate;
}
export function NotificationItem({
  item,
  leading,
  content,
  context,
  actions,
  menu,
  unavailable,
  onActivate,
  onMarkRead,
  state,
  density,
  clock = notificationClock(),
  translate: t = english,
}: ItemProps) {
  const time = clock.format(item.createdAt);
  const timestamp = useId();
  const busy = state === 'pending';
  const unread = item.readAt === null && !busy;
  const compact = density === 'compact';

  const title =
    onActivate && !unavailable ? (
      <button
        type="button"
        className="focus-visible:ring-ring min-h-6 rounded-sm text-start hover:underline focus-visible:ring-2"
        onClick={onActivate}
      >
        {item.title}
      </button>
    ) : (
      item.title
    );

  return (
    <article
      data-slot="notification-item"
      aria-busy={busy}
      data-unread={unread}
      className={
        'hover:bg-muted/40 flex min-w-0 items-start gap-3 transition-colors motion-reduce:transition-none ' +
        (compact ? 'px-4 py-3' : 'px-3 py-4 sm:px-5')
      }
    >
      <div className="relative mt-0.5 shrink-0">
        {leading ?? (
          <span className="bg-muted text-muted-foreground grid size-8 place-items-center rounded-full">
            <Bell aria-hidden className="size-4" />
          </span>
        )}
        {unread && (
          <span className="bg-primary ring-background absolute -end-px -top-px size-2.5 rounded-full ring-2">
            <span className="sr-only">{t('Unread')}</span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-sm [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <div
            className={
              'min-w-0 flex-1 basis-32 leading-5 ' +
              (unread ? 'font-semibold' : 'text-muted-foreground font-medium')
            }
          >
            {title}
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <time
                  dateTime={
                    Number.isFinite(Date.parse(item.createdAt))
                      ? item.createdAt
                      : undefined
                  }
                  tabIndex={0}
                  aria-describedby={timestamp}
                  className="text-muted-foreground focus-visible:ring-ring max-w-full rounded-sm text-xs tabular-nums focus-visible:ring-2"
                />
              }
            >
              {time.text}
            </TooltipTrigger>
            <TooltipContent
              role="tooltip"
              className="motion-reduce:animate-none!"
            >
              {time.label}
            </TooltipContent>
          </Tooltip>
          <span hidden id={timestamp}>
            {time.label}
          </span>
        </div>
        {busy && (
          <span className="sr-only" role="status">
            {t('Marking as read…')}
          </span>
        )}
        {content ?? (
          <p className="text-muted-foreground text-[13px] leading-5 whitespace-pre-line">
            {item.body}
          </p>
        )}
        {context}
        {unavailable && (
          <p className="text-muted-foreground text-xs">{unavailable}</p>
        )}
        {actions && (
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            {actions}
          </div>
        )}
        {onMarkRead && (state === 'failed' || state === 'uncertain') && (
          <div
            className="flex flex-wrap items-center gap-2 text-xs"
            role="alert"
          >
            {t(
              state === 'failed'
                ? 'Could not mark as read.'
                : 'Read status unknown.',
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onMarkRead}
            >
              {t(state === 'failed' ? 'Retry' : 'Refresh')}
            </Button>
          </div>
        )}
      </div>
      {((onMarkRead && item.readAt === null) || !!menu?.length) && (
        <div className="flex shrink-0 flex-col items-center gap-1">
          {onMarkRead && item.readAt === null && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground max-lg:size-10"
              aria-disabled={busy}
              onClick={busy ? undefined : onMarkRead}
              aria-label={t('Mark as read') + ' · ' + item.title}
              title={t('Mark as read')}
            >
              {busy ? (
                <LoaderCircle className="motion-safe:animate-spin" />
              ) : (
                <MailCheck />
              )}
            </Button>
          )}
          {!!menu?.length && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="text-muted-foreground max-lg:size-10"
                    aria-label={t('More actions') + ' · ' + item.title}
                  />
                }
              >
                <Ellipsis />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {menu.map((action) => (
                  <DropdownMenuItem
                    key={action.id}
                    disabled={!!action.disabled}
                    onClick={action.onSelect}
                  >
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </article>
  );
}

export interface GroupProps {
  summary: ReactNode;
  count: number;
  unread?: number;
  avatars?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  translate?: Translate;
}
export function NotificationGroup({
  summary,
  count,
  unread,
  avatars,
  actions,
  children,
  expanded,
  onExpandedChange,
  translate: t = english,
}: GroupProps) {
  const [local, set] = useState(false);
  const id = useId();
  const open = expanded ?? local;
  const custom = typeof summary !== 'string' && typeof summary !== 'number';

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 sm:px-5">
        {avatars}
        {custom && (
          <div id={id + '-summary'} className="min-w-0 text-sm font-medium">
            {summary}
          </div>
        )}
        <Button
          type="button"
          variant="ghost"
          className="h-auto min-h-10 min-w-0 flex-1 flex-wrap justify-start gap-2 py-2 text-start [overflow-wrap:anywhere] whitespace-normal"
          aria-labelledby={
            custom ? id + '-summary ' + id + '-totals' : undefined
          }
          aria-controls={id}
          aria-expanded={open}
          onClick={() => {
            set(!open);
            onExpandedChange?.(!open);
          }}
        >
          <ChevronDown className={open ? '' : '-rotate-90 rtl:rotate-90'} />
          {!custom && summary}
          <span id={id + '-totals'} className="text-muted-foreground text-xs">
            {t('{count} notifications', count)}{' '}
            {unread !== undefined && ' · ' + t('{count} unread', unread)}
          </span>
        </Button>
        {actions}
      </div>
      <div id={id} hidden={!open} className="ms-5 border-s">
        {children}
      </div>
    </div>
  );
}

export interface ListProps<T extends Notice>
  extends CenterOptions<T>, TimeOptions {
  density?: ItemProps['density'];
  groupByDate?: boolean;
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  empty?: ReactNode;
  incoming?: { count: number; reveal: () => void };
  slots?: (item: T) => RowSlots;
  renderItem?: (
    item: T,
    row: ReactNode,
    context: NotificationRowContext,
  ) => ReactNode;
}
export function NotificationList<T extends Notice>(props: ListProps<T>) {
  const center = useNotificationCenter(props);
  return <Feed key={props.scopeKey} {...props} center={center} />;
}
/** @internal Shared rendering surface for the standalone and composed lists. */
export function Feed<T extends Notice>(
  props: ListProps<T> & {
    center: ReturnType<typeof useNotificationCenter<T>>;
  },
) {
  const {
    loading,
    failed,
    empty,
    onRetry,
    translate: t = english,
    density,
    pagination,
    incoming,
    locale,
    timeZone,
    now,
    weekStartsOn,
  } = props;

  const {
    items,
    readState,
    markRead,
    activate,
    loadMore,
    loadingMore,
    pageFailed,
  } = props.center;

  const [instant, tick] = useState(Date.now);

  useEffect(() => {
    if (now !== undefined) {
      return;
    }

    const timer = setInterval(() => tick(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [now]);

  const clock = useMemo(
    () =>
      notificationClock({
        ...(locale !== undefined && { locale }),
        ...(timeZone !== undefined && { timeZone }),
        ...(weekStartsOn !== undefined && { weekStartsOn }),
        translate: t,
        now: now ?? instant,
      }),
    [locale, timeZone, now, instant, weekStartsOn, t],
  );

  const more = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const revealing = useRef(false);

  useLayoutEffect(() => {
    if (!revealing.current || incoming?.count) {
      return;
    }

    revealing.current = false;
    const region = list.current;
    region?.focus({ preventScroll: true });

    region
      ?.querySelector(':scope > ul > li')
      ?.scrollIntoView({ block: 'start' });
  });

  const focused = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (
      focused.current &&
      !focused.current.isConnected &&
      document.activeElement === document.body
    ) {
      focused.current = null;
      list.current?.focus({ preventScroll: true });
    }
  });

  useEffect(() => {
    const target = more.current;

    if (
      !target ||
      !pagination?.infinite ||
      !globalThis.IntersectionObserver ||
      pageFailed ||
      loadingMore
    ) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        void loadMore();
      }
    });

    observer.observe(target);
    return () => observer.disconnect();
  }, [
    pagination?.infinite,
    pagination?.cursor,
    pageFailed,
    loadingMore,
    loadMore,
  ]);

  const initial = items.length === 0;

  return (
    <div
      ref={list}
      data-slot="notification-list"
      tabIndex={-1}
      aria-label={t('Notification list')}
      role="region"
      className="focus-visible:ring-ring min-w-0 rounded-md focus-visible:ring-2 focus-visible:ring-inset"
      onFocusCapture={(e) => {
        focused.current = e.target;
      }}
      onBlurCapture={(e) => {
        if (e.relatedTarget) {
          focused.current = null;
        }
      }}
    >
      {incoming && incoming.count > 0 && (
        <div className="sticky top-0 z-10 flex h-0 justify-center">
          <div className="bg-background mt-1.5 h-fit max-w-full rounded-lg shadow-sm">
            <Button
              type="button"
              size="sm"
              className="h-auto min-h-8 max-w-full [overflow-wrap:anywhere] whitespace-normal"
              onClick={() => {
                revealing.current = true;
                incoming.reveal();
              }}
            >
              {t(
                incoming.count === 1
                  ? '{count} new notification'
                  : '{count} new notifications',
                incoming.count,
              )}
            </Button>
          </div>
        </div>
      )}
      {initial && loading && (
        <div role="status" className="space-y-6 p-5">
          <span className="sr-only">{t('Loading notifications')}</span>
          {['a', 'b', 'c'].map((key) => (
            <div key={key} className="flex gap-3">
              <Skeleton className="size-8 rounded-full motion-reduce:animate-none" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-3/4 motion-reduce:animate-none" />
                <Skeleton className="h-3 w-1/2 motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      )}
      {failed && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 p-6 text-sm"
        >
          {t('Could not load notifications.')}
          {onRetry && (
            <Button type="button" variant="outline" onClick={onRetry}>
              {t('Retry')}
            </Button>
          )}
        </div>
      )}
      {initial &&
        !failed &&
        !loading &&
        (empty ?? (
          <div
            className="text-muted-foreground grid justify-items-center gap-3 px-4 py-12 text-sm"
            role="status"
          >
            <Inbox aria-hidden />
            {t('No notifications')}
          </div>
        ))}
      {!initial && (
        <ul className="divide-y">
          {items
            .map((item) => {
              const slots = props.slots?.(item);

              const context: NotificationRowContext = {
                state: readState(item),
                ...(props.center.canMarkRead(item) && {
                  onMarkRead: () => markRead(item),
                }),
                ...(props.onActivate &&
                  !slots?.unavailable && { onActivate: () => activate(item) }),
              };

              const row = (
                <NotificationItem
                  item={item}
                  clock={clock}
                  translate={t}
                  density={density}
                  {...slots}
                  {...context}
                />
              );

              const content = props.renderItem
                ? props.renderItem(item, row, context)
                : row;

              // Existing renderers can omit a row by returning nothing.
              if (content === null || content === undefined) {
                return null;
              }

              const group = props.groupByDate
                ? clock.group(item.createdAt)
                : '';

              return { group, item, content };
            })
            .filter((row) => row !== null)
            .map(({ group, item, content }, index, rows) => {
              const heading = group && rows[index - 1]?.group !== group;

              return (
                <li key={item.id}>
                  {heading && (
                    <h3 className="bg-muted/40 text-muted-foreground px-4 py-2 text-xs font-medium">
                      {group}
                    </h3>
                  )}
                  {content}
                </li>
              );
            })}
        </ul>
      )}
      {pagination && !loading && !(initial && failed) && (
        <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-2 py-3 text-xs">
          {pageFailed && (
            <span role="alert">{t('Could not load older notifications.')}</span>
          )}
          {pagination.cursor !== null ? (
            <Button
              type="button"
              ref={more}
              variant="outline"
              size="sm"
              className="max-lg:min-h-10"
              onClick={() => void loadMore()}
              aria-disabled={loadingMore}
              aria-busy={loadingMore}
              aria-live="polite"
            >
              {loadingMore
                ? t('Loading…')
                : t(pageFailed ? 'Retry' : 'Load more')}
            </Button>
          ) : (
            !initial && t('End of notifications')
          )}
        </div>
      )}
    </div>
  );
}
