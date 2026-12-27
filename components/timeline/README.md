# Activity Timeline

Use ActivityTimeline for one record, ActivityFeed for a compact cross-record list and Comment for messages. Your app supplies authorized records, order, navigation and writes. Timeline never fetches a member or interprets stored content as markup.

## Install Timeline

Run `npx @makerkit/cli plugins add timeline` at the kit root. It adds editable source at `packages/timeline` and `"@kit/timeline": "workspace:*"` in the web app. Keep React 19 and React DOM as peers, the host's UI workspace package and Tailwind scanning `packages/*/src`. The client entry uses AlertDialog, Avatar, Button, Collapsible, DropdownMenu, Item, Separator, Skeleton and Tabs. The pure `@kit/timeline/model` entry works in loaders. Review local modifications against their saved bases on every upgrade.

Timeline alone supports plain comments and every presentation below except rich content, upload and editing. Add the `editor` plugin for those features. Optional Entity Picker, Properties, Filters and Kanban integrations live in application code.

## Show one record

```tsx
"use client";
import { ActivityTimeline, type Activity } from "@kit/timeline";

const events: Activity[] = [
  {
    id: "post",
    createdAt: "2026-04-21T09:05:00Z",
    actor: { kind: "person", name: "Ada Lin" },
    kind: "comment",
    body: "The quote is ready.\nPlease review the annual terms.",
  },
  {
    id: "change",
    createdAt: "2026-04-20T20:11:00Z",
    actor: { kind: "service", name: "Import service" },
    kind: "updated",
    fields: ["Amount", "Expected close"],
  },
];

export function History() {
  return <ActivityTimeline items={events} locale="en-GB" timeZone="Europe/London" />;
}
```

The input order is authoritative. Use `reverse` to invert a known order. Group by day (default), month, false or a callback returning a key and label. Adjacent equal keys share a heading. Supply ISO instants with offsets, Date values or epoch milliseconds. Defaults are en-US and UTC. For relative time and calendar labels pass a single `now` from the loader to both server and client. Advance it from the application after hydration. Override `formatTimestamp` or `translate` for product copy. For grammar that changes word order use a renderer for the complete sentence.

Use a person with an authorized image, a named system, automation or service, an external sender with an explicit verification result, or a former or unknown identity with no stored name. Omit the actor on impersonal events. Never turn an inaccessible entity into a URL, raw ID, tooltip, alt text or cached display name. Only pass approved field labels to updated events. An empty list gives a generic update. Linked and unlinked events without a target remain generic. An imported status is distinct from a current decision.

## Keep your database shape

```tsx
"use client";
import { ActivityTimeline, ActivityItem, Comment } from "@kit/timeline";

type Entry = {
  id: string;
  kind: string;
  at: string;
  actor: string | null;
  body: string | null;
  name?: string | null;
  from: string | null;
  to: string | null;
};
type Page = { rows: Entry[]; previous: string | null; next: string | null };

export function RecordHistory({ page }: { page: Page }) {
  return (
    <ActivityTimeline
      items={page.rows}
      getId={(entry) => entry.id}
      getTimestamp={(entry) => entry.at}
      renderItem={(entry) => {
        const actor = entry.actor
          ? ({ kind: "person", name: entry.actor } as const)
          : ({ kind: "former" } as const);
        if (entry.kind === "comment")
          return (
            <Comment
              createdAt={entry.at}
              author={
                entry.from
                  ? { kind: "external", name: entry.from, verified: entry.to === "pass" }
                  : actor
              }
            >
              {entry.body}
            </Comment>
          );
        return (
          <ActivityItem timestamp={entry.at} actor={actor}>
            {entry.kind === "linked"
              ? "linked " + (entry.name ?? "a record")
              : "updated the record"}
          </ActivityItem>
        );
      }}
      navigation={
        <nav aria-label="Activity pages">
          {page.previous && <a href={page.previous}>Newer</a>}
          {page.next && <a href={page.next}>Older</a>}
        </nav>
      }
    />
  );
}
```

