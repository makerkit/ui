# Kanban

Once installed, save this as a client component in your app.

```tsx
"use client";
import { KanbanBoard } from "@kit/kanban";

export default function Inbox() {
  return (
    <KanbanBoard
      columns={[
        { id: "new", title: "New", items: [{ id: "42", subject: "Change plan" }] },
        { id: "done", title: "Done", items: [] },
      ]}
      getId={(ticket) => ticket.id}
      getLabel={(ticket) => ticket.subject}
    />
  );
}
```

The pilot is private. The intended command after release is `npx @makerkit/cli plugins add kanban`. In a prepared kit the editable files live under `packages/kanban`. Import from `@kit/kanban` inside a client component. Keep callbacks on that side of the Next boundary.

## Editable CRM

This complete small demo keeps an ordered local snapshot. Reload resets it. The production version should replace the local acceptance with a server write.

```tsx
"use client";
import { useState } from "react";
import { KanbanBoard } from "@kit/kanban";

const stages = ["Lead", "Qualified", "Lost"];
const seed = [
  { id: "1", company: "Haven", amount: 4000, stage: "Lead", locked: false },
  { id: "2", company: "Fieldwork", amount: 8200, stage: "Qualified", locked: true },
];

export default function Deals() {
  const [deals, setDeals] = useState(seed);
  return (
    <KanbanBoard
      columns={stages.map((id) => ({ id, title: id, items: deals.filter((d) => d.stage === id) }))}
      getId={(deal) => deal.id}
      getLabel={(deal) => deal.company}
      renderCard={(deal) => (
        <div>
          <strong>{deal.company}</strong>
          <p>USD {deal.amount}</p>
        </div>
      )}
      renderColumnHeader={(stage) => (
        <span>
          {stage.title} · USD {stage.items.reduce((n, d) => n + d.amount, 0)}
        </span>
      )}
      canMove={(deal) => !deal.locked}
      beforeMove={async (move, deal) =>
        move.to !== "Lost" || confirm("Close " + deal.company + "?")
      }
      onMove={async (move, deal) => {
        setDeals((current) => {
          const next = current.filter((d) => d.id !== move.id);
          const index =
            move.beforeId === null ? next.length : next.findIndex((d) => d.id === move.beforeId);
          if (index < 0) return current;
          next.splice(index, 0, { ...deal, stage: move.to });
          return next;
        });
        return "accepted";
      }}
    />
  );
}
```

## Persisting real moves

Use immutable snapshots and globally unique, nonempty string IDs within a board. Return ordered prefixes per column. For independent pagination supply total and loadMore per column, append de-duplicated pages, and set loading while a page is in flight. Supply error and the same callback for retry. Keep authoritative totals and monetary aggregates separately when the full collection is unavailable.

1. Use canMove to guide the UI and beforeMove for a dialog or approval. Returning false cancels before projection. The board checks the gap and permissions again after review. It serializes submissions per mounted board. Key the board by workspace or dataset when switching context.
2. Send the move and the record version to your mutation. Derive tenant and actor from the session. Within the transaction verify permission, source, version and neighbors after removing the moving card. Scope requestId uniqueness to actor and workspace, and return the original receipt on retry. Reject stale gaps. In a filtered view define how hidden records affect order or disable manual ordering.
3. Place between afterId (predecessor) and beforeId (successor). A null successor means after the last loaded predecessor, which may have an unloaded successor. Resolve that successor on the server. Both null means an empty visible destination. Use ranks or transactionally rebalanced keys.
4. Commit the authoritative snapshot to state before resolving accepted. Compare monotonic revisions in a functional setter, discard older snapshots, and invalidate both paged queries. If a newer snapshot has already arrived, keep it. The board never applies a returned snapshot. It overlays a move only while the source and insertion gap still exist.
5. Return rejected on a confirmed refusal. Unknown or a thrown error removes the projection and announces uncertainty. Suspend retries in your application until a receipt lookup or refetch resolves ambiguity. Reuse the same request ID for transport retries. Rollback removes only the temporary projection, preserving unrelated edits.

## Interaction and customization

Drag a non-interactive card surface with the mouse or drag the grip with mouse or touch. Mark custom interactive regions with `data-no-drag`. Neighboring cards make room as you drag. Escape discards the preview. To move without dragging, focus the grip and press Enter or Space to choose a column and position. Tab to Move, or use Escape to dismiss. Tap the grip on touchscreens. The rest of a card stays available for links, buttons and scrolling. Supply localized labels, including announcements. Give the container a definite height when replacing className. Use host theme tokens and keep app menus and detail dialogs inside your renderers. The drag preview repeats the card in an inert wrapper, so avoid fixed DOM IDs or mounting effects in card bodies.

Commit your edits. Compare the saved base, current files and incoming source before accepting any changes. Use the MCP plugin check and apply tools with reviewed per-file decisions. The CLI bulk update can overwrite edits. Recover the exact old artifact if the cache is missing. Treat deletions as intentional until reviewed. Re-run type, browser and production checks after merging.

## API reference

See `src/model.ts` for the exported types. KanbanBoard infers T from the columns.

| Prop               | Contract                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| columns            | Readonly KanbanColumn<T>[] with id, title, ordered items and optional total, loading, error, loadMore                                                                                      |
| getId, getLabel    | Required functions from T to stable identity and accessible text respectively                                                                                                              |
| renderCard         | Optional T to React node, defaults to getLabel                                                                                                                                             |
| renderColumnHeader | Optional column to React node, count rendered separately                                                                                                                                   |
| canMove            | Optional synchronous (item, to, from) predicate, including same-column ordering                                                                                                            |
| beforeMove         | Optional (move, item) to Promise<boolean>                                                                                                                                                  |
| onMove             | Optional (move, item) to Promise<MoveResult>. Omit for read-only. Results are accepted, rejected or unknown                                                                                |
| labels             | Partial KanbanLabels with board, empty, more, retry, loading, cancel, destination, position, first, move, pending, drag, cancelled, after(label), announce(result, itemLabel, columnTitle) |
| className          | Outer region classes, default height 70dvh                                                                                                                                                 |

KanbanMove contains requestId, id, from and to as strings, plus nullable beforeId and afterId. All six fields are required.
