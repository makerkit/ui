import { LockKeyhole, Reply, Sparkles, Bot, CheckCheck } from 'lucide-react';
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from 'react';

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
} from '@kit/ui/message-scroller';

import { InboxLabels, useLabels } from './labels';
import {
  type InboxTranslate,
  groupable,
  recovery,
  safeLink,
  mergeMessages,
  type Actor,
  type Message,
  type Part,
  type PageAction,
  type FileReference,
  type Delivery,
} from './model';
import { Reference, Latest } from './thread-navigation';

export function AgentPresence({
  status,
}: {
  status: NonNullable<Actor['presence']>;
}) {
  const t = useLabels();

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
      {t(status)}
    </span>
  );
}

export function AgentAvatar({ actor }: { actor: Actor }) {
  const colors = [
    'bg-teal-100 text-teal-900',
    'bg-orange-100 text-orange-950',
    'bg-primary text-primary-foreground',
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
  const t = useLabels();

  const role = {
    assistant: 'AI assistant',
    autonomous: 'AI agent',
    bot: 'Bot',
    agent: 'Agent',
    customer: '',
    system: 'System',
    custom: '',
  }[actor.role];

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <strong className="text-foreground truncate text-[13px] font-semibold">
        {actor.name}
      </strong>
      {actor.label ?? (role && t(role))}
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
    <section className="bg-background text-foreground @container/thread flex size-full min-h-0 min-w-0 flex-col overflow-hidden text-sm">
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
    <header className="border-border/70 flex min-h-[4.5rem] flex-wrap items-center gap-2.5 border-b px-4 py-3 @lg/thread:px-6">
      {avatar}
      <div className="min-w-28 flex-1">
        <h2 className="truncate text-base font-semibold tracking-tight">
          {title}
        </h2>
        <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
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
  const t = useLabels();

  return (
    <span className="inline-flex items-center gap-1">
      {['delivered', 'read'].includes(value.status) && <CheckCheck size={14} />}
      <span className="capitalize">{t(value.status)}</span>
      {value.attempt != null && ' · ' + t('Attempt {count}', value.attempt)}
      {action && onRecover && (
        <Button
          size="xs"
          variant="outline"
          onClick={() => onRecover(action, value.revision)}
        >
          {t(action === 'retry' ? 'Retry delivery' : 'Check receipt')}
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
  const t = useLabels();

  return (
    <Button
      variant="outline"
      disabled={page.pending}
      onClick={() => page.load(page.cursor)}
    >
      {page.pending ? t('Loading…') : children}
    </Button>
  );
}

export type MessagePartContext<T = never> = {
  message: Message<T>;
  index: number;
  /** Safe destination for an article or link. Omitted for rejected URLs. */
  href?: string;
  /** Only offered on actionable choices. Use a listed option ID. */
  choose?: (id: string) => void;
};

export type ThreadProps<T> = {
  messages: ReadonlyArray<Message<T>>;
  audience?: 'staff' | 'participant';
  viewerId?: string;
  unreadId?: string;
  next?: PageAction;
  previousWindow?: PageAction;
  locale?: string;
  timeZone?: string;
  translate?: InboxTranslate;
  renderCustom?: (part: T, message: Message<T>) => ReactNode;
  renderAttachment?: (file: FileReference, message: Message<T>) => ReactNode;
  /** Return undefined for the default part or null to omit it. */
  renderPart?: (
    part: Part<T>,
    content: ReactNode,
    context: MessagePartContext<T>,
  ) => ReactNode;
  onChoice?: (message: Message<T>, choice: string) => void;
  onReply?: (message: Message<T>) => void;
  renderFooter?: (message: Message<T>) => ReactNode;
  trailing?: ReactNode;
};

export function ConversationThread<T = never>(p: ThreadProps<T>) {
  const t = useLabels(p.translate);
  const isCurrent = useCurrentView({});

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

  const content = (
    <MessageScrollerProvider
      defaultScrollPosition={p.next ? 'start' : 'end'}
      autoScroll={!p.next}
    >
      <MessageScroller>
        <MessageScrollerViewport
          aria-label={t('Messages')}
          preserveScrollOnPrepend
        >
          <MessageScrollerContent
            role="group"
            aria-live="off"
            className="mx-auto w-full max-w-5xl gap-0 px-3 py-4 @lg/thread:px-6 @lg/thread:py-6"
          >
            {p.previousWindow && (
              <LoadPage page={p.previousWindow}>
                {t('Load previous window')}
              </LoadPage>
            )}
            {!items.length && !p.trailing && (
              <p className="text-muted-foreground m-auto py-6 text-center">
                {t('No messages yet')}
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

              const replyLabel = t('Reply to {name}').replace(
                '{name}',
                () => m.author.name,
              );

              const replyButton = p.onReply && (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground size-6 pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:focus-visible:opacity-100"
                  aria-label={replyLabel}
                  title={replyLabel}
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
                  return 'rounded-2xl rounded-se-md bg-primary/10! px-4 py-2.5';
                }

                return 'rounded-2xl rounded-ss-md px-4 py-2.5';
              }

              function defaultPart(part: Part<T>) {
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

                return t('Content unavailable');
              }

              function renderPart(part: Part<T>, index: number) {
                const content = defaultPart(part);

                if (!p.renderPart) {
                  return content;
                }

                const href =
                  part.type === 'link' || part.type === 'article'
                    ? safeLink(part.href)
                    : undefined;

                const replacement = p.renderPart(part, content, {
                  message: m,
                  index,
                  ...(href && { href }),
                  ...(part.type === 'choices' &&
                    p.onChoice && {
                      choose: (id: string) => {
                        if (
                          isCurrent() &&
                          part.options.some((option) => option.id === id)
                        ) {
                          p.onChoice?.(m, id);
                        }
                      },
                    }),
                });

                return replacement === undefined ? content : replacement;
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
                      className="text-primary mb-3 text-xs"
                    >
                      {t('New messages')}
                    </Marker>
                  )}
                  <article
                    data-slot="conversation-message"
                    aria-label={m.author.name + ' · ' + m.at}
                  >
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
                            <MessageHeader className="text-foreground/70 flex-wrap gap-x-2 px-0 font-normal">
                              {own && !note && replyButton}
                              {own && m.author.label === 'You' ? (
                                <strong className="text-foreground text-[13px] font-semibold">
                                  {t('You')}
                                </strong>
                              ) : (
                                <AgentIdentity actor={m.author} />
                              )}
                              {note ? (
                                <span className="inline-flex items-center gap-1 text-amber-900 dark:text-amber-200">
                                  <LockKeyhole size={12} />
                                  {t('Internal note')}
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
                                    {renderPart(part, n)}
                                  </div>
                                ))}
                              </BubbleContent>
                            </Bubble>
                          </BubbleGroup>
                          {(group || m.delivery || p.renderFooter) && (
                            <MessageFooter className="text-muted-foreground flex-wrap gap-2 px-0 empty:hidden">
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
            {p.next && (
              <LoadPage page={p.next}>{t('Load next messages')}</LoadPage>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <Latest ids={items.map((m) => m.id)} />
      </MessageScroller>
    </MessageScrollerProvider>
  );

  return <InboxLabels.Provider value={t}>{content}</InboxLabels.Provider>;
}

export function TypingIndicator({
  name,
  expiresAt,
}: {
  name: string;
  expiresAt: number;
}) {
  const [expiredAt, set] = useState<number>();
  const expired = expiredAt === expiresAt;
  const t = useLabels();

  useEffect(() => {
    const timer = setTimeout(
      () => set(expiresAt),
      Math.max(0, expiresAt - Date.now()),
    );

    return () => clearTimeout(timer);
  }, [expiresAt]);

  return expired ? null : (
    <span role="status" className="text-muted-foreground text-xs">
      {t('{name} is typing…').replace('{name}', () => name)}
    </span>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
