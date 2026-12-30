import {
  Check,
  ChevronDown,
  Flag,
  MessagesSquare,
  CheckCircle2,
  Clock,
  Inbox as Tray,
  LockKeyhole,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Moon,
  Reply,
  Sparkles,
  Sun,
  UserRound,
  UserRoundMinus,
  ListChecks,
  ArrowDownUp,
} from 'lucide-react';
import {
  useEffect,
  useState,
  useRef,
  lazy,
  Suspense,
  type ReactNode,
} from 'react';

import { RichText } from '@kit/editor/render';
import { AssigneePicker, entityOption } from '@kit/entity-picker';
import {
  ActiveFilters,
  FilterBuilder,
  defineFilters,
  useFilters,
  compileFilters,
} from '@kit/filters';
import { emptyQuery } from '@kit/filters/model';
import {
  Inbox,
  InboxSidebar,
  ConversationList,
  Conversation,
  ConversationHeader,
  ConversationThread,
  ConversationDetails,
  AgentAvatar,
  AgentPresence,
  MessageAttachment,
  EmailMessage,
  SLAIndicator,
  SupportActions,
  type Message,
} from '@kit/inbox';
import { AIAssistantPanel, HumanHandoff, ReplyReview } from '@kit/inbox/ai';
import { ChatConversation } from '@kit/inbox/chat';
import {
  ConversationComposer,
  createDrafts,
  SavedReplies,
  stackBody,
  type Drafts,
} from '@kit/inbox/composer';
import { draftKey, scopeKey, type Mode } from '@kit/inbox/model';
import { Property, PropertyList } from '@kit/properties';
import { ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Calendar } from '@kit/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { Clip, RecordAction } from './clips';
import {
  answer,
  cases,
  channels,
  delay,
  message,
  jo,
  staff,
  team,
  web,
  type Case,
  type Extra,
} from './records';
import { useReviewerPicker } from './reviewer-picker';

const reviewers = [staff, jo] as const;
const Media = lazy(() => import('./voice'));

const fields = defineFilters<Case>([
  {
    id: 'priority',
    label: 'Priority',
    type: 'select',
    options: ['Normal', 'High'].map((value) => ({ value, label: value })),
  },
  { id: 'company', type: 'text', label: 'Company' },
]);

const queues = [
  {
    id: 'team',
    label: 'Needs reply',
    icon: <Tray />,
    match: (r: Case) => r.state === 'waiting_for_team',
  },
  {
    id: 'mine',
    label: 'Assigned to me',
    icon: <UserRound />,
    match: (r: Case) => r.owner === 'me' && r.state !== 'closed',
  },
  {
    id: 'none',
    label: 'Unassigned',
    icon: <UserRoundMinus />,
    match: (r: Case) => !r.owner && r.state !== 'closed',
  },
  {
    id: 'customer',
    label: 'Awaiting customer',
    icon: <Clock />,
    match: (r: Case) => r.state === 'waiting_for_customer',
  },
  {
    id: 'review',
    label: 'For review',
    icon: <Sparkles />,
    match: (r: Case) => r.review,
  },
  {
    id: 'closed',
    label: 'Closed',
    icon: <CheckCircle2 />,
    match: (r: Case) => r.state === 'closed',
  },
  {
    id: 'priority',
    label: 'High priority',
    group: 'Saved views',
    icon: <Flag />,
    match: (r: Case) => r.priority === 'High',
  },
  {
    id: 'email',
    label: 'Email',
    group: 'Channels',
    icon: <Mail />,
    match: (r: Case) => r.channel === 'Email',
  },
  {
    id: 'chat',
    label: 'Website chat',
    group: 'Channels',
    icon: <MessagesSquare />,
    match: (r: Case) => r.channel === 'Website chat',
  },
];

type Edit = (patch: Partial<Case>, event?: string) => void;

function Assign({ row, edit }: { row: Case; edit: Edit }) {
  return (
    <AssigneePicker
      {...entityOption}
      options={team}
      scopeKey={row.id}
      label="Assign conversation"
      className="border-input min-w-0 gap-1 px-2! font-normal"
      renderTrigger={(content) => (
        <>
          <span className="hidden min-w-0 truncate @md/thread:flex">
            {content}
          </span>
          <span
            className="bg-muted grid size-5 place-items-center rounded-full text-xs font-medium @md/thread:hidden"
            title={team.find((t) => t.id === row.owner)?.label ?? 'Unassigned'}
          >
            {row.owner ? (
              team
                .find((t) => t.id === row.owner)
                ?.label.split(' ')
                .map((t) => t[0])
                .join('')
            ) : (
              <UserRoundMinus />
            )}
          </span>
          <ChevronDown className="text-muted-foreground" />
        </>
      )}
      clearable
      value={row.owner}
      onChange={(id) =>
        edit(
          { owner: id },
          id
            ? 'Assigned to ' + team.find((t) => t.id === id)?.label
            : 'Unassigned',
        )
      }
    />
  );
}

