# Notification Center workflows

Start with the [installation and client recipes](../components/notification-center/README.md). The private item owns only `packages/notification-center`. Keep app data, routes, policy checks, workers and the SDK on the application side. Use the existing shared host as an explorer. No application-specific notification package needs to change.

## Try the interactions

Open [Notification bell](http://localhost:3100/#/notification-center/notification%20bell). Tab into a timestamp, inspect the exact time and mark a single row read. Use View all notifications to open the full inbox story. Each story owns an independent local fixture and resets on navigation. Open AI prompt to edit or copy the app-specific integration instructions.

| Story                    | What to try                                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full notification inbox  | Expand Acme discussion, filter by topic, search, select Unread and open Mark as read. Compare selected, loaded and all matching scopes. The fixture has the complete dataset. Choose Simulate page failure in a row menu before loading more.            |
| CRM notifications        | Open the Acme mention, inspect Properties and Timeline, then reply with Composer. The app owns the deal and thread.                                                                                                                                      |
| Stack Forms              | Submit a fictional address, inspect the separate reviewer view and mark the notification read. Revoke and restore review access. Turn off email for Form submissions, wait for Saved and submit again. Inspect the suppressed email and new inbox entry. |
| Approval requests        | Try the three purchases to see pending, confirmed, denied and stale decisions.                                                                                                                                                                           |
| Imports and exports      | Inspect Importer history, download the small sample and compare expired and failed jobs.                                                                                                                                                                 |
| Booking notifications    | Open an appointment to inspect Calendar Agenda. A cancelled event has no active destination.                                                                                                                                                             |
| Notification preferences | Use Test conditions to reject a save, lose an acknowledgement or remove email during an edit. Retry, refresh or discard as appropriate.                                                                                                                  |
| Realtime updates         | Send a notification twice, reconnect and open the inbox. New updates wait for intentional reveal. Dismissing the host toast leaves the alert intact.                                                                                                     |
| Delivery status          | Advance a simulated worker and inspect all five email states in Data Table.                                                                                                                                                                              |
| Failure and recovery     | Retry the initial page and a failed receipt. Lose an acknowledgement. Try automatic loading, switch workspaces during pagination or revoke access.                                                                                                       |

These are browser fixtures. No story publishes real messages, accepts external form data, or connects to an SDK service.

Review the [desktop inbox](notification-center/inbox.png), [mobile sheet](notification-center/mobile.png) and [preferences matrix](notification-center/preferences.png) captured in the shared explorer.

## Run the real Forms and Notifications workflow

From this workspace, use the existing built Stack checkout and generated host types.

```sh
node tools/notification-stack.mjs
```

The runner compiles the README examples and [server fixture](../examples/notification-center/stack.mts) against the checkout’s exported declarations. It resolves the SDKs from `../stack` or `STACK_ROOT`. The fixture applies both schemas to one in-memory PGlite database and closes it in a finally block. The fake sender records only generic notification text. No external email provider runs.

1. The host creates the Notifications service and an authorized reviewer directory. A published contact definition binds an acceptance policy before the collector submits. Validation, replay checks and finalization belong to Forms.
2. During acceptance the policy selects authorized reviewers under lock. It binds Notifications to the policy’s SQL executor and publishes a stable event key per submission. A private link table maps inbox IDs to submissions. No answers appear in the public notification.
3. An outer transaction deliberately rolls back after observing the pending inbox write. The fixture verifies no committed submission, inbox entry or email job, then retries with the same command key. Replaying a committed command leaves one review and one alert.
4. The server joins the link to current reviewer membership for the session, locks it, then reads the submission through the transaction-bound Forms client. A different actor, a different workspace or a revoked reviewer cannot open the record. Scope the directory to the specific form if adding other queues.
5. Mark the notice read separately. The example passes an edit from the UI model to a server-side allowlist, locks current membership, merges with the stored pair and calls setPreferences. Subsequent submissions still reach the inbox with email suppressed.

The test also exercises duplicate and conflicting publications, unknown IDs, recipient and tenant boundaries, repeated read receipts, opaque pages, suppression of both channels, email leases, a retry with the same sender identity, terminal failure without leaking the sender error and a channel edit over a newer inbox preference. PGlite is single-session. Use real PostgreSQL to assess concurrent lock contention before rollout.

## Integrate an existing application

The Internal Tools membership workflow publishes after a role grant in the same transaction. Keep its team and principal resolution in the loader, locked reauthorization in the action, and localized plain-text publication. Feed the returned items, independent unread count and opaque older cursor to NotificationCenter. Keep the key tied to the access request. Leave email disabled for an inbox-only deployment. A backend that only supports dismissal can omit readAt, omit the read writer and supply a named Dismiss action through the row slots. Use its actual count semantics.

For polling, mount [watchUnread](../examples/notification-center/poll.ts) once in the authenticated application shell. Pass a scoped fetch function accepting the abort signal and a setter accepting a number or null. Call refresh after a confirmed mutation and stop on cleanup. The test covers hidden tabs, a slow request, rapid invalidations and disposal. For live events see the [toast and buffer example](../previews/notification-center/activity.tsx). Keep subscription lifetimes and reconnection cursors in the app.

Use Approvals for reviewer eligibility and decision history, Booking for current appointment state, Imports for reconciliation and Data Exports for authorized downloads. Conversations owns ordered messages. Shared Inbox owns team assignment and waiting state. Messaging handles external delivery workflows. None is required for the notification bell.

## Verification and distribution

```sh
pnpm exec vp test run components/notification-center
pnpm exec tsc --noEmit
pnpm test:browser notification-center.spec.ts --trace off
pnpm build
pnpm api-report
node tools/notification-check.mjs
pnpm ready
```

For an isolated registry check after declaration generation, run `pnpm registry:build notification-center` followed by `node tools/notification-check.mjs --individual`.

The registry check compares every declared variant with the private manifest, approved file list, source, hashes, host UI exports, peer resolution and declarations. It does not install a consumer. Only the shared Next Supabase explorer was exercised. Other kits were inspected statically for public exports, the Lucide catalog and overlay interfaces. Runtime theme, focus and build compatibility on those kits, clean installs and upgrade rehearsals remain release work. Compare customer edits with their saved base and withhold missing bases and deletions for review.

See the [generated API reference](api/notification-center.md).
