import {
  ArrowLeft,
  PanelLeft,
  PanelRight,
  Columns2,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  ChevronDown,
  MessagesSquare,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { InboxLabels, useLabels } from './labels';
import type { InboxTranslate } from './model';
export {
  type Queue,
  InboxSidebar,
  type ListItem,
  ConversationList,
} from './conversation-list';

export function Inbox({
  sidebar,
  list,
  children,
  details,
  selected,
  empty,
  onBack,
  bar,
  listWidth = 344,
  defaultDetailsOpen = false,
  detailsWidth = 284,
  className = '',
  translate,
}: {
  sidebar?: ReactNode;
  list: ReactNode;
  children: ReactNode | ((detailsButton: ReactNode) => ReactNode);
  defaultDetailsOpen?: boolean;
  details?: ReactNode;
  selected: string | null;
  empty?: ReactNode;
  onBack: () => void;
  bar?: ReactNode;
  listWidth?: number;
  detailsWidth?: number;
  className?: string;
  translate?: InboxTranslate;
}) {
  const t = useLabels(translate);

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

      if (selected) {
        main.current?.focus();
      } else {
        Array.from(
          rows.current?.querySelectorAll<HTMLButtonElement>(
            '[data-conversation]',
          ) ?? [],
        )
          .find((el) => el.dataset.conversation === before)
          ?.focus();
      }
    }
  }, [selected]);

  useEffect(() => {
    const closing = lastDrawer.current;
    lastDrawer.current = drawer;

    if (drawer) {
      back.current?.focus();
    } else if (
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
      aria-label={t('Customer details')}
      title={t('Customer details')}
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
            title={t('View options')}
            aria-label={t('View options')}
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
            {t(nav ? 'Hide queues' : 'Show queues')}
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
            {t(hidden ? 'Show list' : 'Hide list')}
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
          {t(full ? 'Exit fullscreen' : 'Fullscreen')}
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
      empty ?? (
        <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <MessagesSquare size={30} strokeWidth={1.5} />
          <p>{t('Choose a conversation to read and reply.')}</p>
        </div>
      )
    );
  }

  const content = (
    <div
      ref={root}
      data-slot="inbox"
      className={
        'bg-background text-foreground flex min-h-0 min-w-0 flex-col text-sm ' +
        (full ? 'fixed inset-0 z-40' : 'size-full') +
        ' ' +
        className
      }
      onKeyDown={(e) => {
        if (!e.defaultPrevented && e.key === 'Escape') {
          if (options) {
            showOptions(false);
          } else if (drawer) {
            open(undefined);
          } else {
            max(false);
          }
        }
      }}
    >
      {!dock && (
        <div className="flex min-h-12 flex-wrap items-center gap-1 border-b px-2 sm:px-3">
          {(drawer || (narrow && thread)) && (
            <Button
              variant="ghost"
              ref={back}
              aria-label={t('Back to inbox')}
              onClick={() => (drawer ? open(undefined) : onBack())}
            >
              <ArrowLeft />
              {t('Back')}
            </Button>
          )}
          {!drawer && !showSidebar && sidebar && !(narrow && thread) && (
            <Button
              variant="ghost"
              ref={queuesTrigger}
              aria-label={t('Toggle queues')}
              onClick={() => (canPin ? toggle(true) : open('queues'))}
            >
              <PanelLeft />
              {t('Queues')}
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
              'bg-muted/25 flex min-h-0 flex-col ' +
              (drawer ? 'w-full' : 'w-56 shrink-0 border-e')
            }
          >
            <div
              className="min-h-0 flex-1"
              onClick={(e) => {
                if ((e.target as Element).closest('button')) {
                  open(undefined);
                }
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
          data-slot="inbox-list"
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
          data-slot="inbox-conversation"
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
            data-slot="inbox-details"
            className="shrink-0 overflow-auto border-s"
            style={{ width: drawer ? '100%' : detailsWidth }}
          >
            {details}
          </aside>
        )}
      </div>
    </div>
  );

  return <InboxLabels.Provider value={t}>{content}</InboxLabels.Provider>;
}

export function ConversationDetails({
  header,
  sections,
}: {
  header: ReactNode;
  sections: ReadonlyArray<{
    id: string;
    title: string;
    content: ReactNode;
    open?: boolean;
  }>;
}) {
  return (
    <div className="divide-y [&_summary::-webkit-details-marker]:hidden">
      <div className="p-5">{header}</div>
      {sections.map((s) => (
        <details key={s.id} open={s.open} className="group/section p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
            {s.title}
            <ChevronDown className="text-muted-foreground size-4 group-open/section:rotate-180" />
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
  const t = useLabels();

  return (
    <span
      className={
        'text-xs ' +
        (state === 'Overdue' ? 'text-destructive' : 'text-muted-foreground')
      }
    >
      {[
        waitingSince && !completed
          ? t(
              'Waiting {count}m',
              Math.max(0, Math.floor((now - Date.parse(waitingSince)) / 60000)),
            )
          : '',
        state && t(state),
        firstResponseAt
          ? t('First response {time}').replace('{time}', () => firstResponseAt)
          : '',
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
}

export function SupportActions({
  actions,
}: {
  actions: ReadonlyArray<{
    id: string;
    label: string;
    confirm?: string;
    run: () => void;
    disabled?: boolean;
  }>;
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
            if (!a.confirm || window.confirm(a.confirm)) {
              a.run();
            }
          }}
        >
          {a.label}
        </Button>
      ))}
    </div>
  );
}
