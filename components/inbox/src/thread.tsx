import {
  ArrowDown,
  LockKeyhole,
  Reply,
  Sparkles,
  Bot,
  CheckCheck,
} from 'lucide-react';
import { useState, useEffect, useRef, type ReactNode } from 'react';

import { Bubble, BubbleContent, BubbleGroup } from '@kit/ui/bubble';
import { Button } from '@kit/ui/button';
import { Marker, MarkerContent } from '@kit/ui/marker';
import {
  Message as Row,
  MessageGroup,
  MessageAvatar,
  MessageHeader,
  MessageContent,
  MessageFooter,
} from '@kit/ui/message';
import {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
} from '@kit/ui/message-scroller';

import {
  groupable,
  recovery,
  safeLink,
  mergeMessages,
  type Actor,
  type Message,
  type PageAction,
  type FileReference,
  type Delivery,
} from './model';

export function AgentPresence({
  status,
}: {
  status: NonNullable<Actor['presence']>;
}) {
  return (
    <span className="inline-flex items-center gap-1 capitalize">
      <span
        className={
          'size-2 rounded-full ' +
          {
            online: 'bg-emerald-600',
            offline: 'bg-muted-foreground',
            busy: 'bg-amber-500',
            away: 'bg-amber-500',
          }[status]
        }
      />
      {status}
    </span>
  );
}
export function AgentAvatar({ actor }: { actor: Actor }) {
  const colors = [
    'bg-teal-100 text-teal-900',
    'bg-orange-100 text-orange-950',
    'bg-indigo-100 text-indigo-950',
    'bg-rose-100 text-rose-950',
    'bg-sky-100 text-sky-950',
  ];
  function avatarContent() {
    if (actor.role === 'bot') {
      return <Bot size={16} />;
    }
    if (['assistant', 'autonomous'].includes(actor.role)) {
      return <Sparkles size={16} />;
    }
    return actor.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((v) => v[0])
      .join('')
      .toUpperCase();
  }
  return (
    <span
      aria-hidden
      className={
        'grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold dark:brightness-90 ' +
        colors[actor.id.charCodeAt(0) % colors.length]
      }
    >
      {avatarContent()}
    </span>
  );
}
export function AgentIdentity({ actor }: { actor: Actor }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <strong className="truncate text-[13px] font-semibold text-foreground">
        {actor.name}
      </strong>
      {actor.label ??
        {
          assistant: 'AI assistant',
          autonomous: 'AI agent',
          bot: 'Bot',
          agent: 'Agent',
          customer: '',
          system: 'System',
          custom: '',
        }[actor.role]}
    </span>
  );
}
export function Conversation({
  header,
  children,
  composer,
}: {
  header?: ReactNode;
  children: ReactNode;
  composer?: ReactNode;
}) {
  return (
    <section className="@container/thread flex size-full min-h-0 min-w-0 flex-col overflow-hidden bg-background text-sm text-foreground">
      {header}
      <div className="min-h-0 flex-1">{children}</div>
      {composer && (
        <div className="mx-auto max-h-[60%] w-full max-w-5xl overflow-auto p-3 pt-1 @lg/thread:px-6 @lg/thread:pb-5">
          {composer}
        </div>
      )}
    </section>
  );
}
export function ConversationHeader({
  title,
  subtitle,
  avatar,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  avatar?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex min-h-[4.5rem] flex-wrap items-center gap-2.5 border-b border-border/70 px-4 py-3 @lg/thread:px-6">
      {avatar}
      <div className="min-w-28 flex-1">
        <h2 className="truncate text-base font-semibold tracking-tight">
          {title}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {subtitle}
        </div>
      </div>
      {actions}
    </header>
  );
}
export function DeliveryIndicator({
  value,
  onRecover,
}: {
  value: Delivery;
  onRecover?: (action: 'retry' | 'reconcile', revision: number) => void;
}) {
  const action = recovery(value);
  return (
    <span className="inline-flex items-center gap-1">
      {['delivered', 'read'].includes(value.status) && <CheckCheck size={14} />}
      <span className="capitalize">{value.status}</span>
      {value.attempt != null && ' · Attempt ' + value.attempt}
      {action && onRecover && (
        <Button
          size="xs"
          variant="outline"
          onClick={() => onRecover(action, value.revision)}
        >
          {action === 'retry' ? 'Retry delivery' : 'Check receipt'}
        </Button>
      )}
    </span>
  );
}
export function LoadPage({
  page,
  children,
}: {
  page: PageAction;
  children: ReactNode;
}) {
  return (
    <Button
      variant="outline"
      disabled={page.pending}
      onClick={() => page.load(page.cursor)}
    >
      {page.pending ? 'Loading…' : children}
    </Button>
  );
}
export type ThreadProps<T> = {
  messages: readonly Message<T>[];
  audience?: 'staff' | 'participant';
  viewerId?: string;
  unreadId?: string;
  next?: PageAction;
  previousWindow?: PageAction;
  locale?: string;
  timeZone?: string;
  renderCustom?: (part: T, message: Message<T>) => ReactNode;
  renderAttachment?: (file: FileReference, message: Message<T>) => ReactNode;
  onChoice?: (message: Message<T>, choice: string) => void;
  onReply?: (message: Message<T>) => void;
  renderFooter?: (message: Message<T>) => ReactNode;
  trailing?: ReactNode;
};
function Reference({ parent }: { parent: Message<unknown> | undefined }) {
  const { scrollToMessage } = useMessageScroller();
  if (!parent) return <span className="text-xs">Original unavailable</span>;
  return (
    <button
      type="button"
      className="mb-1 block max-w-full truncate border-s-2 border-current ps-2 text-xs underline"
      onClick={() =>
        scrollToMessage(parent.id, { align: 'center', behavior: 'instant' })
      }
    >
      ↩ {parent.author.name} ·{' '}
      {parent.parts.find((p) => p.type === 'text')?.text ?? 'Attachment'}
    </button>
  );
}
function Latest({ ids }: { ids: string[] }) {
  const { end } = useMessageScrollerScrollable();
  const seen = useRef(ids.at(-1));
  const index = seen.current ? ids.lastIndexOf(seen.current) : -1;
  const count = end && index >= 0 ? ids.length - 1 - index : 0;
  useEffect(() => {
    if (!end) seen.current = ids.at(-1);
  }, [end, ids]);
  return (
    <>
      <span role="status" className="sr-only">
        {count > 0 ? count + ' new messages' : ''}
      </span>
      <MessageScrollerButton
        behavior="instant"
        size="sm"
        aria-label="Jump to latest"
      >
        <ArrowDown />
        {count || ''} Latest
      </MessageScrollerButton>
    </>
  );
}
export function ConversationThread<T = never>(p: ThreadProps<T>) {
  const items = mergeMessages([], p.messages).filter(
    (m) => m.visibility === 'shared' || p.audience === 'staff',
  );
  const map = new Map(items.map((m) => [m.id, m]));
  const zone = p.timeZone ?? 'UTC';
  const date = new Intl.DateTimeFormat(p.locale ?? 'en', {
    timeZone: zone,
    dateStyle: 'medium',
  });
  const time = new Intl.DateTimeFormat(p.locale ?? 'en', {
    timeZone: zone,
    timeStyle: 'short',
  });
  return (
    <MessageScrollerProvider
      defaultScrollPosition={p.next ? 'start' : 'end'}
      autoScroll={!p.next}
    >
      <MessageScroller>
        <MessageScrollerViewport aria-label="Messages" preserveScrollOnPrepend>
          <MessageScrollerContent
            role="group"
            aria-live="off"
            className="mx-auto w-full max-w-5xl gap-0 px-3 py-4 @lg/thread:px-6 @lg/thread:py-6"
          >
            {p.previousWindow && (
              <LoadPage page={p.previousWindow}>Load previous window</LoadPage>
            )}
            {!items.length && !p.trailing && (
              <p className="m-auto py-6 text-center text-muted-foreground">
                No messages yet
              </p>
            )}
            {items.map((m, i) => {
              const prev = items[i - 1],
                day = date.format(new Date(m.at)),
                first = !prev || date.format(new Date(prev.at)) !== day;
              const own = m.author.id === p.viewerId,
                note = m.visibility === 'staff',
                group = !first && p.unreadId !== m.id && groupable(prev, m);
              const stamp = (
                <time dateTime={m.at} title={m.at}>
                  {time.format(new Date(m.at))}
                </time>
              );
              const parent = m.replyTo ? map.get(m.replyTo) : undefined;
              const replyButton = p.onReply && (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="size-6 text-muted-foreground hover:text-foreground pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:focus-visible:opacity-100"
                  aria-label={'Reply to ' + m.author.name}
                  title={'Reply to ' + m.author.name}
                  onClick={() => p.onReply?.(m)}
                >
                  <Reply className="size-3.5" />
                </Button>
              );
              function bubbleStyle() {
                if (note) {
                  return '';
                }
                if (own) {
                  return 'rounded-2xl rounded-se-md bg-indigo-50! px-4 py-2.5 dark:bg-indigo-400/15!';
                }
                return 'rounded-2xl rounded-ss-md px-4 py-2.5';
              }
              function renderPart(part: Message<T>['parts'][number]) {
                if (part.type === 'text') {
                  return part.text;
                }
                if (part.type === 'attachment') {
                  return p.renderAttachment?.(part.file, m) ?? part.file.name;
                }
                if (part.type === 'custom') {
                  return p.renderCustom?.(part.value, m) ?? part.fallback;
                }
                if (part.type === 'choices') {
                  return (
                    <div className="flex flex-wrap gap-1">
                      {part.options.map((o) =>
                        p.onChoice ? (
                          <Button
                            key={o.id}
                            variant="outline"
                            onClick={() => p.onChoice?.(m, o.id)}
                          >
                            {o.label}
                          </Button>
                        ) : (
                          <span key={o.id}>{o.label}</span>
                        ),
                      )}
                    </div>
                  );
                }
                if (part.type === 'link' || part.type === 'article') {
                  return (
                    <a className="underline" href={safeLink(part.href)}>
                      {part.title}
                    </a>
                  );
                }
                return 'Content unavailable';
              }
              return (
                <MessageScrollerItem
                  key={m.id}
                  messageId={m.id}
                  className={group || first ? 'mt-1' : 'mt-5 sm:mt-6'}
                >
                  {first && (
                    <Marker variant="separator" className="mb-5 text-xs">
                      <MarkerContent>{day}</MarkerContent>
                    </Marker>
                  )}
                  {p.unreadId === m.id && (
                    <Marker
                      variant="separator"
                      className="mb-3 text-xs text-primary"
                    >
                      New messages
                    </Marker>
                  )}
                  <article aria-label={m.author.name + ' · ' + m.at}>
                    <MessageGroup>
                      <Row
                        align={own && !note ? 'end' : 'start'}
                        className={
                          note
                            ? 'mx-auto w-full gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5 @lg/thread:w-[90%] dark:border-amber-600/30 dark:bg-amber-500/10'
                            : 'gap-2.5'
                        }
                      >
                        {!group ? (
                          <MessageAvatar className="mt-0.5 self-start group-has-data-[slot=message-footer]/message:translate-y-0">
                            <AgentAvatar actor={m.author} />
                          </MessageAvatar>
                        ) : (
                          <span className="w-8 shrink-0" />
                        )}
                        <MessageContent className="gap-1">
                          {!group && (
                            <MessageHeader className="flex-wrap gap-x-2 px-0 font-normal text-foreground/70">
                              {own && !note && replyButton}
                              {own && m.author.label === 'You' ? (
                                <strong className="text-[13px] font-semibold text-foreground">
                                  You
                                </strong>
                              ) : (
                                <AgentIdentity actor={m.author} />
                              )}
                              {note ? (
                                <span className="inline-flex items-center gap-1 text-amber-900 dark:text-amber-200">
                                  <LockKeyhole size={12} />
                                  Internal note
                                </span>
                              ) : (
                                (first || m.channel !== prev?.channel) &&
                                m.channel && (
                                  <span className="text-muted-foreground">
                                    {m.channel}
                                  </span>
                                )
                              )}
                              {stamp}
                              {(!own || note) && replyButton}
                            </MessageHeader>
                          )}
                          <BubbleGroup>
                            <Bubble
                              variant={note ? 'ghost' : 'secondary'}
                              className={
                                note
                                  ? 'max-w-full'
                                  : 'max-w-[min(100%,36rem)] @lg/thread:max-w-[min(90%,34rem)]'
                              }
                            >
                              <BubbleContent
                                className={
                                  '[overflow-wrap:anywhere] ' + bubbleStyle()
                                }
                              >
                                {m.replyTo && (
                                  <Reference
                                    parent={
                                      parent &&
                                      (note || parent.visibility === 'shared')
                                        ? parent
                                        : undefined
                                    }
                                  />
                                )}
                                {m.parts.map((part, n) => (
                                  <div
                                    key={n}
                                    dir="auto"
                                    className="whitespace-pre-wrap"
                                  >
                                    {renderPart(part)}
                                  </div>
                                ))}
                              </BubbleContent>
                            </Bubble>
                          </BubbleGroup>
                          {(group || m.delivery || p.renderFooter) && (
                            <MessageFooter className="flex-wrap gap-2 px-0 text-muted-foreground empty:hidden">
                              {group && stamp}
                              {m.delivery && (
                                <DeliveryIndicator value={m.delivery} />
                              )}
                              {p.renderFooter?.(m)}
                              {group && replyButton}
                            </MessageFooter>
                          )}
                        </MessageContent>
                      </Row>
                    </MessageGroup>
                  </article>
                </MessageScrollerItem>
              );
            })}
            {p.trailing}
            {p.next && <LoadPage page={p.next}>Load next messages</LoadPage>}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <Latest ids={items.map((m) => m.id)} />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
export function TypingIndicator({
  name,
  expiresAt,
}: {
  name: string;
  expiresAt: number;
}) {
  const [expired, set] = useState(false);
  useEffect(() => {
    set(false);
    const timer = setTimeout(
      () => set(true),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [expiresAt]);
  return expired ? null : (
    <span role="status" className="text-xs text-muted-foreground">
      {name} is typing…
    </span>
  );
}