Internal Tools supplies a page of 20 rows ordered by descending creation timestamp then ID. Keep its authorized destinations or provide your router links in navigation. An activity feed can handle lifecycle, owner, imported status, approval, file and relationship entries. Use a page-level name map for owner IDs and a readable field dictionary for comma-separated edit keys. Only a pass verdict verifies an inbound sender. Keep the existing server's check for live records and eligible recipients. Hide creation controls on an archived record.

For the existing endpoint call `legacyComment(value)` from `@kit/editor/model` inside Composer submission. Send the resulting trimmed body and user UUIDs. The adapter enforces 5,000 UTF-16 code units and 10 distinct user mentions. Only enable user suggestions. Explain that formatting, mention positions and document structure are discarded. Files use independent record routes. This endpoint does not provide durable Composer request identity. On timeout check the saved history with the user before retrying.

## Domain-specific activity and feeds

```tsx
"use client";
import { ActivityFeed, ActivityItem } from "@kit/timeline";

type DealEvent = { key: string; time: number; company: string; href: string } & (
  | { type: "meeting"; minutes: number }
  | { type: "stage"; stage: string }
);

export function Recent({ items }: { items: DealEvent[] }) {
  return (
    <ActivityFeed
      items={items}
      limit={5}
      getId={(event) => event.key}
      getTimestamp={(event) => event.time}
      renderItem={(event) => (
        <ActivityItem timestamp={event.time}>
          <a href={event.href}>{event.company}</a>{" "}
          {event.type === "meeting" ? event.minutes + " minute meeting" : event.stage}
        </ActivityItem>
      )}
      viewAll={<a href="/activity">View all activity</a>}
    />
  );
}
```

For built-in events supply renderSubject and renderActions instead of custom accessors. Keep all links authorized. For declarative markup nest ActivityGroup and ActivityItem or Comment inside ActivityTimeline. Supply a collapsible group with defaultOpen, or own open and onOpenChange. Use the details slot for additional information. With historical values, pass PropertyChanges from @kit/properties inside ActivityChanges with a summary. Define currency units, dateTime zones, statuses and custom renderers in Properties. Pass the actual historical snapshots and readable definitions only. Never reconstruct missing values from today's record.

## Rich collaboration

```tsx
"use client";
import { useState } from "react";
import { Composer, type ComposerProps, type ComposerValue } from "@kit/editor";
import { AttachmentTray } from "@kit/editor/attachments";
import { RichText } from "@kit/editor/render";
import { ActivityTimeline, Comment, activityState, reconcileActivity } from "@kit/timeline";

type Post = {
  id: string;
  requestId: string;
  createdAt: string;
  author: string;
  value: ComposerValue;
};
type Props = {
  scope: string;
  initial: Post[];
  people: NonNullable<ComposerProps["mentions"]>;
  uploads: NonNullable<ComposerProps["attachments"]>;
  names: ReadonlyMap<string, string>;
  send: (
    value: ComposerValue,
    request: Parameters<ComposerProps["onSubmit"]>[1],
  ) => Promise<Post | "unknown">;
  lookup: (requestId: string) => Promise<Post | undefined>;
};

export function DealDiscussion(props: Props) {
  return <Session key={props.scope} {...props} />;
}
function Session({ scope, initial, people, uploads, names, send, lookup }: Props) {
  const [history, set] = useState(() => activityState(scope, initial));
  const [unknown, hold] = useState<string>();
  const [reset, bump] = useState(0);
  function confirm(item: Post) {
    set((s) => reconcileActivity(s, { scope, type: "confirm", requestId: item.requestId, item }));
  }
  return (
    <ActivityTimeline
      items={history.items}
      getId={(post) => post.id}
      getTimestamp={(post) => post.createdAt}
      composer={
        <>
          <Composer
            scopeKey={scope}
            resetKey={reset}
            mentions={people}
            attachments={uploads}
            label="Comment"
            disabled={!!unknown}
            onSubmit={async (value, request) => {
              const result = await send(value, request);
              if (request.signal.aborted) return "unknown" as const;
              if (result === "unknown") {
                hold(request.requestId);
                return "unknown" as const;
              }
              confirm(result);
            }}
          />
          {unknown && (
            <button
              type="button"
              onClick={async () => {
                const post = await lookup(unknown);
                if (post?.requestId !== unknown) return;
                confirm(post);
                hold(undefined);
                bump((n) => n + 1);
              }}
            >
              Check delivery
            </button>
          )}
        </>
      }
      renderItem={(post) => (
        <Comment
          author={{ kind: "person", name: post.author }}
          createdAt={post.createdAt}
          attachments={
            <AttachmentTray
              files={post.value.attachments.map((reference) => ({ key: reference.id, reference }))}
            />
          }
        >
          <RichText
            value={post.value.document}
            renderMention={(ref) => names.get(ref.entityType + ":" + ref.id) ?? "Unavailable"}
            renderImage={() => "Image unavailable"}
          />
        </Comment>
      )}
    />
  );
}
```

