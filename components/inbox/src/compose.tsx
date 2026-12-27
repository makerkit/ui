import { LockKeyhole, Smile, Zap, ArrowUp, LoaderCircle } from 'lucide-react';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

import {
  Composer,
  type ComposerProps,
  type EditorDocument,
  type FileDraft,
  type ComposerValue,
} from '@kit/editor';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import {
  canReply,
  draftKey,
  template,
  type Channel,
  type Mode,
  type Message,
  type Scope,
} from './model';

type Attempt = {
  id: string;
  signature: string;
  submitted?: EditorDocument;
  state: 'pending' | 'unknown' | 'failed';
};
type Draft = {
  document?: EditorDocument;
  files?: FileDraft[];
  attempt?: Attempt | undefined;
  reset?: number;
};
const empty: Draft = {};
export function createDrafts() {
  const cache = new Map<string, Draft>(),
    listeners = new Set<() => void>();
  function update(key: string, value: Draft) {
    cache.set(key, value);
    listeners.forEach((f) => f());
  }
  return {
    read: (key: string) => cache.get(key) ?? empty,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    update,
    clear: () => {
      cache.clear();
      listeners.forEach((f) => f());
    },
    reconcile(key: string, id: string, saved: boolean) {
      const entry = cache.get(key);
      if (entry?.attempt?.id !== id) return;
      // The editor can accept more text while preparing attachments. Only
      // clear the document that was actually sent, including after a lost receipt.
      const keep =
        entry.document &&
        entry.attempt.submitted &&
        JSON.stringify(entry.document) !==
          JSON.stringify(entry.attempt.submitted);
      update(
        key,
        saved
          ? {
              reset: (entry.reset ?? 0) + 1,
              ...(keep && entry.document && { document: entry.document }),
            }
          : {
              ...entry,
              reset: (entry.reset ?? 0) + 1,
              attempt: { ...entry.attempt, state: 'failed' },
            },
      );
    },
  };
}
export type Drafts = ReturnType<typeof createDrafts>;
export type Submission = {
  scope: Scope;
  channel: string;
  recipient: string;
  mode: Mode;
  value: ComposerValue;
  requestId: string;
  signal: AbortSignal;
  replyTo?: string;
};
export function stackBody(value: ComposerValue) {
  if (
    !value.text.trim() ||
    value.text.length > 32000 ||
    value.text.includes('\0') ||
    /[\uD800-\uDFFF]/u.test(value.text)
  )
    throw Error(
      'Supply a valid nonempty text body of at most 32,000 characters',
    );
  return value.text;
}
export type ComposerOptions = {
  scope: Scope;
  drafts: Drafts;
  mode: Mode;
  channel: Channel;
  recipient: string;
  parent?: Message<unknown> | undefined;
  removeParent?: () => void;
  onSubmit: (submission: Submission) => ReturnType<ComposerProps['onSubmit']>;
  onCheck?: (requestId: string, key: string) => void;
  controls?: ReactNode;
  recorder?: ReactNode;
  editor?: Pick<
    ComposerProps,
    | 'keyboard'
    | 'translate'
    | 'mentions'
    | 'attachments'
    | 'images'
    | 'actions'
    | 'disabled'
    | 'autoFocus'
    | 'placeholder'
    | 'onReady'
    | 'renderSubmit'
  >;
};
export function ConversationComposer(p: ComposerOptions) {
  const { mode, scope, channel, recipient, drafts, parent, editor } = p;
  const key = draftKey(scope, mode, channel.id, recipient);
  const get = () => drafts.read(key);
  const draft = useSyncExternalStore(drafts.subscribe, get, get);
  const patch = (value: Draft) => drafts.update(key, { ...get(), ...value });
  const note = mode === 'note',
    label = {
      note: 'Add internal note',
      propose: 'Submit for review',
      reply: 'Send reply',
    }[mode];
  const supports = (f: Channel['features'][number]) =>
    channel.features.includes(f);
  function blockedReason() {
    if (!supports('text') && !supports('rich')) {
      return 'Text replies unavailable';
    }
    if (parent && (!canReply(mode, parent) || !supports('references'))) {
      return 'Cannot quote this message';
    }
    return undefined;
  }
  const blocked = channel.unavailable || blockedReason();
  const { attachments, images, mentions, actions, ...rest } = editor ?? {};
  const attempt = draft.attempt;
  const recorder =
    supports('audio') &&
    !channel.unavailable &&
    !rest.disabled &&
    (!attempt || attempt.state === 'failed') &&
    !parent
      ? p.recorder
      : null;
  function submitIcon(pending: boolean) {
    if (pending) {
      return <LoaderCircle className="motion-safe:animate-spin" />;
    }
    if (note) {
      return <LockKeyhole />;
    }
    return <ArrowUp />;
  }
  return (
    <div
      className={
        '@container/composer rounded-2xl border p-1 shadow-sm transition-colors [&_[data-slot=input-group]]:border-0 [&_[data-slot=input-group]]:bg-transparent! [&_[data-slot=input-group]]:ring-0! ' +
        (note
          ? 'border-amber-400/60 bg-amber-50/70 focus-within:border-amber-500 dark:bg-amber-500/10'
          : 'border-input bg-background focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/10')
      }
    >
      {p.controls}
      <div key={key}>
        {note && (
          <p className="mx-3 flex items-center gap-1.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            <LockKeyhole size={13} />
            Only visible to staff
          </p>
        )}
        {parent && canReply(mode, parent) && (
          <div className="mx-2 flex items-center gap-2 rounded-lg bg-muted px-2 py-1 text-xs">
            <span className="truncate">
              Replying to {parent.author.name} ·{' '}
              {parent.parts.find((part) => part.type === 'text')?.text}
            </span>
            {p.removeParent && (
              <Button variant="ghost" size="sm" onClick={p.removeParent}>
                Remove quote
              </Button>
            )}
          </div>
        )}
        {blocked ? (
          <div className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
            {recorder}
            <p role="status">{blocked}</p>
          </div>
        ) : (
          <>
            <Composer
              key={draft.reset ?? 0}
              scopeKey={key}
              minHeight={supports('subject') ? 80 : 60}
              maxHeight={160}
              label={label}
              submitLabel={label}
              renderSubmit={({ disabled, pending, submit }) => (
                <Button
                  type="button"
                  aria-label={label}
                  title={
                    label +
                    (editor?.keyboard === 'message'
                      ? ' (Enter)'
                      : ' (Ctrl / ⌘ + Enter)')
                  }
                  size="sm"
                  disabled={disabled}
                  onClick={submit}
                  className={
                    'h-8 rounded-lg px-2! disabled:opacity-60 @sm/composer:px-3! ' +
                    (note
                      ? 'bg-amber-900 text-white hover:bg-amber-950'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700')
                  }
                >
                  {submitIcon(pending)}
                  <span className="hidden @sm/composer:inline">{label}</span>
                </Button>
              )}
              placeholder={
                note ? 'Leave a note for the team…' : 'Write a reply…'
              }
              {...rest}
              {...(draft.document && { defaultValue: draft.document })}
              {...(channel.maxLength !== undefined && {
                maxLength: channel.maxLength,
              })}
              {...(!supports('rich') && { toolbar: 'none' })}
              {...(supports('mentions') && mentions && { mentions })}
              {...(supports('attachments') &&
                supports('rich') &&
                images && { images })}
              {...(supports('attachments') &&
                attachments && {
                  attachments: {
                    ...attachments,
                    ...(channel.maxBytes !== undefined && {
                      maxBytes: Math.min(
                        channel.maxBytes,
                        attachments.maxBytes ?? Infinity,
                      ),
                    }),
                    ...(channel.accept && { accept: channel.accept }),
                    value: draft.files ?? [],
                    onChange: (files) => patch({ files }),
                  },
                })}
              actions={(a) => (
                <>
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Emoji"
                          title="Emoji"
                        />
                      }
                    >
                      <Smile />
                    </PopoverTrigger>
                    <PopoverContent className="flex w-fit flex-row">
                      {['👍', '👋', '🙂', '🙏', '🎉'].map((symbol) => (
                        <Button
                          variant="ghost"
                          key={symbol}
                          onClick={() => a.insertText(symbol)}
                        >
                          {symbol}
                        </Button>
                      ))}
                    </PopoverContent>
                  </Popover>
                  {recorder}
                  {actions?.(a)}
                </>
              )}
              onChange={(document) => patch({ document })}
              disabled={
                rest.disabled ||
                attempt?.state === 'unknown' ||
                attempt?.state === 'pending'
              }
              onSubmit={async (value, { requestId, signal }) => {
                const last = get().attempt;
                if (last && last.state !== 'failed') return 'unknown';
                const signature = JSON.stringify([value, parent?.id]);
                let id = requestId;
                if (last?.signature === signature) id = last.id;
                else if (last?.id === requestId) id = crypto.randomUUID();
                const write = (state: Attempt['state']) =>
                  patch({
                    attempt: {
                      id,
                      signature,
                      state,
                      submitted: value.document,
                    },
                  });
                write('pending');
                try {
                  const result = await p.onSubmit({
                    scope,
                    mode,
                    channel: channel.id,
                    recipient,
                    value,
                    requestId: id,
                    signal,
                    ...(parent && { replyTo: parent.id }),
                  });
                  if (get().attempt?.id === id) {
                    if (result === 'unknown') write('unknown');
                    else {
                      drafts.reconcile(key, id, true);
                      if (!signal.aborted) p.removeParent?.();
                    }
                  }
                  return result;
                } catch (error) {
                  if (get().attempt?.id === id)
                    write(signal.aborted ? 'unknown' : 'failed');
                  throw error;
                }
              }}
            />
            {attempt && attempt.state !== 'failed' && (
              <div role="status" className="text-xs">
                {attempt.state === 'pending'
                  ? 'Saving…'
                  : 'Confirmation missing. Check before sending again.'}
                {p.onCheck && attempt.state === 'unknown' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => p.onCheck?.(attempt.id, key)}
                  >
                    Check status
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export type SavedReply = {
  id: string;
  title: string;
  body: string;
  category: string;
  owner: 'personal' | 'team';
  favorite?: boolean;
  recent?: boolean;
};
export function SavedReplies({
  items,
  fields,
  onInsert,
  onReplace,
  onEdit,
}: {
  items: readonly SavedReply[];
  fields: Record<string, string>;
  onInsert: (text: string) => void;
  onReplace?: (text: string) => void;
  onEdit?: (item: SavedReply) => void;
}) {
  const [query, search] = useState(''),
    [open, show] = useState(false);
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger
        render={
          <Button
            size="icon-sm"
            aria-label="Saved replies"
            title="Saved replies"
            variant="ghost"
          />
        }
      >
        <Zap />
      </PopoverTrigger>
      <PopoverContent className="max-h-80 overflow-auto">
        <Input
          placeholder="Search replies"
          aria-label="Search replies"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {items
          .filter((r) =>
            [
              r.title,
              r.body,
              r.category,
              r.owner,
              r.favorite ? 'favorite' : '',
              r.recent ? 'recent' : '',
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((item) => {
            const { body, missing } = template(item.body, fields);
            return (
              <section
                key={item.id}
                className="space-y-1 border-t pt-2 text-xs"
              >
                <strong>
                  {item.favorite && '★ '}
                  {item.title}
                </strong>{' '}
                · {item.category} · {item.owner}
                {item.recent && ' · Recent'}
                <p>{body}</p>
                {missing.length ? (
                  <p role="alert">Missing {missing.join(', ')}</p>
                ) : (
                  <>
                    <Button
                      size="sm"
                      onClick={() => {
                        onInsert(body);
                        show(false);
                      }}
                    >
                      Insert
                    </Button>
                    {onReplace && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (window.confirm('Replace this draft?')) {
                            onReplace(body);
                            show(false);
                          }
                        }}
                      >
                        Replace
                      </Button>
                    )}
                  </>
                )}
                {onEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(item)}
                  >
                    Edit
                  </Button>
                )}
              </section>
            );
          })}
      </PopoverContent>
    </Popover>
  );
}