function Details({ row, edit, view }: { row: Case; edit: Edit; view: string }) {
  const { meeting: date, deal } = row;

  return (
    <ConversationDetails
      header={
        <div className="flex items-center gap-3">
          <span className="[&>span]:size-11">
            <AgentAvatar actor={row.customer} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-semibold">{row.customer.name}</h2>
            <span className="text-muted-foreground text-xs">{row.company}</span>
          </div>
        </div>
      }
      sections={[
        {
          id: 'profile',
          title: 'Account',
          open: true,
          content: (
            <PropertyList layout="horizontal" density="compact">
              <Property label="Plan">Studio · Annual trial</Property>
              <Property label="Usage">12 of 15 seats</Property>
              <Property label="Linked">NS-204 · Migration</Property>
              <Property label="Priority">
                <select
                  aria-label="Priority"
                  className="bg-background"
                  value={row.priority}
                  onChange={(e) =>
                    edit({ priority: e.target.value }, 'Priority changed')
                  }
                >
                  <option>Normal</option>
                  <option>High</option>
                </select>
              </Property>
            </PropertyList>
          ),
        },
        {
          id: 'actions',
          title: 'Follow-up',
          open: view === 'crm',
          content: (
            <>
              <SupportActions
                actions={[
                  {
                    id: 'escalate',
                    label: 'Escalate',
                    run: () =>
                      edit(
                        {
                          priority: 'High',
                          paused: true,
                          state: 'waiting_for_team',
                        },
                        'Escalated to team',
                      ),
                  },
                  {
                    id: 'deal',
                    label: deal ? 'Deal created' : 'Create deal',
                    disabled: !!deal,
                    run: () => {
                      edit({ deal: true }, 'Created a deal for ' + row.company);
                    },
                  },
                ]}
              />
              <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>
                  {date ? date.toLocaleDateString() : 'Schedule meeting'}
                </PopoverTrigger>
                <PopoverContent className="w-fit">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => {
                      edit(
                        { meeting: d },
                        d
                          ? 'Meeting ' + d.toLocaleDateString()
                          : 'Meeting cancelled',
                      );
                    }}
                  />
                </PopoverContent>
              </Popover>
            </>
          ),
        },
        {
          id: 'history',
          title: 'Activity',
          open: true,
          content: (
            <ActivityTimeline
              items={row.events.map((subject, i) => ({
                kind: 'comment' as const,
                actor: {
                  kind: 'person' as const,
                  name:
                    subject === 'Request received'
                      ? row.customer.name
                      : staff.name,
                },
                id: String(i),
                body: subject,
                createdAt: '2026-12-03T10:40Z',
              }))}
            />
          ),
        },
        {
          id: 'prior',
          title: 'Previous conversations',
          content: 'March 16 · Domain migration completed',
        },
      ]}
    />
  );
}
// Only the demo shares in-memory fixtures. In an app, load the participant's
// authorized thread on the server before rendering the customer route.
function CustomerView({
  row,
  receive,
  files,
}: {
  row: Case;
  receive: (body: string) => void;
  files: Map<string, string>;
}) {
  const [draft, write] = useState('');

  const shared = row.messages.filter(
    (m) => m.visibility === 'shared' && m.channel === web.name,
  );

  const visible = new Set(shared.map((m) => m.id));

  const messages = shared.map(
    ({ id, author, at, visibility, parts, replyTo }) => ({
      id,
      at,
      visibility,
      parts,
      replyTo: replyTo && visible.has(replyTo) ? replyTo : null,
      author: {
        id: author.id,
        name: author.name,
        role: author.role,
        ...(author.id === row.customer.id && { label: 'You' }),
      },
    }),
  );

  return (
    <Dialog>
      <DialogTrigger
        render={<Button size="sm" variant="outline" className="px-2 text-xs" />}
      >
        Customer view
      </DialogTrigger>
      <DialogContent className="grid h-[min(38rem,calc(100dvh-2rem))] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-md">
        <div className="border-b p-4 pr-10">
          <DialogTitle>Chat as {row.customer.name}</DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Demo only. Messages appear in the team inbox.
          </DialogDescription>
        </div>
        <ChatConversation<Extra>
          viewerId={row.customer.id}
          messages={messages}
          renderCustom={(part) =>
            part.kind === 'rich' ? (
              <RichText value={part.document} />
            ) : (
              part.text
            )
          }
          renderAttachment={(file) =>
            file.kind === 'voice' && files.has(file.id) ? (
              <Clip src={files.get(file.id)!} />
            ) : (
              <MessageAttachment
                file={file}
                resolve={(ref) => files.get(ref.id) ?? null}
              />
            )
          }
          composer={
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!draft.trim()) return;
                receive(draft.trim());
                write('');
              }}
            >
              <Input
                aria-label="Customer message"
                placeholder="Message the team…"
                value={draft}
                onChange={(event) => write(event.target.value)}
              />
              <Button type="submit" disabled={!draft.trim()}>
                Send
              </Button>
            </form>
          }
        />
      </DialogContent>
    </Dialog>
  );
}

type Envelope = NonNullable<Case['envelope']>;

