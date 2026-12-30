import {
  Check,
  ChevronDown,
  Sparkles,
  BookOpenCheck,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import { safeLink, type Review } from './model';

export type Source = {
  id: string;
  title: string;
  href?: string;
  verified: boolean;
};
export function KnowledgeSources({ items }: { items: ReadonlyArray<Source> }) {
  return (
    <ul className="space-y-1 text-xs">
      {items.map((s) => (
        <li key={s.id}>
          {s.verified && (
            <BookOpenCheck aria-hidden className="me-1.5 inline size-3.5" />
          )}
          {s.verified ? 'Verified source' : 'Unverified'} ·{' '}
          {s.verified && s.href && safeLink(s.href) ? (
            <a href={safeLink(s.href)} rel="noreferrer" className="underline">
              {s.title}
            </a>
          ) : (
            s.title
          )}
        </li>
      ))}
    </ul>
  );
}
export function ConversationSummary({
  revision,
  current,
  generatedAt,
  children,
}: {
  revision: number;
  current: number;
  generatedAt: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2 text-sm">
      <strong>Conversation summary</strong>
      <p className="text-muted-foreground text-xs">
        {revision !== current && 'Outdated · '}Revision {revision} ·{' '}
        {generatedAt}
      </p>
      {children}
    </section>
  );
}
export function ToolActivity({
  name,
  state,
  children,
}: {
  name: string;
  state:
    | 'proposed'
    | 'awaiting approval'
    | 'running'
    | 'completed'
    | 'failed'
    | 'rejected'
    | 'cancelled';
  children?: ReactNode;
}) {
  return (
    <div className="border-s-2 ps-2 text-sm">
      <p role="status">
        {name} · {state}
      </p>
      {children}
    </div>
  );
}
export function StreamingText({
  text,
  status,
  children,
}: {
  text: string;
  status: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <p role="status" className="text-muted-foreground text-xs">
        {status}
      </p>
      <p
        dir="auto"
        aria-live="off"
        className="[overflow-wrap:anywhere] whitespace-pre-wrap"
      >
        {text}
      </p>
      {children}
    </div>
  );
}
export type AssistantOptions = {
  scope: string;
  revision: number;
  operations: ReadonlyArray<{
    id: string;
    label: string;
    unavailable?: string;
  }>;
  generate: (
    operation: string,
    signal: AbortSignal,
    revision: number,
  ) => AsyncIterable<string>;
  onInsert?: (text: string) => void;
  onReplace?: (text: string) => void;
  sources?: ReadonlyArray<Source>;
};
export function AIAssistantPanel(p: AssistantOptions) {
  return <Session key={p.scope} {...p} />;
}
function Session(p: AssistantOptions) {
  const job = useRef<AbortController | null>(null);
  const [copyStatus, copied] = useState('');

  const [text, set] = useState(''),
    [status, report] = useState(''),
    [revision, capture] = useState(p.revision);

  useEffect(() => () => job.current?.abort(), [p.revision]);

  async function run(id: string) {
    job.current?.abort();
    const controller = new AbortController();
    job.current = controller;
    capture(p.revision);
    copied('');
    set('');
    report('Generating');

    try {
      for await (const delta of p.generate(id, controller.signal, p.revision)) {
        if (controller.signal.aborted) {
          return;
        }

        set((t) => t + delta);
      }

      if (!controller.signal.aborted) {
        report('Ready');
      }
    } catch {
      if (!controller.signal.aborted) {
        report('Generation failed. Select an action to retry.');
      }
    }
  }

  const stale = revision !== p.revision;

  return (
    <section className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-1">
        {p.operations.map((op) => (
          <Button
            key={op.id}
            variant="outline"
            size="sm"
            disabled={!!op.unavailable}
            title={op.unavailable}
            onClick={() => void run(op.id)}
          >
            <Sparkles />
            {op.label}
          </Button>
        ))}
      </div>
      <StreamingText
        status={stale ? 'Conversation changed. Generate again.' : status}
        text={text}
      />
      {p.sources && <KnowledgeSources items={p.sources} />}
      {!stale && status === 'Generating' && (
        <Button
          size="sm"
          onClick={() => {
            job.current?.abort();
            report('Cancelled');
          }}
        >
          Cancel
        </Button>
      )}
      {!stale && status === 'Ready' && (
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                copied('Copied');
              } catch {
                copied('Copy failed. Select the text to copy it manually.');
              }
            }}
          >
            Copy
          </Button>
          <span role="status" className="text-xs empty:hidden">
            {copyStatus}
          </span>
          {p.onInsert && (
            <Button size="sm" onClick={() => p.onInsert?.(text)}>
              Insert
            </Button>
          )}
          {p.onReplace && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (window.confirm('Replace current draft?')) {
                  p.onReplace?.(text);
                }
              }}
            >
              Replace draft
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
export function SuggestedReply({
  body,
  children,
}: {
  body: string;
  children?: ReactNode;
}) {
  return (
    <section className="@container/review grid gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3 text-sm @md/thread:gap-4 @md/thread:p-5 dark:border-indigo-400/25 dark:bg-indigo-400/5">
      <h3 className="flex items-center gap-2 font-semibold">
        <Sparkles
          aria-hidden
          className="size-4 text-indigo-600 dark:text-indigo-300"
        />
        Suggested reply
        <span className="ms-auto rounded-full bg-indigo-100/80 px-2.5 py-1 text-xs font-medium text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200">
          Unsent
        </span>
      </h3>
      {body && (
        <p
          dir="auto"
          className="leading-relaxed wrap-anywhere whitespace-pre-wrap"
        >
          {body}
        </p>
      )}
      {children}
    </section>
  );
}
export type ReviewOptions = {
  scope: string;
  draft: Review;
  revision: number;
  reviewer: string;
  ticketRevision: number;
  children?: ReactNode;
  regenerate?: () => void;
  onRefresh?: () => Promise<void>;
  onDecision: (input: {
    action: 'approve' | 'reject' | 'repropose';
    body: string;
    draftId: string;
    expectedRevision: number;
    conversationRevision: number;
  }) => Promise<'stale' | 'applied' | 'unavailable'>;
};
export function ReplyReview(p: ReviewOptions) {
  return (
    <Decision key={JSON.stringify([p.scope, p.reviewer, p.draft.id])} {...p} />
  );
}
function Decision(p: ReviewOptions) {
  const [body, set] = useState(p.draft.body),
    [status, report] = useState(''),
    [reviewed, confirm] = useState<number>();

  const stale =
    p.revision !== p.draft.conversationRevision || status === 'stale';

  const disabled =
    status === 'pending' ||
    status === 'applied' ||
    status === 'unavailable' ||
    status === 'checking';

  async function check() {
    if (!p.onRefresh) {
      return;
    }

    report('checking');

    try {
      await p.onRefresh();
      confirm(undefined);
      report('');
    } catch {
      report('unavailable');
    }
  }

  async function decide(action: 'approve' | 'reject' | 'repropose') {
    report('pending');

    try {
      report(
        await p.onDecision({
          action,
          body,
          draftId: p.draft.id,
          expectedRevision: p.ticketRevision,
          conversationRevision: p.revision,
        }),
      );
    } catch {
      report('unavailable');
    }
  }

  function decisionStatus() {
    if (status === 'unavailable') {
      return 'Refresh to verify the decision';
    }

    if (status === 'checking') {
      return 'Checking decision…';
    }

    if (status === 'pending') {
      return 'Saving decision…';
    }

    if (status === 'applied') {
      return 'Decision saved';
    }

    return 'Reviewing as ' + p.reviewer;
  }

  return (
    <SuggestedReply body="">
      <Textarea
        className="bg-background dark:bg-background/70 max-h-48 min-h-18 resize-none rounded-xl border-indigo-200/60 px-3.5 py-3 leading-relaxed shadow-none focus-visible:border-indigo-400 focus-visible:ring-indigo-500/10 dark:border-indigo-400/20"
        dir="auto"
        aria-label="Edit suggestion"
        value={body}
        disabled={disabled || p.reviewer === p.draft.authorId}
        onChange={(e) => set(e.target.value)}
      />
      {body !== p.draft.body && (
        <details className="group text-muted-foreground text-xs">
          <summary className="flex w-fit cursor-pointer items-center gap-1 font-medium">
            <ChevronDown
              aria-hidden
              className="size-3.5 -rotate-90 group-open:rotate-0"
            />
            View original suggestion
          </summary>
          <p
            dir="auto"
            className="mt-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap"
          >
            {p.draft.body}
          </p>
        </details>
      )}
      {stale && p.reviewer !== p.draft.authorId && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100"
        >
          The conversation changed. Read the new messages before updating this
          draft.
          <label className="mt-2 flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={reviewed === p.revision}
              onChange={(e) =>
                confirm(e.target.checked ? p.revision : undefined)
              }
            />
            I reviewed revision {p.revision}
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 @xs/review:gap-3">
        {p.children && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            {p.children}
          </div>
        )}
        {p.reviewer === p.draft.authorId ? (
          <p role="alert">Another reviewer must decide this draft.</p>
        ) : (
          <div className="ms-auto flex flex-wrap items-center justify-end gap-1 @xs/review:gap-2">
            {p.regenerate && (
              <Button
                size="sm"
                variant="ghost"
                disabled={disabled}
                onClick={p.regenerate}
              >
                Regenerate
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-foreground/70 hover:text-foreground h-9 rounded-lg px-2 @xs/review:px-3"
              disabled={disabled}
              onClick={() => void decide('reject')}
            >
              Reject
            </Button>
            <Button
              size="sm"
              className="h-9 rounded-lg bg-indigo-600 px-3 text-white hover:bg-indigo-700"
              disabled={
                disabled || !body.trim() || (stale && reviewed !== p.revision)
              }
              onClick={() => void decide(stale ? 'repropose' : 'approve')}
            >
              {!stale && (
                <Check aria-hidden className="hidden size-4 @sm/review:block" />
              )}
              {stale ? 'Propose updated draft' : 'Approve and send'}
            </Button>
          </div>
        )}
      </div>
      {status === 'unavailable' && p.onRefresh && (
        <Button size="sm" variant="outline" onClick={() => void check()}>
          Check decision
        </Button>
      )}
      <p
        role="status"
        className={
          p.children && !status ? 'sr-only' : 'text-foreground/70 text-xs'
        }
      >
        {decisionStatus()}
      </p>
    </SuggestedReply>
  );
}
export function HumanHandoff({
  paused,
  onHandoff,
  onResume,
  children,
}: {
  paused: boolean;
  onHandoff?: () => void;
  onResume?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {paused && <strong role="status">Automation paused</strong>}
      {children}
      {paused
        ? onResume && (
            <Button variant="outline" size="sm" onClick={onResume}>
              Resume automation
            </Button>
          )
        : onHandoff && (
            <Button
              variant="ghost"
              size="sm"
              title="Pause automation and reply as a person"
              onClick={onHandoff}
            >
              <UserRound />
              Take over
            </Button>
          )}
    </div>
  );
}
