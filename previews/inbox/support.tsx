import { useEffect, useRef, useState } from 'react';

import {
  ReplyReview,
  HumanHandoff,
  StreamingText,
  KnowledgeSources,
  ToolActivity,
} from '@kit/inbox/ai';
import {
  ChatConversation,
  ChatHome,
  ChatWidget,
  ChatConversationList,
  FeedbackRequest,
  PreChatForm,
  QuickReplies,
  SupportAvailability,
} from '@kit/inbox/chat';
import { ConversationComposer, createDrafts } from '@kit/inbox/composer';
import {
  Conversation,
  ConversationHeader,
  ConversationThread,
  MessageAttachment,
  type Message,
  type Review,
} from '@kit/inbox/conversation';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import { Clip, RecordAction } from './clips';
import { web, answer, bot, message, type Extra } from './records';
const customer = { id: 'guest', name: 'You', role: 'customer' } as const;
async function api<T>(
  id: string,
  action: string,
  data: object = {},
): Promise<T> {
  const res = await fetch('/api/inbox-demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, key: crypto.randomUUID(), ...data }),
  });
  if (!res.ok) throw Error('Stack fixture unavailable');
  return res.json() as Promise<T>;
}
type Snapshot = {
  ticket: { revision: number };
  revision: number;
  messages: { id: string; authorId: string; createdAt: string; body: string }[];
  draft?: Review;
  status: 'applied' | 'stale' | 'duplicate';
};
export function ReviewDesk() {
  const [reviewer, select] = useState('staff');
  const [id] = useState(() => crypto.randomUUID()),
    [data, show] = useState<Snapshot>(),
    [error, fail] = useState(false),
    [decision, record] = useState(''),
    [busy, set] = useState(false);
  const previousDecision = useRef({ signature: '', key: '' });
  async function request(
    action: string,
    body?: object,
    decisionRequest = false,
  ) {
    set(true);
    fail(false);
    try {
      const result = await api<Snapshot>(id, action, body);
      show(result);
      return result.status === 'duplicate' ? 'applied' : result.status;
    } catch {
      if (!decisionRequest) fail(true);
      return 'unavailable' as const;
    } finally {
      set(false);
    }
  }
  useEffect(() => {
    void request('start');
  }, [id]);
  return (
    <div className="h-[calc(100dvh-8rem)] min-h-[32rem] overflow-hidden rounded-2xl border shadow-sm">
      <Conversation
        header={
          <ConversationHeader
            title="Seat transfer"
            subtitle="Stack Shared Inbox · Local database · Simulated AI"
            actions={
              <Button
                disabled={busy || !data || error}
                variant="outline"
                onClick={() => void request('receive')}
              >
                Customer replies
              </Button>
            }
          />
        }
        composer={
          <>
            {error && (
              <Button
                disabled={busy}
                onClick={() => void request(data ? 'read' : 'start')}
              >
                Retry loading Stack fixture
              </Button>
            )}
            {data?.draft ? (
              <fieldset className="min-w-0" disabled={busy || error}>
                <ReplyReview
                  scope={id}
                  draft={data.draft}
                  reviewer={reviewer}
                  revision={data.revision}
                  ticketRevision={data.ticket.revision}
                  onRefresh={async () => {
                    if (
                      (await request('read', undefined, true)) === 'unavailable'
                    )
                      throw Error('Check failed');
                  }}
                  onDecision={async (input) => {
                    const signature = JSON.stringify([input, reviewer]);
                    if (signature !== previousDecision.current.signature)
                      previousDecision.current = {
                        signature,
                        key: crypto.randomUUID(),
                      };
                    const status = await request(
                      input.action,
                      { ...input, reviewer, key: previousDecision.current.key },
                      true,
                    );
                    if (status === 'applied')
                      record(
                        input.action + ' · ' + new Date().toLocaleTimeString(),
                      );
                    return status;
                  }}
                >
                  <label className="flex items-center justify-between gap-2 text-xs font-medium">
                    Simulate reviewer{' '}
                    <select
                      className="rounded-md border bg-background px-2 py-1"
                      value={reviewer}
                      onChange={(e) => select(e.target.value)}
                    >
                      <option>staff</option>
                      <option>reviewer</option>
                    </select>
                  </label>
                  <KnowledgeSources
                    items={[
                      {
                        id: 'a',
                        verified: true,
                        title: 'Workspace transfer policy',
                      },
                    ]}
                  />
                </ReplyReview>
              </fieldset>
            ) : (
              data &&
              !error && (
                <div className="flex flex-wrap items-center gap-3">
                  <span role="status">{decision}</span>
                  <Button
                    disabled={busy}
                    onClick={() => void request('propose')}
                  >
                    Generate suggestion
                  </Button>
                </div>
              )
            )}
          </>
        }
      >
        {data ? (
          <ConversationThread
            messages={data.messages.map((m) => ({
              id: m.id,
              at: m.createdAt,
              author: m.authorId.startsWith('visitor/')
                ? { ...customer, name: 'Maya Patel' }
                : { id: m.authorId, role: 'agent', name: 'Reviewer' },
              visibility: 'shared',
              parts: [{ type: 'text', text: m.body }],
            }))}
          />
        ) : (
          <p className="p-4" role="status">
            Opening a local test ticket…
          </p>
        )}
      </Conversation>
    </div>
  );
}
export function Intake() {
  const [opened, open] = useState(true);
  const [topic, choose] = useState('billing'),
    [id] = useState(() => crypto.randomUUID()),
    [result, set] = useState<{
      queue: string;
      id: string;
      messages: string[];
    }>();
  const last = useRef({ signature: '', key: '' });
  return (
    <ChatWidget
      open={opened}
      mode="embedded"
      title="Support intake"
      onOpenChange={open}
      onBack={() => {
        last.current = { key: '', signature: '' };
        set(undefined);
      }}
    >
      {result ? (
        <div className="space-y-3 p-4">
          <strong>Routed to {result.queue}</strong>
          <p className="text-xs">Ticket {result.id}</p>
          {result.messages.map((m, i) => (
            <p key={i} className="rounded-lg bg-muted p-3">
              {m}
            </p>
          ))}
          <Button
            onClick={() => {
              last.current = { key: '', signature: '' };
              set(undefined);
            }}
          >
            Another request
          </Button>
        </div>
      ) : (
        <PreChatForm
          submitLabel="Submit request"
          onSubmit={async (form) => {
            const fields = {
              topic,
              email: form.get('email'),
              body: form.get('question'),
            };
            const signature = JSON.stringify(fields);
            if (last.current.signature !== signature)
              last.current = { signature, key: crypto.randomUUID() };
            set(await api(id, 'intake', { ...fields, key: last.current.key }));
          }}
        >
          <p>Stack Forms · Local test database. Use fictional details.</p>
          <label>
            Topic
            <select
              className="ms-2 bg-background"
              value={topic}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="billing">Billing</option>
              <option value="booking">Booking</option>
            </select>
          </label>
          <label>
            Email
            <Input
              required
              name="email"
              type="email"
              defaultValue="maya@example.org"
            />
          </label>
          <label>
            {topic === 'billing'
              ? 'Which invoice do you need help with?'
              : 'When would you like to meet?'}
            <Textarea required maxLength={1500} name="question" />
          </label>
          <p className="text-xs">Your question is shared with support.</p>
        </PreChatForm>
      )}
    </ChatWidget>
  );
}
export function Customer({ view }: { view: string }) {
  const [open, set] = useState(true),
    [screen, go] = useState(view === 'chat' ? 'home' : 'chat'),
    [human, take] = useState(false),
    [closed, close] = useState(false),
    [drafts] = useState(createDrafts),
    [files] = useState(() => new Map<string, string>());
  const [offline, simulateOffline] = useState(false);
  const [past, archive] = useState<
    { id: string; label: string; messages: Message<Extra>[] }[]
  >([]);
  const [openedHistory, showHistory] = useState('');
  const previous = past.find((r) => r.id === openedHistory);
  const [feedback, saveFeedback] = useState<number>();
  const [messages, update] = useState<Message<Extra>[]>([
    message('greet', bot, 'Welcome! How can I help?'),
  ]);
  const [partial, stream] = useState(''),
    [status, report] = useState(''),
    [run, start] = useState(view === 'takeover' ? 1 : 0),
    [session, reset] = useState('chat');
  useEffect(() => () => files.forEach((u) => URL.revokeObjectURL(u)), [files]);
  useEffect(() => {
    if (!run) return;
    const c = new AbortController();
    async function generate() {
      report('Searching help center…');
      let result = '';
      for await (const delta of answer(
        'You can move seats under Settings → Members. Select a teammate and choose Transfer. Would you like a specialist to help?',
        c.signal,
      )) {
        result += delta;
        stream(result);
      }
      if (!c.signal.aborted) {
        stream('');
        report('');
        const reply = message(crypto.randomUUID(), bot, result);
        update((prev) => [...prev, reply]);
      }
    }
    void generate();
    return () => c.abort();
  }, [run]);
  function handoff() {
    start(0);
    stream('');
    report('');
    take(true);
    update((prev) => [
      ...prev,
      message(
        crypto.randomUUID(),
        bot,
        'I’ve passed your conversation to a member of our team.',
      ),
    ]);
  }
  function send(text: string) {
    update((prev) => [...prev, message(crypto.randomUUID(), customer, text)]);
    if (!human) start((n) => n + 1);
  }
  function chatScreen() {
    if (screen === 'home') {
      return (
        <ChatHome
          greeting="Hi there. How can we help?"
          onNew={() => go('intro')}
          availability={
            <SupportAvailability>
              <span
                aria-hidden
                className={
                  'me-2 inline-block size-2 rounded-full ' +
                  (offline ? 'bg-muted-foreground' : 'bg-emerald-600')
                }
              />
              {offline
                ? 'Offline · Leave a request. We reopen Monday at 9 am UTC.'
                : 'Online · Usually replies in 5 minutes'}
            </SupportAvailability>
          }
        >
          <ChatConversationList
            items={[
              { id: session, label: 'Continue your conversation' },
              ...past,
            ]}
            onSelect={(id) => {
              showHistory(id);
              go(id === session ? 'chat' : 'history');
            }}
          />
          <label className="mt-auto flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="size-4 accent-indigo-600"
              checked={offline}
              onChange={(e) => simulateOffline(e.target.checked)}
            />
            Simulate offline team
          </label>
        </ChatHome>
      );
    }
    if (screen === 'history' && previous) {
      return (
        <ChatConversation
          messages={previous.messages}
          viewerId="guest"
          renderAttachment={(f) =>
            f.kind === 'voice' && files.has(f.id) ? (
              <Clip src={files.get(f.id)!} />
            ) : (
              <MessageAttachment
                file={f}
                resolve={(ref) => files.get(ref.id) ?? null}
              />
            )
          }
        />
      );
    }
    if (screen === 'intro') {
      return (
        <PreChatForm
          onSubmit={async (data) => {
            start(0);
            stream('');
            report('');
            drafts.clear();
            if (messages.length > 1)
              archive((all) => [
                {
                  id: session,
                  label:
                    'Previous chat · ' +
                    (messages
                      .find((m) => m.author.id === 'guest')
                      ?.parts.find((part) => part.type === 'text')?.text ||
                      'Conversation ' + (all.length + 1)),
                  messages,
                },
                ...all,
              ]);
            reset(crypto.randomUUID());
            saveFeedback(undefined);
            take(offline);
            close(false);
            update([
              message(
                'welcome',
                bot,
                offline
                  ? 'Leave your question here and our team will reply when we reopen.'
                  : 'Hi ' + (data.get('name') as string) + ', how can we help?',
              ),
            ]);
            go('chat');
          }}
        >
          <h2 className="text-xl font-semibold tracking-tight">
            Let’s get started
          </h2>
          <label>
            Your name
            <Input
              name="name"
              placeholder="Enter your name"
              autoComplete="name"
              maxLength={80}
              pattern=".*\S.*"
              required
            />
          </label>
        </PreChatForm>
      );
    }
    return (
      <ChatConversation
        messages={messages}
        viewerId="guest"
        renderAttachment={(f) =>
          f.kind === 'voice' && files.has(f.id) ? (
            <Clip src={files.get(f.id)!} />
          ) : (
            <MessageAttachment
              file={f}
              resolve={(ref) => files.get(ref.id) ?? null}
            />
          )
        }
        trailing={
          <div className="mt-4 space-y-2">
            {!human && status && (
              <ToolActivity name="Search help center" state="running" />
            )}
            <StreamingText text={partial} status={status} />
            {!human && !closed && (
              <QuickReplies
                items={['Transfer a seat', 'Speak to a person']}
                onSelect={(item) =>
                  item.startsWith('Speak') ? handoff() : send(item)
                }
              />
            )}
            {human && !closed && (
              <Button size="sm" variant="outline" onClick={() => close(true)}>
                Simulate resolution
              </Button>
            )}
          </div>
        }
        composer={
          closed ? (
            <FeedbackRequest
              sent={feedback !== undefined}
              onSubmit={async (rating) => saveFeedback(rating)}
            />
          ) : (
            <ConversationComposer
              mode="reply"
              drafts={drafts}
              scope={{
                tenantId: 'north',
                conversationId: session,
                actorId: 'guest',
                accessRevision: 1,
              }}
              recipient="support"
              channel={web}
              recorder={
                <RecordAction
                  scope={session}
                  actor={customer}
                  mode="reply"
                  channel={web.name}
                  files={files}
                  append={(m) => update((prev) => [...prev, m])}
                />
              }
              editor={{
                keyboard: 'message',
                attachments: {
                  upload: async (file) => {
                    const id = crypto.randomUUID();
                    files.set(id, URL.createObjectURL(file));
                    return id;
                  },
                },
              }}
              onSubmit={({ value, requestId }) => {
                const m = message(requestId, customer, value.text);
                m.parts = [
                  ...m.parts,
                  ...value.attachments.map((f) => ({
                    type: 'attachment' as const,
                    file: { ...f, kind: 'file' as const },
                  })),
                ];
                update((prev) => [...prev, m]);
                if (!human) start((n) => n + 1);
              }}
            />
          )
        }
      />
    );
  }
  return (
    <div className="space-y-4">
      {view === 'takeover' && (
        <HumanHandoff
          paused={human}
          onHandoff={handoff}
          onResume={() => {
            take(false);
            report('');
            close(false);
          }}
        >
          <Button
            variant="outline"
            onClick={() => {
              if (!human) start((n) => n + 1);
            }}
            disabled={human}
          >
            Start generation
          </Button>
          {human && <Button onClick={() => close(true)}>Resolve</Button>}
        </HumanHandoff>
      )}
      <ChatWidget
        title="North Studio support"
        mode={view === 'chat' ? 'floating' : 'embedded'}
        open={open}
        onOpenChange={set}
        {...(screen !== 'home' && { onBack: () => go('home') })}
      >
        {chatScreen()}
      </ChatWidget>
    </div>
  );
}