function EmailFields({
  envelope,
  onChange,
}: {
  envelope: Envelope;
  onChange: (patch: Partial<Envelope>) => void;
}) {
  const { to, from, cc, bcc, subject, replyType } = envelope;
  const [expanded, setExpanded] = useState(Boolean(cc || bcc));
  const row = 'flex min-h-10 items-center gap-2 border-b border-border/60';

  const caption =
    'w-12 @xs/composer:w-14 shrink-0 text-xs text-muted-foreground';

  const field =
    'h-9 flex-1 rounded-md border-0 bg-transparent px-1 text-sm shadow-none hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:ring-1 focus-visible:ring-indigo-400 dark:bg-transparent';

  return (
    <div className="border-border/60 mx-2 mt-1 w-full border-t">
      <div className={row}>
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className={caption}>
            {replyType === 'Reply' ? 'To' : replyType + ' to'}
          </span>
          <Input
            aria-label={replyType + ' to'}
            className={field}
            value={to}
            onChange={(e) => onChange({ to: e.target.value })}
          />
        </label>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={expanded}
          aria-label="Sender, CC and BCC"
          title="Sender, CC and BCC"
          className="text-muted-foreground h-8 min-w-8 gap-1 px-1 text-xs"
          onClick={() => setExpanded(!expanded)}
        >
          <span className="hidden @xs/composer:inline">Cc / Bcc</span>
          {!expanded && (cc || bcc) && (
            <span className="size-1.5 rounded-full bg-indigo-500" />
          )}
          <ChevronDown
            aria-hidden
            className={expanded ? 'size-3.5 rotate-180' : 'size-3.5'}
          />
        </Button>
      </div>
      {expanded && (
        <>
          <label className={row}>
            <span className={caption}>From</span>
            <select
              className="bg-background h-9 min-w-0 flex-1 cursor-pointer rounded-md px-1 text-sm focus-visible:outline-indigo-500"
              value={from}
              onChange={(e) => onChange({ from: e.target.value })}
            >
              <option>studio@example.org</option>
              <option>billing@example.org</option>
            </select>
          </label>
          <label className={row}>
            <span className={caption}>Cc</span>
            <Input
              className={field}
              aria-label="CC"
              value={cc}
              onChange={(e) => onChange({ cc: e.target.value })}
            />
          </label>
          <label className={row}>
            <span className={caption}>Bcc</span>
            <Input
              className={field}
              aria-label="BCC"
              placeholder="Hidden from other recipients"
              value={bcc}
              onChange={(e) => onChange({ bcc: e.target.value })}
            />
          </label>
        </>
      )}
      <label className={row}>
        <span className={caption}>Subject</span>
        <Input
          className={field}
          aria-label="Subject"
          value={subject}
          onChange={(e) => onChange({ subject: e.target.value })}
        />
      </label>
    </div>
  );
}

