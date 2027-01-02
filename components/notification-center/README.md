# Notification Center

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and the Popover, Sheet and Switch controls from `@kit/ui`. Lucide (`lucide-react`) supplies the icons. Your app supplies notifications and saves preferences.

Use this package for a recipient’s inbox and topic preferences. Use Timeline for record history and Editor Composer for replies. Your application owns identity, data, navigation, delivery and authorization.

Try the full-page [growth dashboard example](https://ui.makerkit.dev/screens/analytics). Open the bell and follow the report notification to the daily breakdown.

## Install and add a bell

Run `npx @makerkit/cli plugins add notification-center` from the kit root. Check that `packages/ui/src/plugins/notification-center` contains the editable source and Tailwind scans workspace sources. The package uses React 19 peers, catalog Lucide and public host UI components. Keep your existing notification service.

```tsx
'use client';
import { NotificationCenter, type Notice } from '@kit/notification-center';

export function HeaderInbox(props: {
  scopeKey: string;
  items: readonly Notice[];
  unread: number | null;
  now: string;
}) {
  return (
    <NotificationCenter
      variant="compact"
      scopeKey={props.scopeKey}
      items={props.items}
      count={props.unread}
      now={props.now}
    />
  );
}
```

Pass a bounded page and an independent unread count. Opening the bell does not write receipts. Once started, a read or page request survives dismissal and a switch between the sheet and popover while the same center stays mounted. The popover becomes a full-height sheet below 48rem. Set `overlay.responsive` to `false` to keep the compact popover at all widths. Use `open` and `onOpenChange` together for controlled presentation or omit both. The compact `overlay.trigger` and standalone `trigger` take an element or a Base UI function such as `(props, state) => <button {...props} type="button">{state.open ? 'Close alerts' : 'Open alerts'}</button>`. Forward the full props and ref to one focusable button. Use `onPreferences` and `overlay.onViewAll` for navigation. They close the overlay first. Route to settings or wait for dismissal before opening another modal.

Set `scopeKey` to a stable identity for the tenant, actor, recipient and access revision. Key your owning client and query cache the same way. Immediately remove stale data when access changes. Never accept this key as server authorization.

## From a bell to an inbox

Use `variant="page"` for a page heading or omit the variant for a section. This controlled client accepts a first page and a scoped application adapter. Mount with `key={scopeKey}`. Refresh after every confirmed receipt, including an already-read result. This simple recipe returns to the first page after a write.

```tsx
'use client';
import { useRef, useState } from 'react';

import {
  NotificationCenter,
  appendPage,
  type Notice,
  type Page,
  type RequestContext,
  type Snapshot,
} from '@kit/notification-center';

type Api = {
  first: (signal: AbortSignal) => Promise<Snapshot<Notice>>;
  older: (cursor: string, signal: AbortSignal) => Promise<Page<Notice>>;
  markRead: (id: string, request: RequestContext) => Promise<void>;
};

export function Inbox({
  initial,
  api,
  now,
}: {
  initial: Snapshot<Notice>;
  api: Api;
  now: string;
}) {
  const [view, set] = useState(initial);
  const revision = useRef(initial.revision);
  async function refresh({ signal }: RequestContext) {
    const ticket = ++revision.current;
    const next = await api.first(signal);
    if (
      signal.aborted ||
      ticket !== revision.current ||
      next.scopeKey !== initial.scopeKey
    )
      throw Error('Stale response');
    set({ ...next, revision: ticket });
  }
  return (
    <NotificationCenter
      variant="page"
      scopeKey={view.scopeKey}
      items={view.items}
      count={view.unread}
      now={now}
      groupByDate
      read={{
        async write(item, request) {
          await api.markRead(item.id, request);
          await refresh(request);
          return 'confirmed';
        },
        refresh,
      }}
      pagination={{
        cursor: view.nextCursor,
        revision: view.revision,
        load: (cursor, request) => api.older(cursor, request.signal),
        onPage: (page, cursor) =>
          set((current) =>
            appendPage(
              current,
              { scopeKey: view.scopeKey, revision: view.revision, cursor },
              page,
            ),
          ),
      }}
    />
  );
}
```

The revision in this example is an application request generation. Stack does not issue snapshot revisions. If your application has monotonic server revisions, use `reconcileInbox` to reject older snapshots within the same scope. Never merge different scopes. Forward opaque cursors unchanged and invalidate pagination on query changes. A failed continuation keeps loaded rows and offers Retry. `pagination.infinite` adds an intersection observer with the same button fallback.

Supply `loading`, `failed`, `onRetry` and `empty` for first-page state. Use `toolbar` for search and topic controls only when supported. Filter a complete local collection before slicing, or apply authorized server predicates before counts and pagination. Treat selected IDs, loaded IDs and all matching records as separate operations. Resolve all-matching queries and exclusions again on the server. The package never loops through a partial page to simulate mark-all.

## Connect Stack Notifications

Use these imports in server code only. Apply the SDK migrations once through your deployment process. With a trusted server-resolved session and authorized database executor, this adapter supports native pages, counts, receipts and delivery inspection.

```ts
import { createNotifications } from '@makerkit/notifications';
import { postgresNotificationsStore } from '@makerkit/notifications/postgres';
import type { SqlExecutor } from '@makerkit/stack-kit/sql';

export function recipient(db: SqlExecutor, tenant: string, actor: string) {
  const service = createNotifications({
    store: postgresNotificationsStore(db),
  });
  const inbox = service.forTenant(tenant).forRecipient(actor);
  return {
    page: (cursor: string | null) => inbox.inbox({ limit: 20, cursor }),
    count: () => inbox.unreadCount(),
    read: (id: string) => inbox.markRead(id),
    topic: (id: string) => inbox.preferences(id),
    delivery: (id: string) => inbox.deliveryStatus(id),
  };
}
```

Resolve membership before each operation, lock it in the write transaction and recheck the requested capability. Validate request sizes, IDs and topic permissions. Scope delivery inspection separately. Treat NOT_FOUND as unavailable and refresh. Keep provider details out of the payload. The notification never grants access to its destination. Resolve a trusted internal route or reopen the authorized record by ID. Avoid rendering client-provided links or HTML.

Publish from the business transaction with `service.forTenant(tenant).inTransaction(tx).publish({ recipientId, key, topic, title, body, defaults })`. Resolve eligible recipients in that transaction. Keep the key and content stable across retries. Reusing a key with changed content conflicts. For Forms, bind an acceptance policy to the published form. In `accept({ tenantId, submission, tx })`, publish with that transaction, use a key derived from `submission.ref.id`, and persist the notification-to-submission mapping privately. Send generic copy. Before calling `getSubmissionForReview`, recheck reviewer permission for the mapped form and tenant. Run the email worker outside the transaction with an application sender.

## Topic preferences

Supply the topic catalog and channel labels. A null Stack override inherits both publication defaults. Spread an SDK override into a plain record when adapting it. The following example supports a single topic and uses explicit saves.

```tsx
'use client';
import {
  NotificationPreferences,
  type Writer,
  type PreferenceChange,
} from '@kit/notification-center';

export function Settings({
  scopeKey,
  override,
  save,
}: {
  scopeKey: string;
  override: { inbox: boolean; email: boolean } | null;
  save: Writer<readonly PreferenceChange[]>;
}) {
  return (
    <NotificationPreferences
      scopeKey={scopeKey}
      channels={[
        { id: 'inbox', label: 'Inbox' },
        { id: 'email', label: 'Email' },
      ]}
      topics={[
        {
          id: 'contact',
          label: 'Form submissions',
          category: 'Workspace',
          description: 'New enquiries awaiting review',
          defaults: { inbox: true, email: true },
          preferences: override,
        },
      ]}
      save={save}
    />
  );
}
```

Pass `mode="immediate"` for per-edit saves. On failure, retry or discard the edit before changing another switch. The explicit form lets users revise a rejected draft. Removing a channel, topic or grant blocks a stale draft. Use `reviewPreferences(topics, changes, channels)` to check a draft against the current catalog. The compact matrix switches to labeled rows in narrow containers or with more than three channels.

For a settings page with one Save button, render `NotificationPreferenceFields` inside the account form. Own the draft as `readonly PreferenceChange[]` in the parent, keyed by scope. Pass `value={draft}`, `onChange={setDraft}`, `topics`, `channels` and `status={writes.state('account')}` from one `useNotificationWrites(scopeKey)`. The second argument to `onChange` is `'edit'`, `'discard'` or `'rebase'`. A rebase removes changes already acknowledged in the latest props. The fieldset supplies switches, lock reasons, status messages and Discard. Place account actions outside or use its footer children. Style the fieldset with an additive `className` or `data-slot="notification-preference-fields"`.

At submit, call `reviewPreferences(topics, draft, channels)` again. Block a `null` review until the conflict is discarded. Send only the returned edits alongside account changes and the captured revision. Handle pending, failed and uncertain outcomes in the form owner, preserve rejected edits and refresh uncertain operations by request ID. Disable conflicting actions during recovery. Clear the draft on confirmed save or deliberate reset. The **Account settings** example demonstrates one form, a rejected write and a newly locked channel after a stale revision.

The fieldset keeps your footer and recovery messages available even if no topics or channels remain. In **Account settings**, choose **Hide topics** to exercise a display-name-only save. Choose **Lose save confirmation**, edit the name again and check the earlier save. The second name still requires an explicit save.

Set `locked: { email: 'Required by your organization' }` to explain policy. Enforce policy on the server too. Saves receive only edits with topic, channel, before and enabled.

Serialize writers using the same membership or preference lock, including when no override exists. Re-read the override under lock, apply allowed edits to current values and persist the complete pair with `setPreferences`. Never replace unrelated channels with defaults. Update parent props before confirming. Stack has no reset-to-inherited operation. Additional channels require application persistence.

Both preference components accept `layout="stacked"` for full-width controls or `layout="grid"` to keep columns at wide sizes. The default `auto` layout stacks more than three channels. Use `renderChannel({ topic, channel, checked, changed, pending, reason, change }, toggle)` to customize an available cell. Return `toggle` to wrap the switch, `undefined` for the default or `null` for an empty cell. Style the replacement wrapper with `data-slot="notification-preference-channel"`.

Disable your control when `change` is absent. A lock, pending write, uncertain result, invalid draft or read-only fieldset blocks further edits. Call the current `change(nextBoolean)` on interaction and keep saving and recovery on the existing owner. A retained callback expires on the next render. In **Notification preferences**, try **Test conditions → Use channel buttons** after editing a switch. The new controls keep the same draft. Locked cells retain their switches and reasons.

## Rows, groups and actions

The **Claim alerts** example combines carrier updates, supervisor escalations and approval receipts. Set `readOnActivate` and pass `readPolicy={(item) => item.topic === 'approval' ? 'external' : item.topic === 'escalation' ? 'manual' : undefined}` to `NotificationCenter`, `NotificationList` or `useNotificationCenter`.

Return `'manual'` for an explicit read action, `'onActivate'` to also count opening the notice, or `undefined` to inherit `readOnActivate`. These use the same writer, pending state and recovery. Return `'external'` when only a separate workflow can confirm receipt. Those notices keep their unread indicator and can still open, but neither activation nor the manual callback writes a receipt. Custom rows get no `onMarkRead` for them. The hook exposes `canMarkRead(item)` and checks the latest policy before writing. Update the authoritative items and count after workflow confirmation. Recheck permissions on the server.

Use `renderItem(item, defaultRow, context)` for a custom row. Return `defaultRow` for the built-in row. As with the two-argument renderer, returning `undefined` or `null` hides the content. Filtering, access checks and unread totals stay with the application. The typed `NotificationRowContext` has optional `onActivate`, `onMarkRead` and `state`. A row marked unavailable has no activation action. Only unread rows with a receipt writer get `onMarkRead`. Disable that button during `pending`, label it Retry for `failed` and Refresh for `uncertain`. The same callback reconciles the original request before another write. Avoid creating a second center hook inside your row.

Add `className` to style the center section or the compact overlay panel. The list and standard rows expose `data-slot="notification-list"` and `data-slot="notification-item"`. Compact triggers still use `overlay.trigger`.

Map application rows to the six native fields and retain typed domain data on the same object. Use a discriminated union for different event types. Return `leading`, `content`, `context`, `actions`, `unavailable` or a menu of named callbacks from `slots(item)`. These are siblings of the title button. Keep trusted rich content in a separate slot. Set `onActivate` to open an authorized destination. Only opt into `readOnActivate` if activation itself counts as reading. For sensitive destinations await the authorization result before marking read separately.

Use `renderItem(item, defaultRow)` to replace a server group summary with `NotificationGroup` and a nested `NotificationList`. Pass authoritative count and unread totals, optional avatars and actions. String summaries label the disclosure directly. Custom nodes and avatars render beside the button so their own actions remain accessible. Keep children distinct from the parent group. Marking children read does not update unloaded records. Supply `expanded` with `onExpandedChange` to control expansion. Archive, mark unread, snooze, group writes, filters, bulk operations, approval decisions, push, quiet hours and digest settings all require application capabilities.

## Recovery and live updates

`useNotificationCenter` exposes visible items, open state, selection, activation, per-item receipt state and pagination. `useNotificationWrites` coordinates other actions by stable key. Each writer receives an abort signal and request ID. The same failed operation retains its request ID. If a key can represent different commands, pass a stable payload identity as the fourth argument to `run(key, value, writer, identity)`. Commit cache changes only while the request still belongs to the active scope and generation.

If a request is uncertain and the next call for its key has a different identity, `run` checks only the original request. Even after successful reconciliation it returns `false` for the new payload. Keep those edits until the user submits them separately. A confirmed refresh returns `true` only for the matching identity.

Return `confirmed` after updating authoritative props, `rejected` on known refusal or `unknown` on lost acknowledgement. A thrown error also triggers `refresh`. On refresh, update the scoped snapshot and return `'confirmed'` when the server verifies this operation. A void return leaves an unacknowledged edit available to retry. The center also clears receipt errors when authoritative items arrive marked read. Throw if the state remains unknown. The Refresh button then repeats reconciliation with the original request ID before allowing another write. Pending styling never decrements the count or restores an old collection.

Poll only `unreadCount()` at intervals of at least 60 seconds per visible tab. Use one owner, pause on visibility changes, serialize requests and refresh after actions. Clean up subscriptions and abort requests on scope change. For application realtime, deduplicate by ID with `mergeNotices` and buffer new items separately. Pass `incoming={{count, reveal}}` to let readers reveal them deliberately. Keep the newest authoritative copy first when merging. Never infer deletions from a partial page.

Use `NotificationToast` with one new event, scopeKey and a `show` callback that invokes the existing host toaster and returns its dismiss function. Forward only live events. The bridge suppresses repeated IDs in a bounded 256-event window, coalesces bursts and honors `visible` and `inboxOpen`. Never replay history as toasts. Dismissal does not touch inbox data.

## Accessibility and localization

Use `translate(label, count)` for interface messages and pluralization, localized domain text for titles and descriptions, and a shared SSR/client `now` instant. Set `locale`, `timeZone` and `weekStartsOn` (Sunday 0, default Monday 1). Update `now` from a shared application clock. Without it, mounted lists refresh relative time once per minute. Dates use Intl with UTC and English defaults. Rows preserve server order and announce unread state, exact time on focus, pending and failed writes. Buttons and menus remain available without hover. Keep names meaningful in custom slots, check keyboard and touch operation and verify contrast with your theme.

## API map

| Export                                                                           | Responsibility                                                                                                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| NotificationCenter                                                               | Compact navigation, page or embedded panel with optional action and toolbar slots                                               |
| NotificationBell, NotificationBadge                                              | Numeric or dot indicators, maximum, zero, loading and unavailable counts. Use null for unavailable and 'loading' while fetching |
| NotificationPopover, NotificationSheet                                           | Controlled or local host overlays and custom triggers                                                                           |
| NotificationList, NotificationItem, NotificationGroup                            | Ordered rows, date headings, compact or comfortable density, pagination and expandable summaries                                |
| NotificationPreferences, NotificationPreferenceFields, NotificationChannelToggle | Standalone form, controlled settings fieldset and accessible switches                                                           |
| NotificationDeliveryStatus                                                       | Email state, optional attempt details, safe description and authorized retry callback. Sent does not establish a read receipt   |
| NotificationToast                                                                | Adapter for the application toaster                                                                                             |
| useNotificationCenter, useNotificationWrites                                     | Local interaction state and request coordination                                                                                |
| @kit/notification-center/model                                                   | Pure types, deduplication, count labels, pagination, date formatting and preference edits                                       |

Keep the client entry behind a React client boundary. Review customer changes against their saved base before updates. Preserve local deletions and missing bases for manual review.
