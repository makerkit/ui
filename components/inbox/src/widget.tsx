import {
  MessageCircle,
  ArrowLeft,
  X,
  ArrowRight,
  ChevronRight,
  MessagesSquare,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Textarea } from '@kit/ui/textarea';

import { safeLink } from './model';
import { Conversation, ConversationThread, type ThreadProps } from './thread';

export function ChatLauncher({
  unread = 0,
  onClick,
}: {
  unread?: number;
  onClick?: () => void;
}) {
  return (
    <Button
      onClick={onClick}
      className="h-12 rounded-full bg-indigo-600 px-5 text-white shadow-md hover:bg-indigo-700"
    >
      <MessageCircle />
      Chat with us {unread > 0 && ' · ' + unread + ' unread'}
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
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  mode?: 'floating' | 'embedded' | 'page';
  unread?: number;
  onBack?: () => void;
}) {
  const content = (
    <>
      <div className="flex min-h-16 shrink-0 items-center gap-3 border-b bg-background px-4 text-foreground">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Chat home"
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
        )}
        {!onBack && (
          <span className="grid size-8 place-items-center rounded-[10px] bg-indigo-600 text-white">
            <MessagesSquare size={18} />
          </span>
        )}
        <strong className="flex-1 truncate text-[15px] font-semibold tracking-tight">
          {title}
        </strong>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close chat"
          onClick={() => onOpenChange(false)}
        >
          <X />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </>
  );
  if (mode === 'floating')
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger
          render={
            <Button className="fixed bottom-5 end-5 z-30 h-12 rounded-full bg-indigo-600 px-5 text-white shadow-md hover:bg-indigo-700" />
          }
        >
          <MessageCircle />
          Chat with us {unread > 0 && ' · ' + unread + ' unread'}
        </DialogTrigger>
        <DialogContent
          showCloseButton={false}
          className="inset-0 top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:inset-auto sm:bottom-5 sm:end-5 sm:h-[min(42rem,90dvh)] sm:max-w-sm sm:rounded-3xl"
        >
          <DialogTitle className="sr-only">Customer support</DialogTitle>
          {content}
        </DialogContent>
      </Dialog>
    );
  return open ? (
    <section
      aria-label="Support"
      className={
        'flex flex-col overflow-hidden bg-background text-sm text-foreground ' +
        (mode === 'page'
          ? 'size-full'
          : 'mx-auto h-[min(42rem,90dvh)] w-full max-w-sm rounded-3xl border shadow-sm')
      }
    >
      {content}
    </section>
  ) : (
    <ChatLauncher unread={unread} onClick={() => onOpenChange(true)} />
  );
}
export function SupportAvailability({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground/75">{children}</p>;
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
  return (
    <div className="flex min-h-full flex-col gap-7 p-5">
      <div className="space-y-3 pt-4">
        <h2 className="max-w-72 text-3xl leading-tight font-semibold tracking-tight text-balance">
          {greeting}
        </h2>
        {availability}
      </div>
      <Button
        className="h-12 w-full justify-between rounded-xl bg-indigo-600 px-4 text-sm text-white hover:bg-indigo-700"
        onClick={onNew}
      >
        Start a conversation <ArrowRight />
      </Button>
      {children}
    </div>
  );
}
export function ChatConversationList({
  items,
  onSelect,
}: {
  items: readonly { id: string; label: string }[];
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label="Previous conversations" className="space-y-1">
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">
        Recent conversations
      </h3>
      {items.map((i) => (
        <Button
          variant="ghost"
          className="h-12 w-full justify-start gap-3 rounded-xl bg-muted/60 px-3 text-sm"
          key={i.id}
          onClick={() => onSelect(i.id)}
        >
          <MessageCircle />
          <span className="truncate">{i.label}</span>
          <ChevronRight className="ms-auto text-muted-foreground" />
        </Button>
      ))}
    </nav>
  );
}
export function ChatConversation<T = never>({
  composer,
  ...p
}: Omit<ThreadProps<T>, 'audience'> & { composer?: ReactNode }) {
  return (
    <Conversation composer={composer}>
      <ConversationThread {...p} audience="participant" />
    </Conversation>
  );
}
export function QuickReplies({
  items,
  onSelect,
}: {
  items: readonly string[];
  onSelect: (item: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button
          key={item}
          className="h-9 rounded-full border-indigo-200 text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800 dark:border-indigo-400/40 dark:text-indigo-200 dark:hover:bg-indigo-400/15"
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
  items: readonly { title: string; href: string }[];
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
  submitLabel = 'Continue',
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => Promise<void>;
  disabled?: boolean;
  submitLabel?: string;
}) {
  const [status, set] = useState('');
  function buttonLabel() {
    if (status === 'pending') {
      return 'Sending…';
    }
    if (status === 'failed') {
      return 'Retry';
    }
    return submitLabel;
  }
  return (
    <form
      className="space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (disabled || status === 'pending') return;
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
        className="min-w-0 space-y-4 [&>label]:grid [&>label]:gap-2 [&>label]:font-medium [&_input]:h-10"
      >
        {children}
        <Button
          type="submit"
          className="h-10 w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
          disabled={disabled}
        >
          {buttonLabel()}
        </Button>
      </fieldset>
      {status === 'failed' && (
        <p role="alert">Could not confirm your request. Try again.</p>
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
  if (done || sent)
    return (
      <p role="status" className="p-3">
        Thank you for your feedback.
      </p>
    );
  const options = {
    stars: ['★', '★★', '★★★', '★★★★', '★★★★★'],
    emoji: ['😞', '😐', '🙂'],
    thumbs: ['👎', '👍'],
    csat: ['1', '2', '3', '4', '5'],
  }[scale];
  return (
    <PreChatForm
      disabled={!rating}
      submitLabel="Send feedback"
      onSubmit={async (data) => {
        if (!rating) throw Error();
        await onSubmit(rating, data.get('comment') as string);
        set(true);
      }}
    >
      <p>How was your experience?</p>
      <div className="flex flex-wrap gap-1">
        {options.map((text, i) => (
          <Button
            type="button"
            key={text}
            aria-pressed={rating === i + 1}
            aria-label={'Rate ' + (i + 1) + ' of ' + options.length}
            variant={rating === i + 1 ? 'default' : 'outline'}
            onClick={() => rate(i + 1)}
          >
            {text}
          </Button>
        ))}
      </div>

      <Textarea
        aria-label="Feedback"
        name="comment"
        placeholder="Optional feedback"
      />
    </PreChatForm>
  );
}