function Active({
  row: r,
  customerView,
  detailsButton,
  edit,
  drafts,
  files,
  fault,
  workspace,
}: {
  customerView: ReactNode;
  detailsButton: ReactNode;
  workspace: string;
  row: Case;
  edit: Edit;
  drafts: Drafts;
  files: Map<string, string>;
  fault: string;
}) {
  const { reviewer, picker } = useReviewerPicker(reviewers);
  const proposal = r.proposal;
  const [mode, set] = useState<Mode>('reply');
  const via = r.replyChannel ?? r.channel;

  const envelope = r.envelope ?? {
    to: r.customer.name.split(' ')[0]!.toLowerCase() + '@example.org',
    from: 'studio@example.org',
    cc: '',
    bcc: '',
    subject: r.subject,
    replyType: 'Reply',
  };

  const { to, from, cc, bcc, subject, replyType } = envelope;

  function patchEmail(patch: Partial<typeof envelope>) {
    edit({ envelope: { ...envelope, ...patch } });
  }

  const channel = mode === 'note' ? web : channels.find((c) => c.id === via)!;

  const scope = {
    tenantId: workspace,
    actorId: 'me',
    accessRevision: 1,
    conversationId: r.id,
  };

  function replyRecipient() {
    if (mode === 'note') {
      return 'staff';
    }

    if (via === 'Email') {
      return JSON.stringify([from, to, cc, bcc, replyType, subject]);
    }

    return r.customer.id;
  }

  const recipient = replyRecipient();
  const key = draftKey(scope, mode, channel.id, recipient);
  const parent = r.messages.find((m) => m.id === r.quotes?.[key]);

  function quote(id?: string, target = key) {
    edit({ quotes: { ...r.quotes, [target]: id } });
  }

  const [problem, report] = useState('');

  const actions = (
    <div className="flex flex-wrap items-center gap-1 @sm/thread:gap-2">
      <div className="max-w-36">
        <Assign row={r} edit={edit} />
      </div>
      {r.state !== 'closed' && (
        <Button
          variant="default"
          className="h-8 rounded-lg"
          size="sm"
          onClick={() =>
            edit(
              { state: 'closed', waitingSince: null, review: false },
              'Resolved',
            )
          }
        >
          <Check className="hidden @sm/thread:block" />
          Resolve
        </Button>
      )}
      {detailsButton}
    </div>
  );

  const compose = (
    <ConversationComposer
      drafts={drafts}
      scope={scope}
      mode={mode}
      channel={
        fault === 'Channel paused'
          ? { ...channel, unavailable: 'Replies paused' }
          : channel
      }
      recipient={recipient}
      renderEmoji={() => (channel.id === 'SMS' ? null : undefined)}
      recorder={
        (channel.id !== 'Email' || (!!to.trim() && !!subject.trim())) && (
          <RecordAction
            scope={key}
            actor={staff}
            mode={mode}
            channel={channel.name}
            files={files}
            append={(m) =>
              edit(
                {
                  messages: [...r.messages, m],
                  ...(mode === 'reply' && {
                    state: 'waiting_for_customer',
                    waitingSince: null,
                  }),
                },
                mode === 'note'
                  ? 'Private recording added'
                  : 'Voice reply sent',
              )
            }
          />
        )
      }
      parent={parent}
      {...(parent && { removeParent: () => quote() })}
      controls={
        <div className="mx-1 mt-1 flex flex-wrap items-center gap-1 @sm/composer:mx-2 @sm/composer:mt-2">
          {(['reply', 'note'] as const).map((m) => (
            <Button
              key={m}
              variant="ghost"
              className={
                'text-muted-foreground h-8 rounded-lg text-xs ' +
                (m === 'reply'
                  ? 'aria-pressed:bg-indigo-50 aria-pressed:text-indigo-800 dark:aria-pressed:bg-indigo-400/15 dark:aria-pressed:text-indigo-200'
                  : 'aria-pressed:bg-amber-100 aria-pressed:text-amber-950 dark:aria-pressed:bg-amber-500/20 dark:aria-pressed:text-amber-100')
              }
              aria-pressed={mode === m}
              size="sm"
              onClick={() => set(m)}
            >
              {m === 'note' ? (
                <>
                  <LockKeyhole />
                  Internal note
                </>
              ) : (
                <>
                  <Reply />
                  Reply
                </>
              )}
            </Button>
          ))}
          {mode === 'reply' && (
            <label className="text-muted-foreground relative ms-auto flex max-w-full items-center">
              {channel.id === 'Email' && (
                <Mail
                  aria-hidden
                  className="pointer-events-none absolute start-2 size-3.5"
                />
              )}
              <select
                aria-label="Reply channel"
                className={
                  'bg-background hover:bg-muted h-8 cursor-pointer appearance-none truncate rounded-lg pe-6 text-xs font-medium focus-visible:outline-indigo-500 ' +
                  (channel.id === 'Email' ? 'w-22 ps-7' : 'max-w-28 ps-2')
                }
                value={via}
                onChange={(e) => edit({ replyChannel: e.target.value })}
              >
                {channels.map((c) => (
                  <option key={c.id}>{c.name}</option>
                ))}
              </select>
              <ChevronDown
                aria-hidden
                className="pointer-events-none absolute end-1.5 size-3.5"
              />
            </label>
          )}
          {channel.id === 'Email' && (
            <EmailFields envelope={envelope} onChange={patchEmail} />
          )}
          {problem && <p role="alert">{problem}</p>}
        </div>
      }
      editor={{
        placeholder:
          mode === 'note'
            ? 'Add a note for your team…'
            : 'Reply to ' + r.customer.name.split(' ')[0] + '…',
        attachments: {
          async upload(file, { signal, progress }) {
            progress(50);
            await delay(250);
            signal.throwIfAborted();
            const id = crypto.randomUUID();
            files.set(id, URL.createObjectURL(file));
            return id;
          },
          abandon(ref) {
            const url = files.get(ref.id);
            if (url) URL.revokeObjectURL(url);
            files.delete(ref.id);
          },
        },
        mentions: {
          search: async (q) =>
            team
              .filter((t) => t.label.toLowerCase().includes(q.toLowerCase()))
              .map((t) => ({ ...t, entityType: 'user' })),
        },
        actions: (a) => (
          <>
            {channel.features.includes('templates') && (
              <SavedReplies
                items={[
                  {
                    id: 'welcome',
                    category: 'General',
                    owner: 'team',
                    title: 'Welcome',
                    body: 'Hi {{customer}}, I’ll look into this for you.',
                    favorite: true,
                  },
                  {
                    id: 'plan',
                    category: 'Billing',
                    owner: 'personal',
                    recent: true,
                    title: 'Renewal',
                    body: 'Your next renewal is {{renewal}}.',
                  },
                ]}
                fields={{ customer: r.customer.name }}
                onInsert={a.insertText}
              />
            )}
            {mode === 'reply' && channel.features.includes('assist') && (
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="AI assistant"
                      title="AI assistant"
                      className="text-indigo-600 dark:text-indigo-300"
                    />
                  }
                >
                  <Sparkles />
                </PopoverTrigger>
                <PopoverContent>
                  <AIAssistantPanel
                    scope={key}
                    revision={r.messages.length}
                    operations={[
                      { id: 'reply', label: 'Suggest reply' },
                      { id: 'summary', label: 'Summarize' },
                    ]}
                    generate={(id, signal) => {
                      if (fault === 'Failed generation')
                        throw Error('Unavailable');

                      return answer(
                        id === 'reply'
                          ? 'Your existing projects and invoices stay with the workspace.'
                          : 'The customer needs help with ' +
                              r.subject.toLowerCase(),
                        signal,
                      );
                    }}
                    onInsert={a.insertText}
                  />
                </PopoverContent>
              </Popover>
            )}
          </>
        ),
      }}
      onCheck={async (id, k) => {
        await delay(350);
        if (fault === 'Offline') throw Error('Unavailable');
        const saved = r.messages.some((m) => m.requestId === id);
        drafts.reconcile(k, id, saved);
        if (saved && parent) quote();
      }}
      onSubmit={async (submission) => {
        report('');

        if (fault === 'Offline' || fault === 'Failed message')
          throw Error('Offline');

        if (channel.id === 'Email' && (!to.trim() || !subject.trim())) {
          report('Add a recipient and subject.');
          throw Error();
        }

        const { value, requestId } = submission;

        const m = message(
          requestId,
          staff,
          value.text ? stackBody(value) : '',
          channel.name,
          mode,
          48,
        );

        m.requestId = requestId;
        if (submission.replyTo) m.replyTo = submission.replyTo;

        if (value.text && channel.features.includes('rich'))
          m.parts = [
            {
              type: 'custom',
              value: { kind: 'rich', document: value.document },
              fallback: value.text,
            },
          ];

        if (channel.id === 'Email')
          m.parts = [
            { type: 'text', text: subject + ' · ' + to + '\n' + value.text },
          ];

        m.parts = [
          ...m.parts,
          ...value.attachments.map((file) => ({
            type: 'attachment' as const,
            file: {
              ...file,
              kind: file.mime.startsWith('image/')
                ? ('image' as const)
                : ('file' as const),
            },
          })),
        ];

        if (mode === 'reply') m.delivery = { status: 'queued', revision: 0 };

        edit(
          {
            messages: [...r.messages, m],
            ...(mode === 'reply' && {
              state: 'waiting_for_customer',
              waitingSince: null,
            }),
          },
          mode === 'note' ? 'Internal note added' : 'Reply queued',
        );

        if (fault === 'Lost acknowledgement') return 'unknown';
      }}
    />
  );

  return (
    <Conversation
      header={
        <>
          <ConversationHeader
            avatar={
              <span className="[&>span]:size-10">
                <AgentAvatar actor={r.customer} />
              </span>
            }
            title={r.customer.name}
            subtitle={
              <>
                <span
                  className={
                    r.customer.presence
                      ? 'hidden @md/thread:inline'
                      : 'truncate'
                  }
                >
                  {r.company}
                </span>
                {r.customer.presence && (
                  <>
                    <span aria-hidden className="hidden @md/thread:inline">
                      ·
                    </span>
                    <AgentPresence status={r.customer.presence} />
                  </>
                )}
              </>
            }
            actions={actions}
          />
          <div className="border-border/70 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs sm:px-6">
            <div
              className={
                'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 ' +
                (customerView ? 'grow basis-64' : 'flex-1')
              }
            >
              <span
                className="min-w-0 truncate text-[13px] font-medium"
                title={r.subject}
              >
                {r.subject}
              </span>
              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                <span
                  className={
                    'size-1.5 rounded-full ' +
                    {
                      closed: 'bg-emerald-500',
                      waiting_for_team: 'bg-orange-500',
                      waiting_for_customer: 'bg-sky-500',
                    }[r.state]
                  }
                />
                {
                  {
                    closed: 'Resolved',
                    waiting_for_team: 'Needs reply',
                    waiting_for_customer: 'Awaiting customer',
                  }[r.state]
                }
              </span>
            </div>
            {customerView}
            {r.state !== 'closed' && (
              <HumanHandoff
                paused={r.paused}
                onHandoff={() =>
                  edit(
                    { paused: true, state: 'waiting_for_team', owner: 'me' },
                    'Human takeover',
                  )
                }
                onResume={() => edit({ paused: false }, 'Automation resumed')}
              />
            )}
          </div>
        </>
      }
      composer={
        r.state === 'closed' ? (
          <p className="p-3 text-center">
            Resolved · A new customer message will reopen this conversation.
          </p>
        ) : (
          compose
        )
      }
    >
      <ConversationThread<Extra>
        messages={r.messages}
        viewerId="me"
        audience="staff"
        {...(r.state !== 'closed' &&
          channel.features.includes('references') && {
            onReply: (m: Message<Extra>) => {
              if (m.visibility === 'staff') {
                set('note');
                quote(m.id, draftKey(scope, 'note', web.id, 'staff'));
              } else quote(m.id);
            },
          })}
        renderAttachment={(file) =>
          file.kind === 'voice' && files.has(file.id) ? (
            <Clip src={files.get(file.id)!} />
          ) : (
            <MessageAttachment
              file={file}
              resolve={(f) => files.get(f.id) ?? null}
              {...(file.id === 'missing' && {
                onRefresh: () => {
                  files.set(
                    file.id,
                    URL.createObjectURL(
                      new Blob(['Sample invoice · North Studio'], {
                        type: 'text/plain',
                      }),
                    ),
                  );

                  edit({}, 'Attachment refreshed');
                },
              })}
            />
          )
        }
        renderCustom={(part) => {
          if (part.kind === 'rich') {
            return <RichText value={part.document} />;
          }

          if (part.kind === 'email') {
            return (
              <EmailMessage
                from="maya@example.org"
                subject={r.subject}
                to="studio@example.org"
                cc="billing@example.org"
                body={part.text}
                signature="Maya · North Studio"
                history="Can we switch plans?"
                references="ns-204"
                actions={
                  r.state === 'closed'
                    ? {}
                    : Object.fromEntries(
                        ['Reply', 'Reply all', 'Forward'].map((label) => [
                          label,
                          () => {
                            set('reply');

                            edit({
                              replyChannel: 'Email',
                              envelope: {
                                ...envelope,
                                replyType: label,
                                cc: '',
                                bcc: '',
                                to:
                                  {
                                    Forward: '',
                                    'Reply all':
                                      'maya@example.org, billing@example.org',
                                  }[label] ?? 'maya@example.org',
                              },
                            });
                          },
                        ]),
                      )
                }
              />
            );
          }

          return (
            <Suspense fallback="Loading media…">
              <Media view={part.kind} />
            </Suspense>
          );
        }}
        renderFooter={(m) =>
          m.delivery?.status === 'failed' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                edit({
                  messages: r.messages.map((item) =>
                    item.id === m.id
                      ? { ...item, delivery: { status: 'queued', revision: 2 } }
                      : item,
                  ),
                })
              }
            >
              Retry delivery
            </Button>
          )
        }
        trailing={
          r.review &&
          proposal && (
            <div className="mt-6 @lg/thread:mt-8">
              <ReplyReview
                scope={scopeKey(scope)}
                reviewer={reviewer.id}
                draft={{
                  id: 'idea' + proposal.revision,
                  authorId: proposal.authorId,
                  body: proposal.body,
                  conversationRevision: proposal.revision,
                }}
                revision={r.messages.length}
                ticketRevision={1}
                onDecision={async (d) => {
                  if (d.action === 'repropose') {
                    edit(
                      {
                        proposal: {
                          authorId: reviewer.id,
                          body: d.body,
                          revision: r.messages.length,
                        },
                      },
                      'Requested another review',
                    );

                    return 'applied';
                  }

                  edit(
                    {
                      review: false,
                      ...(d.action === 'approve' && {
                        state: 'waiting_for_customer',
                        waitingSince: null,
                        messages: [
                          ...r.messages,
                          message(
                            crypto.randomUUID(),
                            reviewer,
                            d.body,
                            r.channel,
                          ),
                        ],
                      }),
                    },
                    'Review completed',
                  );

                  return 'applied';
                }}
              >
                {picker}
              </ReplyReview>
            </div>
          )
        }
      />
    </Conversation>
  );
}

