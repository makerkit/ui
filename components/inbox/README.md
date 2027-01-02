# Inbox

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and the message, attachment and conversation controls from `@kit/ui`. The reply composer uses Lexical through `@kit/editor`.

Use `@kit/inbox` for your team’s queue, `@kit/inbox/chat` for the customer widget and `@kit/inbox/conversation` for a discussion on a record. Your app supplies the messages and handles each action.

Try the full-page [support desk example](https://ui.makerkit.dev/screens/support). Reply to a customer, resolve the conversation and reopen it from Resolved.

## Install Inbox and Editor

Install the Editor and Inbox plugins together from the kit root. Omit Editor if the kit already includes it.

```sh
npx @makerkit/cli plugins add editor inbox
```

Check for editable source in `packages/ui/src/plugins/editor` and `packages/ui/src/plugins/inbox`. Use a client parent for callbacks.

Use a current MakerKit web kit with React 19, catalog lucide-react and Tailwind scanning `packages/*/src`. Use public `@kit/ui` exports for button, input, textarea, dialog, popover, message, message-scroller, bubble, attachment and marker. Check Editor's own requirements too. Kits missing these messaging primitives can use the model with their own presentation. A consuming app owns identity, loading, permissions, storage and effects.

## Show a discussion on a record

Pass only messages the viewer may read. Map the page once at the boundary. Preserve server order and reauthorize the underlying record on every request.

```tsx
'use client';
import {
  Conversation,
  ConversationHeader,
  ConversationThread,
  type Message,
} from '@kit/inbox/conversation';

export function Discussion({ rows }: { rows: Message[] }) {
  return (
    <div className="h-96">
      <Conversation header={<ConversationHeader title="Project discussion" />}>
        <ConversationThread messages={rows} />
      </Conversation>
    </div>
  );
}
```

Each message needs a stable id, `at` timestamp, `author` with id, role and name, explicit `visibility` of shared or staff, and a parts array. The default thread shows shared items. Pass `audience="staff"` only on a staff surface. Set `viewerId` for outgoing alignment. Use `locale` and `timeZone` for timestamps and date separators. Present system activities or audit history with Timeline. Use Notification Center where installed for recipient alerts.

## Add support to an existing SaaS workspace

Pass `empty` to `Inbox` to show a custom reader prompt when no conversation is selected. The separate `ConversationList` empty state handles queues with no items, including on narrow screens.

1. Resolve the authenticated account, actor, access revision and resource on the server. Authorize every participant and channel identity independently. A matching name, phone or email cannot establish identity.
2. Give `Inbox` a bounded height, a selected ID, an onBack callback and slots for `InboxSidebar`, `ConversationList`, an active `Conversation` and optionally `ConversationDetails`. Keep URL selection in your router. Invalidate selected records and drafts when permissions change. Render an explicit loading, denied or retry panel in the relevant slot. The component measures its container and collapses panels on small screens. Details start closed. Pass `defaultDetailsOpen` for account-heavy workflows. To put the details button in the header on wide layouts, pass a function as the Inbox child and use its details button argument in ConversationHeader.actions. On narrow screens the workspace provides it next to Back.
3. Pass the app's queue definitions and authoritative counts. Keep the search query, cursor, ordering and checked IDs above the list. Scope bulk actions by tenant, actor, selection and filters. Resolve and authorize selected records again inside the write. Arrow keys, Home and End move focus between rows. Enter opens one. Back restores focus to the selected row when available.
4. Compose `AssigneePicker` from @kit/entity-picker, `PropertyList` from @kit/properties and `ActivityTimeline` from @kit/timeline into the inspector. Use @kit/filters for authorized views. Install these separately if used. Only compile filters locally for complete lists. Link accounts, deals or bookings with application callbacks. Use SupportActions for optional operations. For merges, compare visibility, attachments and participants in an application dialog before requesting confirmation.
5. Supply one shared clock and calculated deadlines to SLAIndicator. Keep waitingSince separate from last activity. First response times come from the ticket. Compute holiday, pause and business-hour policies on your server.

Use `ConversationList.renderRowActions(record, { active, checked })` for Assign, Snooze or a menu. Each control sits beside the selection button. Use a button with an accessible name that includes the customer, and authorize mutations on the server. Keep `getItem().icon` and `indicator` noninteractive because they appear inside the selection button.

Start with a small, complete queue for one agent. Pass authorized rows from the staff loader. The list uses the ticket ID for selection. On a phone the agent opens a conversation and uses Back to return to the list.

```tsx
'use client';

import { useState, type ReactNode } from 'react';

import {
  Inbox,
  ConversationList,
  Conversation,
  ConversationHeader,
  ConversationThread,
  type ListItem,
  type Message,
} from '@kit/inbox';
import { createDrafts, type Drafts } from '@kit/inbox/composer';

type Ticket = ListItem & { messages: Message[] };

export function SupportQueue({
  tickets,
  agentId,
  compose,
}: {
  tickets: Ticket[];
  agentId: string;
  compose?: (ticket: Ticket, drafts: Drafts) => ReactNode;
}) {
  const [drafts] = useState(createDrafts);
  const [selected, select] = useState<string | null>(null);
  const ticket = tickets.find((item) => item.id === selected);

  return (
    <div className="h-[36rem]">
      <Inbox
        selected={ticket?.id ?? null}
        onBack={() => select(null)}
        list={
          <ConversationList
            title="Needs reply"
            items={tickets}
            getItem={(item) => item}
            active={ticket?.id ?? null}
            onSelect={select}
            empty="No conversations need a reply."
          />
        }
      >
        {ticket ? (
          <Conversation
            key={ticket.id}
            composer={compose?.(ticket, drafts)}
            header={<ConversationHeader title={ticket.subject} />}
          >
            <ConversationThread
              messages={ticket.messages}
              viewerId={agentId}
              audience="staff"
            />
          </Conversation>
        ) : (
          <p className="p-4">Select a conversation.</p>
        )}
      </Inbox>
    </div>
  );
}
```

Each row has an `id`, a `customer` actor, a `subject`, a text `preview`, a formatted `time` and the authorized `messages`. For a large queue, load only row summaries first. Fetch the selected thread by ID, cancel obsolete requests and refuse results for a different selection.

## Connect the composer

In **Shipping replies**, an SMS agent can see why a replacement template is unavailable while keeping the draft. Import `SavedReplies` from `@kit/inbox/composer` inside `editor.actions`. Pass `onInsert={actions.insertText}` and supply `getDisabled={(reply) => reply.id === 'replacement' && !verified ? 'Verify the address first.' : undefined}`. A reason replaces Insert and Replace for that template. Missing substitutions take precedence. Editing the template still depends on `onEdit`.

Set `trigger={<button type="button">Shipping templates</button>}` or pass a host PopoverTrigger render function. Forward its props and ref to one named button. The popover retains search, Escape and focus return. Supply only authorized templates and fields. Insertion rules apply to shortcuts. Recheck eligibility when sending a reply or authorizing a shipment.

`ConversationComposer.renderEmoji(actions, picker)` accepts the editor actions and built-in picker. Return a wrapper around `picker`, a replacement that calls `actions.insertText`, `undefined` for the default or `null` to omit it. For example, `renderEmoji={() => channel.id === 'SMS' ? null : undefined}` keeps the recorder, saved replies and recovery controls. Validate channel content independently on the server.

Pass a `compose` callback to `SupportQueue` from a client parent. The callback receives the selected ticket and the queue’s draft store. The editor remounts when you switch tickets, while the store keeps the text for each conversation.

The helper below builds that callback. Supply the signed-in session’s `tenantId`, `actorId` and `accessRevision`, a submit handler and a receipt lookup. Return `true` for a confirmed save, `false` for a confirmed failure and `null` while the outcome is unknown. A failed lookup leaves the draft locked until you check again.

```tsx
'use client';

import {
  ConversationComposer,
  type ComposerOptions,
  type Drafts,
} from '@kit/inbox/composer';
import type { Scope } from '@kit/inbox/model';

export function replyComposer(
  session: Omit<Scope, 'conversationId'>,
  submit: ComposerOptions['onSubmit'],
  check: (scope: Scope, requestId: string) => Promise<boolean | null>,
) {
  return (ticket: { id: string; customer: { id: string } }, drafts: Drafts) => {
    const scope = { ...session, conversationId: ticket.id };
    return (
      <ConversationComposer
        drafts={drafts}
        scope={scope}
        recipient={ticket.customer.id}
        mode="reply"
        channel={{ id: 'chat', name: 'Live chat', features: ['text'] }}
        onSubmit={submit}
        onCheck={async (id, key) => {
          const saved = await check(scope, id).catch(() => null);
          if (saved !== null) drafts.reconcile(key, id, saved);
        }}
      />
    );
  };
}
```

Set `compose={replyComposer(session, submit, check)}` on `SupportQueue`. Use the same actor ID for `agentId` and `session.actorId`. The submit handler receives the captured scope, message value, request ID and abort signal. Return normally after a confirmed save, throw for a definite refusal and return `'unknown'` if a network failure leaves the outcome uncertain.

Mount the draft store above navigation, once per access session. Unmount the session on logout or revocation and clear the store. Include every recipient and sender identity in a stable recipient key. Keep reply mode, channel, parent ID and any email envelope controlled. A note must use its own staff channel and recipient. Check visibility server-side before accepting a reply reference. Set the editor keyboard option to message for Enter-to-send, multiline for Ctrl or Command + Enter. Shift + Enter inserts a line break. Editor handles IME, mention and command selection.

The submission carries a Lexical document, derived text, mentions and references. Keep validated JSON in an application table and pass only `stackBody(value)` to a Stack text command. For media-only posts choose a meaningful text representation explicitly. Resolve every attachment and mention in the same authorized scope. Use Editor's attachment upload, signal, progress, abandon and retry behavior. Set channel limits, content types and file count. Keep a conservative server policy even when a toolbar action is hidden. Make processing status and failed authorization visible with MessageAttachment or a custom renderer. Return only short-lived URLs for validated media. Expiration should trigger a new authorized lookup. Serve untrusted downloads as attachments on an isolated origin.

Unchanged retries reuse the request ID. Confirmation preserves any text entered while attachments were uploading. Never infer absence from a filtered page. Keep a durable request ledger server-side for reloads. Capture ticket and conversation revisions before starting a write. Show conflicts, preserve edits and require new intent before applying changed content.

Return your lookup promise from `onCheck` so every mounted view of the draft shares one in-flight check. Call `drafts.reconcile(key, id, true)` for confirmed delivery or pass `false` only when the server has ruled it out. A negative lookup cannot unlock an active retry. A rejected lookup leaves the draft locked and offers another check. Setting `channel.unavailable` pauses composition while keeping receipt lookup available to authorized readers. Remove `onCheck` if receipt access is withdrawn and retire the session on revocation. Try **Lost acknowledgement**, **Offline** and **Channel paused** in the failure example.

## Build a shared inbox with Stack

[Run the staff and customer example](https://makerkit.dev/docs/stack/shared-inbox/react) to test the two audiences in a local database. It also shows how to map Stack messages to React props.

Open one ticket per support record using your tenant's Shared Inbox client. For example, given authorized server clients and IDs, the following is the write boundary.

```ts
import type { ConversationsClient } from '@makerkit/conversations';
import type { SharedInboxClient } from '@makerkit/shared-inbox';

export async function respond(
  queue: SharedInboxClient,
  history: ConversationsClient,
  actor: { conversationId: string; actorId: string },
  key: string,
  body: string,
  expectedRevision: number,
  conversationRevision: number,
) {
  const result = await queue.execute({
    ...actor,
    key,
    type: 'reply',
    body,
    expectedRevision,
    conversationRevision,
  });
  return {
    result,
    ticket: await queue.get(actor),
    page: await history.page(actor),
  };
}
```

Use `queue.open(actor, { type: "case", id })` then `execute` with receive for verified inbound messages. Use note for private content. Use assign, handoff, resume_automation and close for operations. A new receive reopens a closed ticket. Route all managed writes through the queue. For standalone discussions only, use Conversations create and append directly. A ticket has its own revision. A private note also advances the canonical conversation revision.

List by waiting_for_team, waiting_for_customer or closed. Pass assigneeId, pendingReview and order as needed. Never concatenate partial pages into an authoritative aggregate. The Conversations page method reads oldest first. Pass the next cursor through `next` in ConversationThread. Only use `previousWindow` with an explicit application query. The host scroller maintains the prepend position, follows the end and offers a jump control. Bound retained windows for large histories.

Treat applied and duplicate as recorded results and refresh current state. A duplicate may return an older revision. On stale, review fresh data. On key_conflict, investigate altered input. On invalid_parent, remove or reauthorize the quote. On closed, refresh before replying. On draft_decided, fetch the decision. On route_conflict, quarantine the event. Treat a denied or missing resource as unavailable.

## Add a customer widget

```tsx
'use client';
import { useState } from 'react';

import { ChatWidget, ChatConversation } from '@kit/inbox/chat';
import type { Message } from '@kit/inbox/model';

export function Help({ messages }: { messages: Message[] }) {
  const [open, setOpen] = useState(false);
  return (
    <ChatWidget title="Support" open={open} onOpenChange={setOpen}>
      <ChatConversation messages={messages} />
    </ChatWidget>
  );
}
```

Use floating, embedded or page mode. Render ChatHome and ChatConversationList for returning customers. Use the availability slot on ChatHome to show staffed hours or an estimated response time next to the greeting. Put a scoped reply composer in the composer slot. Key the tree by verified visitor session. Use PreChatForm to collect a topic and apply Stack Forms through a server endpoint. Offline, offer an asynchronous request and state the next staffed hours. Present FeedbackRequest after resolution and persist a single rating with a stable request key. Keep the launcher and messages in a participant-only tree. Never send staff payloads to the browser, search, logs, exported transcripts, customer notifications, translation providers or AI context. Display filters provide defense in depth.

## Customize a channel and message

Use `renderPart(part, content, context)` on ConversationThread or ChatConversation to format text, link to an article or replace choices inside the existing message bubble. The callback runs after duplicate resolution and audience filtering. `content` includes any existing attachment or custom renderer. Return `undefined` for that content or `null` to omit the part. The thread keeps reply references, time, delivery status and scroll position.

`context` includes the message and part index. Use `context.href` for a validated link or article destination. It is absent for unsafe URLs. Only actionable choices receive `context.choose(id)`. Call it with an offered option ID from the current render. Reauthorize the action on the server. The bilingual support example demonstrates billing choices and an independent French draft. ConversationComposer also forwards `editor.renderSuggestion` for custom mention rows.

### Localize and brand the widget

Set `translate(label, count?)` on each `ChatWidget` or `Inbox`. Child chat controls, threads and composers inherit it, including accessible names and status messages. Standalone `ChatConversation`, `ConversationThread`, `ChatLauncher` and `ConversationComposer` also take `translate`. Use `editor.translate` for separate Lexical copy. Supply localized names, provider messages, titles and body text in the app. Set `locale` and `timeZone` on the thread for dates. Return translated text with counts substituted, preserving named placeholders such as `{name}` and `{total}`.

For floating widgets, `trigger` forwards the host DialogTrigger `render` prop. Pass a host Button element with your styles, or a function that spreads all supplied props, including its ref, onto a single native button. Keep the children for a localized label and unread count. Supply your own accessible name if replacing them. Omit the trigger for the fixed launcher or use `null` for an externally controlled dialog. Keep a focus destination when providing an external control.

```tsx
'use client';
import { useState } from 'react';

import {
  ChatWidget,
  ChatConversation,
  type InboxTranslate,
} from '@kit/inbox/chat';
import { Button } from '@kit/ui/button';

const translate: InboxTranslate = (label, count) => {
  if (label === 'Chat with us') return 'Écrire à l’équipe';
  if (label === '{count} unread')
    return count === 1 ? '1 non lu' : String(count) + ' non lus';
  if (label === 'Customer support') return 'Assistance clientèle';
  if (label === 'Close chat') return 'Fermer la discussion';
  if (label === 'No messages yet') return 'Aucun message';
  return label.replace('{count}', String(count));
};
export function HelpDesk() {
  const [open, show] = useState(false);
  return (
    <ChatWidget
      open={open}
      lang="fr"
      onOpenChange={show}
      title="Aide"
      translate={translate}
      trigger={<Button variant="outline" />}
      className="border"
    >
      <ChatConversation messages={[]} locale="fr-FR" timeZone="Europe/Paris" />
    </ChatWidget>
  );
}
```

The `className` prop adds styles to the Inbox root or the open ChatWidget panel, including its portal. Use the host primary and foreground theme tokens and target `data-slot` values `chat-launcher`, `chat-widget`, `chat-header`, `conversation-message`, `conversation-composer`, `inbox`, `inbox-list`, `inbox-conversation` and `inbox-details` for more specific styles.

### Add a custom card

```tsx
import { ConversationThread } from '@kit/inbox/conversation';
import type { Channel, Message } from '@kit/inbox/model';

const partner: Channel = {
  id: 'partner',
  name: 'Partner portal',
  features: ['text', 'references'],
  maxLength: 500,
};
type Card = { kind: 'appointment'; label: string; bookingId: string };
export function Schedule({ rows }: { rows: Message<Card>[] }) {
  return (
    <ConversationThread
      messages={rows}
      renderCustom={(card) => <strong>{card.label}</strong>}
    />
  );
}
```

Use a custom part with value and a safe fallback. Mix text, file references, links, choices and custom cards in one message. Use `@kit/editor/render` for validated rich content. Authorize every action from an inline form or choice. Map channel capabilities from the provider contract. The application supplies unavailable reasons, template variables and delivery policies. SavedReplies substitutes literal field tokens and reports missing values. Pass Editor's insertText callback. For replacement preserve the current draft until the operator confirms.

## Assist, review and escalate

- Use AIAssistantPanel with application operations and an async iterable of text deltas. Capture scope and revision. Stop on abort. Keep partial output outside history. StreamingText announces status separately from tokens. Resolve disconnects by looking up the confirmed message, then match its ID to the pending projection. Use ToolActivity for sanitized observable results, KnowledgeSources for authorized citations and ConversationSummary with its source revision. Never expose raw provider traces.
- On the server capture ticket revision and publicContext revision before invoking the provider. Only send approved shared fields. Store a proposal via propose and list pendingDrafts in staff UI. Display ReplyReview outside the transcript. Approve with an optional edited body or reject with no delivery. Deny self-review server-side. After an uncertain decision, supply onRefresh to fetch an authoritative snapshot. Replace the displayed proposal if it was decided, and reject the refresh promise if verification fails. For stale drafts, preserve edits, show new messages and require explicit rereview. Reject and repropose atomically under a new key with the actual editor as author. Require another reviewer. Use bindReplyApprovals if a formal workflow is needed.
- For autonomous bots, lock conversation then ticket via the transaction client's lockForWrite, check automationPaused and execute with the captured revisions in that same transaction. The lock skips authorization. Resolve identity beforehand and retain SDK authorization on execute. Handoff sets waiting_for_team and pauses automation. Cancel transient UI locally. Keep private reasons in notes. Acknowledge to customers only with a separate shared message. Resume explicitly.
- Translate message content only on request through an authorized adapter. Key Translation by scope, message revision and target language. Preserve the original and insert translations as editable drafts. Use the per-instance translator for widget copy and localize provider messages separately.

## Voice, calls and transcripts

Load `@kit/inbox/voice` lazily. Mount VoiceRecorder with a scope string, maxSeconds, maxBytes and send callback. Microphone access requires a user action and a secure context. In send, upload the Blob with the supplied request ID, AbortSignal and progress function. Verify size and media type, associate an authorized file ID, then append a message via your application. Revoke previews and stop capture on scope change. Use a separate upload and delivery status.

Use VoiceMessage with AudioPlayer for authorized audio. The player defers loading until play. Supply measured peaks only. Feed corrected interim and final segments to LiveTranscript with stable IDs and increasing revisions. Bind seek to AudioPlayer seekTo and onTime to transcript current. Remove redacted data before returning it. Store staff transcripts with the optional Conversations metadata migration and store flag. Patching metadata leaves conversation revision unchanged. Invalidate message caches separately. Provide an independently authorized representation for customer transcripts.

Bind CallCard and CallControls to a provider snapshot. Pass callbacks for available actions only. Answer requests a connection. Wait for a provider event before setting active. Show live recording and transcription flags and respect local consent, retention and export policies. Use a compact bar, incoming overlay or history card with an accessible expanded workspace.

## Receive email and recover delivery

Verify webhook signature, source mailbox, recipient and sender identity before parsing. Limit payload sizes and strip unsafe HTML. Match normalized references with resolveEmailThread and an authorized tenant lookup. Quarantine ambiguous threads. Persist mailbox and provider event ID with receive for deduplication. Preserve Message-ID and reply routes in your app. Render EmailMessage as text. Keep BCC and alternate sender identities on authorized surfaces. Use a separate isolated sanitizer if HTML is indispensable. Do not load tracking images.

For external messaging, store an outbox job in enqueueReply using its transaction. One worker owns the send. Queue persistence and provider acceptance are different. Use delivery and reportDelivery with the exact observed revision. The tested SDK exposes queued, sent, failed and unknown. Sent is terminal. Keep provider receipt IDs, attempts, retryability and delivered/read precedence in your worker if absent from your SDK. Offer retry only on confirmed retryable failures. Reconcile unknown results by provider ID before any resend. Use independent outbound jobs for reminders and recipient notifications for internal alerts.

## Realtime and testing

Use subscribeScoped with an application subscription returning an unsubscribe function. Provide a contiguous sequence per authorized scope. On gaps refetch and restart from a fresh checkpoint. Drop old events on scope change. Use mergePage for ordered replay of versioned records. For message pages, use mergeMessages to preserve the latest message and delivery revisions independently. Keep one authorized scope per merge. Use project to reconcile optimistic requests or streams. Expire typing indicators. Keep one shared clock for queue deadlines. Verify keyboard navigation, IME, focus restoration, reduced motion, touch controls, contrast and assistive technology on your own host.

Provider calls, delivery, recording policies and business actions remain application responsibilities.

## Create a request from Stack Forms

Publish a versioned form with a contact field, topic choice and a bounded public question. Enforce origin, size, rate and schema checks with Public Intake before passing the accepted body to Forms. Resolve tenant and collector server-side. Use a stable submission key for an unchanged retry. Validate visitor ownership before returning a ticket link. The browser must never be able to select an arbitrary collector.

Inside the acceptance policy, use the transaction supplied by Forms. Open a support ticket with the submission ID as the resource ID. Execute receive with the public question and a key derived from that ID. Execute assign with the revision returned by receive. Throw on any unsuccessful write so the entire acceptance rolls back. Keep email and private answers on the submission. Queue acknowledgements only once after successful routing. Re-read the participant page on replay. Use a separate survey form bound to the resolved ticket for structured feedback.

## Record a reply in a composer

Add audio to the channel features and pass a lazy recording control as the composer's `recorder` prop. The composer hides the control during an uncertain send or while quoting a message. Use a popover for text channels. For audio-only channels the same slot is available without the text editor.

```tsx
'use client';
import { VoiceRecorder, type RecorderProps } from '@kit/inbox/voice';

export function RecordReply({
  scope,
  send,
}: Pick<RecorderProps, 'scope' | 'send'>) {
  return (
    <VoiceRecorder
      scope={scope}
      maxSeconds={90}
      maxBytes={5000000}
      send={send}
    />
  );
}
```

Use the full draft key for scope. In send, pass the supplied signal through upload and return a promise covering persistence. Deduplicate the request on the server. Reconcile an uncertain save before replaying the same key. Render the returned file ID through the thread's renderAttachment callback. Resolve a fresh authorized URL and pass it to AudioPlayer. A recording for an internal note inherits staff visibility.

## API reference

| Component              | Entry point               | Props and callbacks                                                                                                                                                                      |
| ---------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Inbox`                | `@kit/inbox`              | Pass a list, the selected ticket ID or null, and `onBack`. Render the conversation as children.                                                                                          |
| `ConversationThread`   | `@kit/inbox/conversation` | Supply `messages` in display order. Set `viewerId` for outgoing messages. Use `audience="staff"` only after authorizing staff access.                                                    |
| `ConversationComposer` | `@kit/inbox/composer`     | Scope `drafts` by conversation, mode, channel and recipient. Persist each submission in `onSubmit`.                                                                                      |
| `ReplyReview`          | `@kit/inbox/ai`           | Pass the draft, reviewer ID, scope, conversation revision and ticket revision. Return `applied`, `stale` or `unavailable` from `onDecision`. Recheck reviewer eligibility on the server. |
| `ChatConversation`     | `@kit/inbox/chat`         | Pass only messages and attachments authorized for the current customer.                                                                                                                  |