In a CRM, pass the same pipeline rows to the timeline and an EditableProperty. Use one commit function for both. A confirmed change creates one activity. The local fixture simulates a request lookup. In production, validate the document, recipient access, immutable audience and every attachment on the server. Resolve the loaded page once using entity type plus ID. Supply a scoped useEntitySearch adapter and render authorized labels only. Use AttachmentTray.renderItem to request a fresh download on demand.

Mount one Composer per active target. Store drafts and FileDraft lists under tenant, actor, record, authorization revision, reply or editing target and audience. Remount the owner on scope change and purge inaccessible state. Preserve existing attachments on edits and compare the captured version server-side. Use CommentThread with the root as children, replies, getId and renderReply. Pass total and pagination for a partial discussion. Omit the root when unavailable or render a deleted Comment. Use groupReplies for flat input. Actions are capabilities, never authorization.

## Paging, optimistic delivery and accessibility

- Keep the authorized query and cursor in the app. Apply category and advanced filters before counting and paging. ActivityFilters takes a controlled value, onChange and options with optional icon and count. Only show authoritative counts. Use @kit/filters for reusable conditions. Only compile complete local collections.
- Start with activityState(scope, items). Send load with a unique token and page with that token, items and the correct edge. Stale responses are ignored. Set loading, error and onRetry from the app. After failures issue a fresh token. Use onLoadMore for a cursor or navigation for links. Recreate state on record, access or query generation changes.
- Send live for authoritative rows, remove for a permanently deleted ID and confirm for a canonical write. Send newest-first batches to start or oldest-first batches to end, preserving server order. Overlaps retain position and newer revisions. IDs must be stable and unique. Replace the full snapshot for reordered results or reused IDs. Buffer incoming rows behind newActivity while reading. Inserting above a visible row preserves its scroll offset when that row stays mounted.
- For optimistic comments send begin with Composer's requestId and a temporary item. Render pending separately with the matching status. On known rejection send failed and throw. Let Composer retry the same unchanged draft. Cancel removes only the temporary presentation. On uncertainty send unknown and return the literal "unknown". Resolve by durable request ID before resetting the editor. Do not match text, infer rejection from an abort or silently retry. Reauthorize and deduplicate writes transactionally.
- Use short accessible names for custom actions. Tabs support arrow keys. Delete confirmation uses AlertDialog. Keep a focus destination when removing an entire row. Supply a visible loading or failure state and keep historical placeholders when references disappear. Store immutable audit logs separately.
- Use paging for long lists. Keep renderers and unchanged rows stable. The client package has no editor dependency. Import RichText from /render for read-only JSON and load Composer only for active editing.

Try the [Timeline examples](https://ui.makerkit.dev/components/timeline) to compare a record history with a threaded discussion.

## API reference

| Component          | Props and callbacks                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ActivityTimeline` | Pass an ordered array of `Activity` items. For your own records provide `getId`, `getTimestamp` and `renderItem`.                              |
| `ActivityFeed`     | Accepts the same records. Use `limit` to cap the list and `viewAll` for a link to the full history.                                            |
| `ActivityFilters`  | Pass the selected category as `value` and a list of `options`. In `onChange`, update the category and pass the filtered items to the timeline. |