export function Desk({ view }: { view: string }) {
  const [workspace, switchTo] = useState('North Studio'),
    [fault, fail] = useState('Online');

  return (
    <div className="flex h-[var(--inbox-height,calc(100dvh-3.5rem))] min-h-96 flex-col max-sm:[body:has(nextjs-portal)_&]:pb-14">
      {view === 'failure' && (
        <div className="flex flex-wrap gap-2 border-b p-2 text-sm">
          Simulation
          <select
            aria-label="Failure scenario"
            className="bg-background"
            value={fault}
            onChange={(e) => fail(e.target.value)}
          >
            {[
              'Online',
              'Offline',
              'Failed message',
              'Failed generation',
              'Lost acknowledgement',
              'Channel paused',
              'Access revoked',
              'Stale assignment',
              'Duplicate event',
              'Deleted reference',
              'Expired attachment',
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <Button
            variant="outline"
            onClick={() =>
              switchTo(
                workspace === 'North Studio' ? 'Fieldwork' : 'North Studio',
              )
            }
          >
            Switch workspace · {workspace}
          </Button>
        </div>
      )}
      {fault === 'Access revoked' ? (
        <p role="alert" className="p-6">
          Access revoked. Contact your workspace owner.
        </p>
      ) : (
        <Session
          key={workspace}
          view={view}
          fault={fault}
          workspace={workspace}
        />
      )}
    </div>
  );
}
function Session({
  view,
  fault,
  workspace,
}: {
  view: string;
  fault: string;
  workspace: string;
}) {
  const [creating, create] = useState(false);

  const [rows, update] = useState(() =>
      workspace === 'North Studio' ? cases(view) : cases(view).slice(3, 5),
    ),
    [selected, select] = useState<string | null>(() =>
      window.innerWidth < 760 ? null : rows[0]!.id,
    ),
    [queue, go] = useState('team'),
    [query, search] = useState(''),
    [bulk, toggle] = useState(false),
    [limit, show] = useState(view === 'desk' ? 4 : Infinity),
    [selection, pick] = useState(new Set<string>()),
    [old, order] = useState(false);

  const [drafts] = useState(createDrafts),
    [files] = useState(() => new Map<string, string>()),
    [notice, report] = useState('');

  const [dark, theme] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );

  const initial = useRef(dark);

  useEffect(
    () => () => {
      files.forEach((url) => URL.revokeObjectURL(url));

      if (process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE !== 'true')
        document.documentElement.classList.toggle('dark', initial.current);
    },
    [files],
  );

  const filters = useFilters({ fields });
  const active = queues.find((q) => q.id === queue)!;

  const items = rows
    .filter(active.match)
    .filter(
      compileFilters(fields, filters.query, {
        now: new Date('2026-12-03'),
        zone: 'UTC',
      }),
    )
    .filter((r) =>
      [r.company, r.customer.name, r.subject]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    );

  if (old)
    items.sort((a, b) =>
      (a.waitingSince ?? 'z').localeCompare(b.waitingSince ?? 'z'),
    );

  const visible = items.slice(0, limit);

  const checked = new Set(
    visible.filter((item) => selection.has(item.id)).map((item) => item.id),
  );

  const row = rows.find((r) => r.id === selected);

  function edit(patch: Partial<Case>, event?: string, ticket = row) {
    if (!ticket) return;

    if (fault === 'Stale assignment' && 'owner' in patch) {
      report('Assignment changed. Refresh and review.');
      return;
    }

    update((all) =>
      all.map((r) => {
        if (r.id !== ticket.id) return r;
        const next = { ...r, ...patch };
        if (event) next.events = [event, ...r.events];

        if (patch.messages && patch.messages.length > ticket.messages.length) {
          // Append to the latest thread, including messages received during a send.
          // Advance the sample clock across staff replies, notes and customer chat.
          const added = patch.messages.slice(ticket.messages.length);

          let last = Date.parse(
            r.messages.at(-1)?.at ?? '2026-12-03T10:40:00Z',
          );

          next.messages = [...r.messages];

          for (const item of added) {
            last = Math.max(last + 10000, Date.parse(item.at));
            const at = new Date(last).toISOString();
            next.messages.push({ ...item, at });
            if (patch.waitingSince === item.at) next.waitingSince = at;
          }
        }

        return next;
      }),
    );
  }

  function incoming(body = 'Could you also check the renewal date?') {
    if (!row) return;

    const m = message(
      fault === 'Duplicate event' ? 'duplicate' : crypto.randomUUID(),
      row.customer,
      body,
      row.channel,
      undefined,
      49,
    );

    if (fault === 'Deleted reference') m.replyTo = 'removed';

    if (fault === 'Expired attachment')
      m.parts = [
        {
          type: 'attachment',
          file: { id: 'missing', name: 'Invoice.txt', kind: 'file' },
        },
      ];

    if (!row.messages.some((v) => v.id === m.id))
      edit({
        messages: [...row.messages, m],
        state: 'waiting_for_team',
        waitingSince: row.waitingSince ?? m.at,
      });
    else report('Duplicate ignored');
  }

  return (
    <>
      <Dialog open={creating} onOpenChange={create}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>New conversation</DialogTitle>
          <DialogDescription>
            Start a chat in this demo workspace.
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);

              const field = (key: string) => {
                const value = data.get(key);
                return typeof value === 'string' ? value.trim() : '';
              };

              const name = field('name');
              const subject = field('subject');
              if (!name || !subject) return;
              const id = crypto.randomUUID();

              update((all) => [
                {
                  channel: web.name,
                  owner: 'me',
                  priority: 'Normal',
                  paused: false,
                  unread: false,
                  waitingSince: null,
                  id,
                  customer: { id, name, role: 'customer' },
                  company: 'New contact',
                  messages: [],
                  events: [],
                  subject,
                  review: false,
                  state: 'waiting_for_team',
                },
                ...all,
              ]);

              go('team');
              select(id);
              search('');
              filters.apply(emptyQuery());
              pick(new Set());
              toggle(false);
              create(false);
            }}
          >
            <label className="grid gap-2 text-sm">
              Customer name
              <Input name="name" required pattern=".*\S.*" maxLength={80} />
            </label>
            <label className="grid gap-2 text-sm">
              Subject
              <Input name="subject" required pattern=".*\S.*" maxLength={120} />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => create(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Start chat</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Inbox
        defaultDetailsOpen={view === 'crm' || view === 'saas'}
        selected={selected}
        onBack={() => select(null)}
        bar={
          <>
            <span className="bg-background text-muted-foreground rounded-md border px-2 py-1 text-xs font-medium">
              Demo
            </span>
            {row && (
              <Button
                size="icon"
                variant="ghost"
                title="Simulate incoming message"
                aria-label="Simulate incoming message"
                onClick={() => incoming()}
              >
                <MessageSquarePlus />
              </Button>
            )}
            {process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE !== 'true' && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Toggle theme"
                title={dark ? 'Light mode' : 'Dark mode'}
                onClick={() => {
                  theme(!dark);
                  document.documentElement.classList.toggle('dark', !dark);
                }}
              >
                {dark ? <Sun /> : <Moon />}
              </Button>
            )}
            <span
              role="status"
              className="order-last w-full text-xs empty:hidden"
            >
              {notice}
            </span>
          </>
        }
        sidebar={
          <InboxSidebar
            items={queues.map((q) => ({
              ...q,
              count: rows.filter(q.match).length,
            }))}
            active={queue}
            onSelect={(id) => {
              go(id);
              search('');
              pick(new Set());
              select(null);
            }}
            onNew={() => create(true)}
          />
        }
        list={
          <ConversationList
            items={visible}
            {...(visible.length < items.length && {
              page: {
                cursor: String(limit),
                load: (cursor) => show(Number(cursor) + 4),
              },
            })}
            renderRowActions={(ticket, { checked }) => {
              if (
                ticket.state === 'closed' ||
                (ticket.owner && ticket.owner !== 'me')
              )
                return null;

              const mine = ticket.owner === 'me';

              const title =
                (mine ? 'Unassign ' : 'Assign to me · ') + ticket.customer.name;

              return (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="me-1 min-h-10 min-w-9 self-center"
                  aria-label={title}
                  title={title}
                  disabled={checked}
                  onClick={() =>
                    edit(
                      { owner: mine ? null : 'me' },
                      mine ? 'Unassigned' : 'Assigned to me',
                      ticket,
                    )
                  }
                >
                  {mine ? <UserRoundMinus /> : <UserRound />}
                </Button>
              );
            }}
            title={active.id === 'team' ? 'Team inbox' : active.label}
            active={selected}
            onSelect={(id) => {
              select(id);

              update((all) =>
                all.map((r) => (r.id === id ? { ...r, unread: false } : r)),
              );
            }}
            search={{ value: query, onChange: search }}
            filters={<ActiveFilters filters={filters} inline />}
            tools={
              <div className="flex items-center">
                <FilterBuilder filters={filters} />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Oldest waiting first"
                  title={old ? 'Restore default order' : 'Oldest waiting first'}
                  className="aria-pressed:bg-muted"
                  aria-pressed={old}
                  onClick={() => order(!old)}
                >
                  <ArrowDownUp />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Select multiple"
                  title="Select multiple"
                  className="aria-pressed:bg-muted"
                  aria-pressed={bulk}
                  onClick={() => {
                    pick(new Set());
                    toggle(!bulk);
                  }}
                >
                  <ListChecks />
                </Button>
              </div>
            }
            {...(bulk && {
              bulk: {
                selected: checked,
                toggle: (id) => {
                  const next = new Set(checked);

                  if (next.has(id)) next.delete(id);
                  else next.add(id);

                  pick(next);
                },
                actions: (
                  <Button
                    size="sm"
                    disabled={!checked.size}
                    onClick={() => {
                      update((all) =>
                        all.map((r) =>
                          checked.has(r.id) ? { ...r, owner: 'me' } : r,
                        ),
                      );

                      pick(new Set());
                      toggle(false);
                    }}
                  >
                    Assign {checked.size} to me
                  </Button>
                ),
              },
            })}
            getItem={(r) => {
              const m = r.messages.at(-1);

              function rowIndicator() {
                if (r.review) {
                  return (
                    <span className="flex w-fit items-center gap-1 pt-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      <Sparkles size={12} />
                      Review draft
                    </span>
                  );
                }

                if (r.priority === 'High') {
                  return (
                    <span className="block pt-1 [&>span]:text-amber-800 dark:[&>span]:text-amber-300">
                      <SLAIndicator
                        now={Date.parse('2026-12-03T10:50Z')}
                        waitingSince={r.waitingSince}
                        deadline={Date.parse('2026-12-03T11:00Z')}
                      />
                    </span>
                  );
                }

                return null;
              }

              return {
                id: r.id,
                customer: r.customer,
                subject: r.subject,
                time: m?.at.slice(11, 16) ?? '',
                unread: r.unread,
                icon:
                  r.channel === 'Email' ? (
                    <Mail size={13} />
                  ) : (
                    <MessageCircle size={13} />
                  ),
                preview:
                  (m?.visibility === 'staff' ? 'Private · ' : '') +
                  (m?.parts.find((p) => p.type === 'text')?.text ??
                    m?.parts.find((p) => p.type === 'custom')?.fallback ??
                    (m ? 'Attachment' : 'Start the conversation')),
                indicator: rowIndicator(),
              };
            }}
          />
        }
        details={
          row && <Details key={row.id} row={row} edit={edit} view={view} />
        }
      >
        {(detailsButton) =>
          row && (
            <Active
              customerView={
                view === 'desk' &&
                row.channel === web.name && (
                  <CustomerView row={row} receive={incoming} files={files} />
                )
              }
              detailsButton={detailsButton}
              key={row.id}
              row={row}
              edit={edit}
              drafts={drafts}
              files={files}
              fault={fault}
              workspace={workspace}
            />
          )
        }
      </Inbox>
    </>
  );
}
