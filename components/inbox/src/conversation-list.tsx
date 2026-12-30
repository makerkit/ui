import { Search, SquarePen, Inbox as Tray, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { useLabels } from './labels';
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
  items: ReadonlyArray<Queue>;
  active: string;
  onSelect: (id: string) => void;
  onNew?: () => void;
}) {
  const t = useLabels();

  return (
    <nav
      aria-label={t('Queues')}
      className="h-full overflow-y-auto px-3 pb-5 text-sm"
    >
      <div className="mb-2 flex h-[4.5rem] items-center justify-between px-2">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-[10px]">
            <Tray size={19} strokeWidth={2.2} />
          </span>
          {t('Inbox')}
        </h2>
        {onNew && (
          <Button
            title={t('New conversation')}
            variant="ghost"
            size="icon"
            onClick={onNew}
            aria-label={t('New conversation')}
          >
            <SquarePen />
          </Button>
        )}
      </div>
      {items.map((q, i) => (
        <div key={q.id}>
          {q.group && q.group !== items[i - 1]?.group && (
            <h3 className="text-muted-foreground mt-7 mb-2 px-2.5 text-xs font-medium">
              {q.group}
            </h3>
          )}
          <Button
            variant="ghost"
            aria-current={q.id === active ? 'page' : undefined}
            className="text-foreground/80 aria-[current]:bg-primary/10 aria-[current]:text-foreground mb-1 h-10 w-full justify-start gap-3 rounded-lg px-2.5 text-[13px] font-medium aria-[current]:font-semibold"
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
  renderRowActions,
  empty,
}: {
  items: ReadonlyArray<T>;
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
  renderRowActions?: (
    record: T,
    state: { active: boolean; checked: boolean },
  ) => ReactNode;
  empty?: ReactNode;
}) {
  const t = useLabels();

  return (
    <section
      aria-label={t('Conversation list')}
      className="flex h-full min-h-0 flex-col"
    >
      <div className="px-4 pb-3">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-1 sm:min-h-[4.5rem]">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {tools}
        </div>
        {search && (
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              aria-label={t('Search conversations')}
              className="bg-muted/70 focus-visible:bg-background h-9 rounded-lg border-transparent ps-9 pe-9 text-sm shadow-none"
              placeholder={t('Search conversations')}
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
            />
            {search.value && (
              <Button
                className="absolute end-1 top-1"
                size="icon-sm"
                variant="ghost"
                aria-label={t('Clear search')}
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
            <p className="text-muted-foreground p-6 text-center">
              {t(
                search?.value
                  ? 'No conversations match this search.'
                  : 'No conversations here',
              )}
            </p>
          ))}
        {items.map((item, i) => {
          const r = getItem(item);
          const checked = bulk?.selected.has(r.id) ?? false;

          return (
            <div
              key={r.id}
              className="hover:bg-muted/60 has-aria-current:bg-primary/10 mb-1 flex rounded-xl transition-colors"
            >
              {bulk && (
                <input
                  type="checkbox"
                  className="ms-2 size-4 self-center"
                  aria-label={t('Select {name}').replace(
                    '{name}',
                    () => r.customer.name,
                  )}
                  checked={checked}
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

                  if (to === undefined) {
                    return;
                  }

                  e.preventDefault();

                  e.currentTarget.parentElement?.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[data-conversation]')
                    .item(to)
                    ?.focus();
                }}
                className={
                  'focus-visible:outline-ring flex w-full min-w-0 cursor-pointer gap-3 rounded-xl px-3 text-start text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
                  (compact ? 'py-2' : 'py-3.5')
                }
              >
                {!compact && (
                  <span className="relative mt-0.5 shrink-0 self-start [&>span:first-child]:size-9">
                    <AgentAvatar actor={r.customer} />
                    {r.icon && (
                      <span className="bg-background text-foreground/75 absolute -end-1 -bottom-1 grid size-[18px] place-items-center rounded-full border [&_svg]:size-[11px]">
                        {r.icon}
                      </span>
                    )}
                  </span>
                )}
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex items-center gap-1.5">
                    {r.unread && (
                      <span
                        aria-label={t('Unread')}
                        className="bg-primary size-2 shrink-0 rounded-full"
                      />
                    )}
                    <span className="truncate font-semibold">
                      {r.customer.name}
                    </span>
                    <span className="text-foreground/65 ms-auto text-xs whitespace-nowrap">
                      {r.time}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[13px]">
                    {compact && r.icon}
                    <span className="truncate font-medium">{r.subject}</span>
                  </span>
                  <span className="text-foreground/70 block truncate text-[13px]">
                    {r.preview}
                  </span>
                  {r.indicator}
                </span>
              </button>
              {renderRowActions?.(item, { active: active === r.id, checked })}
            </div>
          );
        })}
        {page && (
          <div className="p-2">
            <LoadPage page={page}>{t('Load more')}</LoadPage>
          </div>
        )}
      </div>
    </section>
  );
}
