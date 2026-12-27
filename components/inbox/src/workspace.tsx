import {
  ArrowLeft,
  PanelLeft,
  PanelRight,
  Columns2,
  Maximize2,
  Minimize2,
  Search,
  SquarePen,
  Inbox as Tray,
  SlidersHorizontal,
  ChevronDown,
  MessagesSquare,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import type { Actor, PageAction } from './model';
import { AgentAvatar, LoadPage } from './thread';

export type Queue = {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
  group?: string;
};
export function InboxSidebar({
  items,
  active,
  onSelect,
  onNew,
}: {
  items: readonly Queue[];
  active: string;
  onSelect: (id: string) => void;
  onNew?: () => void;
}) {
  return (
    <nav
      aria-label="Queues"
      className="h-full overflow-y-auto px-3 pb-5 text-sm"
    >
      <div className="mb-2 flex h-[4.5rem] items-center justify-between px-2">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-[10px] bg-indigo-600 text-white">
            <Tray size={19} strokeWidth={2.2} />
          </span>
          Inbox
        </h2>
        {onNew && (
          <Button
            title="New conversation"
            variant="ghost"
            size="icon"
            onClick={onNew}
            aria-label="New conversation"
          >
            <SquarePen />
          </Button>
        )}
      </div>
      {items.map((q, i) => (
        <div key={q.id}>
          {q.group && q.group !== items[i - 1]?.group && (
            <h3 className="mb-2 mt-7 px-2.5 text-xs font-medium text-muted-foreground">
              {q.group}
            </h3>
          )}
          <Button
            variant="ghost"
            aria-current={q.id === active ? 'page' : undefined}
            className="mb-1 h-10 w-full justify-start gap-3 rounded-lg px-2.5 text-[13px] font-medium text-foreground/80 aria-[current]:bg-indigo-100/70 aria-[current]:font-semibold aria-[current]:text-indigo-800 dark:aria-[current]:bg-indigo-400/15 dark:aria-[current]:text-indigo-200"
            onClick={() => onSelect(q.id)}
          >
            {q.icon}
            <span className="truncate">{q.label}</span>
            <span className="ms-auto text-xs font-medium tabular-nums">
              {q.count}
            </span>
          </Button>
        </div>
      ))}
    </nav>
  );
}

export type ListItem = {
  id: string;
  customer: Actor;
  subject: string;
  preview: string;
  time: string;
  unread?: boolean;
  icon?: ReactNode;
  indicator?: ReactNode;
};
export function ConversationList<T>({
  items,
  getItem,
  active,
  onSelect,
  title,
  search,
  filters,
  tools,
  bulk,
  page,
  compact,
  onMenu,
  empty,
}: {
  items: readonly T[];
  getItem: (record: T) => ListItem;
  active: string | null;
  onSelect: (id: string) => void;
  title: ReactNode;
  search?: { value: string; onChange: (value: string) => void };
  tools?: ReactNode;
  filters?: ReactNode;
  bulk?: {
    selected: ReadonlySet<string>;
    toggle: (id: string) => void;
    actions: ReactNode;
  };
  page?: PageAction;
  compact?: boolean;
  onMenu?: (item: T, event: React.MouseEvent) => void;
  empty?: ReactNode;
}) {
  return (
    <section
      aria-label="Conversation list"
      className="flex h-full min-h-0 flex-col"
    >
      <div className="px-4 pb-3">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-1 sm:min-h-[4.5rem]">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {tools}
        </div>
        {search && (
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search conversations"
              className="h-9 rounded-lg border-transparent bg-muted/70 ps-9 pe-9 text-sm shadow-none focus-visible:bg-background"
              placeholder="Search conversations"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
            />
            {search.value && (
              <Button
                className="absolute end-1 top-1"
                size="icon-sm"
                variant="ghost"
                aria-label="Clear search"
                onClick={(e) => {
                  e.currentTarget.parentElement
                    ?.querySelector('input')
                    ?.focus();
                  search.onChange('');
                }}
              >
                <X />
              </Button>
            )}
          </div>
        )}
        {filters && <div className="mt-2 empty:hidden">{filters}</div>}
        {bulk && <div className="mt-2">{bulk.actions}</div>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {!items.length &&
          (empty ?? (
            <p className="p-6 text-center text-muted-foreground">
              {search?.value
                ? 'No conversations match this search.'
                : 'No conversations here'}
            </p>
          ))}
        {items.map((item, i) => {
          const r = getItem(item);
          return (
            <div
              key={r.id}
              className="mb-1 flex rounded-xl transition-colors hover:bg-muted/60 has-aria-current:bg-indigo-50 dark:has-aria-current:bg-indigo-400/15"
            >
              {bulk && (
                <input
                  type="checkbox"
                  className="ms-2 size-4 self-center"
                  aria-label={'Select ' + r.customer.name}
                  checked={bulk.selected.has(r.id)}
                  onChange={() => bulk.toggle(r.id)}
                />
              )}
              <button
                type="button"
                data-conversation={r.id}
                aria-current={active === r.id ? 'true' : undefined}
                onContextMenu={
                  onMenu
                    ? (e) => {
                        e.preventDefault();
                        onMenu(item, e);
                      }
                    : undefined
                }
                onClick={() => onSelect(r.id)}
                onKeyDown={(e) => {
                  const to = (
                    {
                      ArrowDown: i + 1,
                      ArrowUp: i - 1,
                      Home: 0,
                      End: items.length - 1,
                    } as Record<string, number>
                  )[e.key];
                  if (to === undefined) return;
                  e.preventDefault();
                  e.currentTarget.parentElement?.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[data-conversation]')
                    [to]?.focus();
                }}
                className={
                  'flex w-full min-w-0 cursor-pointer gap-3 rounded-xl px-3 text-start text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ' +
                  (compact ? 'py-2' : 'py-3.5')
                }
              >
                {!compact && (
                  <span className="relative mt-0.5 shrink-0 self-start [&>span:first-child]:size-9">
                    <AgentAvatar actor={r.customer} />
                    {r.icon && (
                      <span className="absolute -end-1 -bottom-1 grid size-[18px] place-items-center rounded-full border bg-background text-foreground/75 [&_svg]:size-[11px]">
                        {r.icon}
                      </span>
                    )}
                  </span>
                )}
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex items-center gap-1.5">
                    {r.unread && (
                      <span
                        aria-label="Unread"
                        className="size-2 shrink-0 rounded-full bg-indigo-600 dark:bg-indigo-400"
                      />
                    )}
                    <span className="truncate font-semibold">
                      {r.customer.name}
                    </span>
                    <span className="ms-auto whitespace-nowrap text-xs text-foreground/65">
                      {r.time}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[13px]">
                    {compact && r.icon}
                    <span className="truncate font-medium">{r.subject}</span>
                  </span>
                  <span className="block truncate text-[13px] text-foreground/70">
                    {r.preview}
                  </span>
                  {r.indicator}
                </span>
              </button>
            </div>
          );
        })}
        {page && (
          <div className="p-2">
            <LoadPage page={page}>Load more</LoadPage>
          </div>
        )}
      </div>
    </section>
  );
}

export function Inbox({
  sidebar,
  list,
  children,
  details,
  selected,
  onBack,
  bar,
  listWidth = 344,
  defaultDetailsOpen = false,
  detailsWidth = 284,
}: {
  sidebar?: ReactNode;
  list: ReactNode;
  children: ReactNode | ((detailsButton: ReactNode) => ReactNode);
  defaultDetailsOpen?: boolean;
  details?: ReactNode;
  selected: string | null;
  onBack: () => void;
  bar?: ReactNode;
  listWidth?: number;
  detailsWidth?: number;
}) {
  const root = useRef<HTMLDivElement>(null),
    main = useRef<HTMLDivElement>(null),
    rows = useRef<HTMLDivElement>(null);
  const [width, set] = useState(0),
    [nav, toggle] = useState(true),
    [info, expand] = useState(defaultDetailsOpen),
    [full, max] = useState(false),
    [hidden, hide] = useState(false);
  const narrow = width < listWidth + 420;
  const [drawer, open] = useState<'queues' | 'details'>();
  const back = useRef<HTMLButtonElement>(null);
  const queuesTrigger = useRef<HTMLButtonElement>(null);
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  const lastDrawer = useRef(drawer);
  const canPin = width >= listWidth + 668;
  const showSidebar = !!sidebar && nav && canPin;
  const canInspect =
    width >=
      (hidden ? 0 : listWidth) + detailsWidth + 480 + (showSidebar ? 224 : 0) &&
    !narrow;
  const showInfo = canInspect && info;
  const previous = useRef(selected);
  useEffect(() => {
    const observer = new ResizeObserver((entries) =>
      set(entries[0]!.contentRect.width),
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (selected !== previous.current) {
      const before = previous.current;
      previous.current = selected;
      open(undefined);
      if (selected) main.current?.focus();
      else
        Array.from(
          rows.current?.querySelectorAll<HTMLButtonElement>(
            '[data-conversation]',
          ) ?? [],
        )
          .find((el) => el.dataset.conversation === before)
          ?.focus();
    }
  }, [selected]);
  useEffect(() => {
    const closing = lastDrawer.current;
    lastDrawer.current = drawer;
    if (drawer) back.current?.focus();
    else if (
      closing &&
      (document.activeElement === document.body ||
        document.activeElement === back.current ||
        !document.activeElement)
    ) {
      (closing === 'queues' ? queuesTrigger : detailsTrigger).current?.focus();
    }
  }, [drawer]);
  const thread = !!selected && !drawer;
  const canPlaceDetails = typeof children === 'function' && !narrow;
  const detailsButton = details && selected && (
    <Button
      variant="ghost"
      size="icon"
      ref={detailsTrigger}
      aria-label="Customer details"
      title="Customer details"
      aria-expanded={showInfo || drawer === 'details'}
      className="text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
      onClick={() => (canInspect ? expand(!info) : open('details'))}
    >
      <PanelRight />
    </Button>
  );
  const [options, showOptions] = useState(false);
  const view = (
    <Popover open={options} onOpenChange={showOptions}>
      <PopoverTrigger
        render={
          <Button
            size="icon"
            variant="ghost"
            title="View options"
            aria-label="View options"
          />
        }
      >
        <SlidersHorizontal />
      </PopoverTrigger>
      <PopoverContent className="w-52 gap-1 p-1.5">
        {sidebar && canPin && (
          <Button
            variant="ghost"
            className="justify-start"
            onClick={() => {
              showOptions(false);
              toggle(!nav);
            }}
          >
            <PanelLeft />
            {nav ? 'Hide queues' : 'Show queues'}
          </Button>
        )}
        {!narrow && selected && (
          <Button
            variant="ghost"
            className="justify-start"
            onClick={() => {
              showOptions(false);
              hide(!hidden);
            }}
          >
            <Columns2 />
            {hidden ? 'Show list' : 'Hide list'}
          </Button>
        )}
        <Button
          variant="ghost"
          className="justify-start"
          onClick={() => {
            showOptions(false);
            max(!full);
          }}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
          {full ? 'Exit fullscreen' : 'Fullscreen'}
        </Button>
      </PopoverContent>
    </Popover>
  );
  const dock = showSidebar && !drawer && (canPlaceDetails || !details);

  function conversationContent() {
    if (selected) {
      if (typeof children === 'function') {
        return children(canPlaceDetails ? detailsButton : null);
      }
      return children;
    }
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
        <MessagesSquare size={30} strokeWidth={1.5} />
        <p>Choose a conversation to read and reply.</p>
      </div>
    );
  }
  return (
    <div
      ref={root}
      className={
        'flex min-h-0 min-w-0 flex-col bg-background text-sm text-foreground ' +
        (full ? 'fixed inset-0 z-40' : 'size-full')
      }
      onKeyDown={(e) => {
        if (!e.defaultPrevented && e.key === 'Escape') {
          if (options) showOptions(false);
          else if (drawer) open(undefined);
          else max(false);
        }
      }}
    >
      {!dock && (
        <div className="flex min-h-12 flex-wrap items-center gap-1 border-b px-2 sm:px-3">
          {(drawer || (narrow && thread)) && (
            <Button
              variant="ghost"
              ref={back}
              aria-label="Back to inbox"
              onClick={() => (drawer ? open(undefined) : onBack())}
            >
              <ArrowLeft />
              Back
            </Button>
          )}
          {!drawer && !showSidebar && sidebar && !(narrow && thread) && (
            <Button
              variant="ghost"
              ref={queuesTrigger}
              aria-label="Toggle queues"
              onClick={() => (canPin ? toggle(true) : open('queues'))}
            >
              <PanelLeft />
              Queues
            </Button>
          )}
          <span className="ms-auto" />
          {!drawer && (
            <>
              {bar}
              {!canPlaceDetails && detailsButton}
              {view}
            </>
          )}
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {sidebar && ((showSidebar && !drawer) || drawer === 'queues') && (
          <div
            className={
              'flex min-h-0 flex-col bg-slate-50/80 dark:bg-muted/25 ' +
              (drawer ? 'w-full' : 'w-56 shrink-0 border-e')
            }
          >
            <div
              className="min-h-0 flex-1"
              onClick={(e) => {
                if ((e.target as Element).closest('button')) open(undefined);
              }}
            >
              {sidebar}
            </div>
            {dock && (
              <div className="mx-4 flex min-h-16 flex-wrap items-center justify-between gap-1 border-t py-2">
                {bar}
                {view}
              </div>
            )}
          </div>
        )}
        <div
          ref={rows}
          style={{ width: narrow ? '100%' : listWidth }}
          className={
            drawer || (thread && (narrow || hidden))
              ? 'hidden'
              : 'shrink-0 border-e'
          }
        >
          {list}
        </div>
        <div
          ref={main}
          tabIndex={-1}
          className={
            drawer || (narrow && !selected)
              ? 'hidden'
              : 'min-w-0 flex-1 outline-none'
          }
        >
          {conversationContent()}
        </div>
        {details && ((showInfo && !drawer) || drawer === 'details') && (
          <aside
            className="shrink-0 overflow-auto border-s"
            style={{ width: drawer ? '100%' : detailsWidth }}
          >
            {details}
          </aside>
        )}
      </div>
    </div>
  );
}
export function ConversationDetails({
  header,
  sections,
}: {
  header: ReactNode;
  sections: readonly {
    id: string;
    title: string;
    content: ReactNode;
    open?: boolean;
  }[];
}) {
  return (
    <div className="divide-y [&_summary::-webkit-details-marker]:hidden">
      <div className="p-5">{header}</div>
      {sections.map((s) => (
        <details key={s.id} open={s.open} className="group/section p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
            {s.title}
            <ChevronDown className="size-4 text-muted-foreground group-open/section:rotate-180" />
          </summary>
          <div className="mt-3 space-y-2 text-sm">{s.content}</div>
        </details>
      ))}
    </div>
  );
}
export function SLAIndicator({
  now,
  waitingSince,
  firstResponseAt,
  deadline,
  paused,
  completed,
  dueSoon = 900000,
}: {
  now: number;
  waitingSince: string | null;
  firstResponseAt?: string | null;
  deadline?: number;
  paused?: boolean;
  completed?: boolean;
  dueSoon?: number;
}) {
  function deadlineState() {
    if (completed) {
      return 'Completed';
    }
    if (paused) {
      return 'Paused';
    }
    if (deadline === undefined) {
      return '';
    }
    if (deadline <= now) {
      return 'Overdue';
    }
    if (deadline - now <= dueSoon) {
      return 'Due soon';
    }
    return 'On track';
  }
  const state = deadlineState();
  return (
    <span
      className={
        'text-xs ' +
        (state === 'Overdue' ? 'text-destructive' : 'text-muted-foreground')
      }
    >
      {[
        waitingSince && !completed
          ? 'Waiting ' +
            Math.max(0, Math.floor((now - Date.parse(waitingSince)) / 60000)) +
            'm'
          : '',
        state,
        firstResponseAt ? 'First response ' + firstResponseAt : '',
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
}
export function SupportActions({
  actions,
}: {
  actions: readonly {
    id: string;
    label: string;
    confirm?: string;
    run: () => void;
    disabled?: boolean;
  }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button
          key={a.id}
          size="sm"
          variant="outline"
          disabled={a.disabled}
          onClick={() => {
            if (!a.confirm || window.confirm(a.confirm)) a.run();
          }}
        >
          {a.label}
        </Button>
      ))}
    </div>
  );
}
