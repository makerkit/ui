import {
  MessageCircle,
  ArrowLeft,
  X,
  ArrowRight,
  ChevronRight,
  MessagesSquare,
} from 'lucide-react';
import { useState, type ReactNode, type ComponentProps } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Textarea } from '@kit/ui/textarea';

import { InboxLabels, useLabels } from './labels';
import { safeLink, type InboxTranslate } from './model';
import { Conversation, ConversationThread, type ThreadProps } from './thread';

function launcher(t: InboxTranslate, unread: number) {
  return (
    <>
      <MessageCircle />
      {t('Chat with us')}
      {unread > 0 && ' · ' + t('{count} unread', unread)}
    </>
  );
}
export function ChatLauncher({
  unread = 0,
  onClick,
  translate,
  lang,
}: {
  unread?: number;
  onClick?: () => void;
  translate?: InboxTranslate;
  lang?: string | undefined;
}) {
  const t = useLabels(translate);

  return (
    <Button
      type="button"
      data-slot="chat-launcher"
      lang={lang}
      onClick={onClick}
      className="h-auto min-h-12 max-w-full rounded-full px-5 whitespace-normal shadow-md"
    >
      {launcher(t, unread)}
    </Button>
  );
}
export function ChatWidget({
  open,
  onOpenChange,
  title,
  children,
  mode = 'floating',
  unread = 0,
  onBack,
  className = '',
  trigger,
  translate,
  lang,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  mode?: 'floating' | 'embedded' | 'page';
  unread?: number;
  onBack?: () => void;
  className?: string;
  /** The floating dialog's host render prop. Null hides the launcher. */
  trigger?: ComponentProps<typeof DialogTrigger>['render'] | null;
  translate?: InboxTranslate;
  /** Language of both the launcher and the portaled dialog. */
  lang?: string;
}) {
  const t = useLabels(translate);

  const content = (
    <InboxLabels.Provider value={t}>
      <div
        data-slot="chat-header"
        className="bg-background text-foreground flex min-h-16 shrink-0 items-center gap-3 border-b px-4"
      >
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Chat home')}
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
        )}
        {!onBack && (
          <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-[10px]">
            <MessagesSquare size={18} />
          </span>
        )}
        <strong className="flex-1 truncate text-[15px] font-semibold tracking-tight">
          {title}
        </strong>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('Close chat')}
          onClick={() => onOpenChange(false)}
        >
          <X />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </InboxLabels.Provider>
  );

  if (mode === 'floating') {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {trigger !== null && (
          <DialogTrigger
            data-slot="chat-launcher"
            lang={lang}
            render={
              trigger ?? (
                <Button className="fixed end-5 bottom-5 z-30 h-auto min-h-12 max-w-[calc(100vw-2.5rem)] rounded-full px-5 whitespace-normal shadow-md" />
              )
            }
          >
            {launcher(t, unread)}
          </DialogTrigger>
        )}
        <DialogContent
          data-slot="chat-widget"
          lang={lang}
          showCloseButton={false}
          className={
            'inset-0 top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:inset-auto sm:end-5 sm:bottom-5 sm:h-[min(42rem,90dvh)] sm:max-w-sm sm:rounded-3xl ' +
            className
          }
        >
          <DialogTitle className="sr-only">{t('Customer support')}</DialogTitle>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return open ? (
    <section
      data-slot="chat-widget"
      lang={lang}
      aria-label={t('Support')}
      className={
        'bg-background text-foreground flex flex-col overflow-hidden text-sm ' +
        (mode === 'page'
          ? 'size-full'
          : 'mx-auto h-[min(42rem,90dvh)] w-full max-w-sm rounded-3xl border shadow-sm') +
        ' ' +
        className
      }
    >
      {content}
    </section>
  ) : (
    <ChatLauncher
      translate={t}
      lang={lang}
      unread={unread}
      onClick={() => onOpenChange(true)}
    />
  );
}
export function SupportAvailability({ children }: { children: ReactNode }) {
  return <p className="text-foreground/75 text-sm">{children}</p>;
}
export function ChatHome({
  greeting,
  availability,
  children,
  onNew,
}: {
  greeting: ReactNode;
  availability?: ReactNode;
  children?: ReactNode;
  onNew: () => void;
}) {
  const t = useLabels();

  return (
    <div className="flex min-h-full flex-col gap-7 p-5">
      <div className="space-y-3 pt-4">
        <h2 className="max-w-72 text-3xl leading-tight font-semibold tracking-tight text-balance">
          {greeting}
        </h2>
        {availability}
      </div>
      <Button
        className="h-auto min-h-12 w-full justify-between rounded-xl px-4 text-sm whitespace-normal"
        onClick={onNew}
      >
        {t('Start a conversation')} <ArrowRight />
      </Button>
      {children}
    </div>
  );
}
export function ChatConversationList({
  items,
  onSelect,
}: {
  items: ReadonlyArray<{ id: string; label: string }>;
  onSelect: (id: string) => void;
}) {
  const t = useLabels();

  return (
    <nav aria-label={t('Previous conversations')} className="space-y-1">
      <h3 className="text-muted-foreground mb-2 text-xs font-medium">
        {t('Recent conversations')}
      </h3>
      {items.map((i) => (
        <Button
          variant="ghost"
          className="bg-muted/60 h-12 w-full justify-start gap-3 rounded-xl px-3 text-sm"
          key={i.id}
          onClick={() => onSelect(i.id)}
        >
          <MessageCircle />
          <span className="truncate">{i.label}</span>
          <ChevronRight className="text-muted-foreground ms-auto" />
        </Button>
      ))}
    </nav>
  );
}
export function ChatConversation<T = never>({
  composer,
  ...p
}: Omit<ThreadProps<T>, 'audience'> & { composer?: ReactNode }) {
  const t = useLabels(p.translate);

  return (
    <InboxLabels.Provider value={t}>
      <Conversation composer={composer}>
        <ConversationThread {...p} audience="participant" />
      </Conversation>
    </InboxLabels.Provider>
  );
}
export function QuickReplies({
  items,
  onSelect,
}: {
  items: ReadonlyArray<string>;
  onSelect: (item: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button
          key={item}
          className="border-primary/30 text-primary h-auto min-h-9 max-w-full rounded-full whitespace-normal"
          variant="outline"
          onClick={() => onSelect(item)}
        >
          {item}
        </Button>
      ))}
    </div>
  );
}
export function ArticleSuggestions({
  items,
}: {
  items: ReadonlyArray<{ title: string; href: string }>;
}) {
  return (
    <ul>
      {items.map((i) => (
        <li key={i.href}>
          <a className="underline" href={safeLink(i.href)}>
            {i.title}
          </a>
        </li>
      ))}
    </ul>
  );
}
export function PreChatForm({
  children,
  onSubmit,
  disabled = false,
  submitLabel,
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => Promise<void>;
  disabled?: boolean;
  submitLabel?: string;
}) {
  const [status, set] = useState('');
  const t = useLabels();

  function buttonLabel() {
    if (status === 'pending') {
      return t('Sending…');
    }

    if (status === 'failed') {
      return t('Retry');
    }

    return submitLabel ?? t('Continue');
  }

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();

        if (disabled || status === 'pending') {
          return;
        }

        const data = new FormData(e.currentTarget);
        set('pending');

        try {
          await onSubmit(data);
          set('saved');
        } catch {
          set('failed');
        }
      }}
    >
      <fieldset
        disabled={status === 'pending'}
        className="min-w-0 space-y-4 [&_input]:h-10 [&>label]:grid [&>label]:gap-2 [&>label]:font-medium"
      >
        {children}
        <Button
          type="submit"
          className="h-auto min-h-10 w-full rounded-lg whitespace-normal"
          disabled={disabled}
        >
          {buttonLabel()}
        </Button>
      </fieldset>
      {status === 'failed' && (
        <p role="alert">{t('Could not confirm your request. Try again.')}</p>
      )}
    </form>
  );
}
export function FeedbackRequest({
  scale = 'stars',
  sent,
  onSubmit,
}: {
  scale?: 'stars' | 'emoji' | 'thumbs' | 'csat';
  sent?: boolean;
  onSubmit: (rating: number, text: string) => Promise<void>;
}) {
  const [done, set] = useState(false),
    [rating, rate] = useState(0);

  const t = useLabels();

  if (done || sent) {
    return (
      <p role="status" className="p-3">
        {t('Thank you for your feedback.')}
      </p>
    );
  }

  const options = {
    stars: ['★', '★★', '★★★', '★★★★', '★★★★★'],
    emoji: ['😞', '😐', '🙂'],
    thumbs: ['👎', '👍'],
    csat: ['1', '2', '3', '4', '5'],
  }[scale];

  return (
    <PreChatForm
      disabled={!rating}
      submitLabel={t('Send feedback')}
      onSubmit={async (data) => {
        if (!rating) {
          throw Error();
        }

        await onSubmit(rating, data.get('comment') as string);
        set(true);
      }}
    >
      <p>{t('How was your experience?')}</p>
      <div className="flex flex-wrap gap-1">
        {options.map((text, i) => (
          <Button
            type="button"
            key={text}
            aria-pressed={rating === i + 1}
            aria-label={t('Rate {count} of {total}', i + 1).replace(
              '{total}',
              String(options.length),
            )}
            variant={rating === i + 1 ? 'default' : 'outline'}
            onClick={() => rate(i + 1)}
          >
            {text}
          </Button>
        ))}
      </div>

      <Textarea
        aria-label={t('Feedback')}
        name="comment"
        placeholder={t('Optional feedback')}
      />
    </PreChatForm>
  );
}
