# Kanban

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** dnd kit (`@dnd-kit/core`) handles pointer dragging, collision detection and the drag overlay. The React board uses `@kit/ui` controls for move actions.

Try the full-page [sales pipeline example](https://ui.makerkit.dev/screens/pipeline). Search for a company, move a deal and switch to the table. Open the company to edit the value and watch the forecast update.

## Create a board

Save this example as a client component in your app.

```tsx
'use client';
import { KanbanBoard } from '@kit/kanban';

export default function Inbox() {
  return (
    <KanbanBoard
      columns={[
        {
          id: 'new',
          title: 'New',
          items: [{ id: '42', subject: 'Change plan' }],
        },
        { id: 'done', title: 'Done', items: [] },
      ]}
      getId={(ticket) => ticket.id}
      getLabel={(ticket) => ticket.subject}
    />
  );
}
```

Run `npx @makerkit/cli plugins add kanban` at the kit root. The editable files live under `packages/ui/src/plugins/kanban`. Import from `@kit/kanban` inside a client component. Keep callbacks on that side of the Next boundary.

## Editable CRM

This complete small demo keeps an ordered local snapshot. Reload resets it. The production version should replace the local acceptance with a server write.

```tsx
'use client';
import { useState } from 'react';

import { KanbanBoard } from '@kit/kanban';

const stages = ['Lead', 'Qualified', 'Lost'];
const seed = [
  { id: '1', company: 'Haven', amount: 4000, stage: 'Lead', locked: false },
  {
    id: '2',
    company: 'Fieldwork',
    amount: 8200,
    stage: 'Qualified',
    locked: true,
  },
];

export default function Deals() {
  const [deals, setDeals] = useState(seed);
  return (
    <KanbanBoard
      columns={stages.map((id) => ({
        id,
        title: id,
        items: deals.filter((d) => d.stage === id),
      }))}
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
        move.to !== 'Lost' || confirm('Close ' + deal.company + '?')
      }
      onMove={async (move, deal) => {
        setDeals((current) => {
          const next = current.filter((d) => d.id !== move.id);
          const index =
            move.beforeId === null
              ? next.length
              : next.findIndex((d) => d.id === move.beforeId);
          if (index < 0) return current;
          next.splice(index, 0, { ...deal, stage: move.to });
          return next;
        });
        return 'accepted';
      }}
    />
  );
}
```

## Persisting real moves

Use immutable snapshots and globally unique, nonempty string IDs within a board. Return ordered prefixes per column. For independent pagination supply total and loadMore per column, append de-duplicated pages, and set loading while a page is in flight. Supply error and the same callback for retry. Keep authoritative totals and monetary aggregates separately when the full collection is unavailable.

1. Use canMove to guide the UI and beforeMove for a dialog or approval. Returning false cancels before projection. The board checks the gap and permissions again after review. It serializes submissions per mounted board. Key the board by workspace, dataset and access revision when switching context. An approval arriving after unmount cannot launch a write. Reconcile any writes that already started in the original scope.
2. Send the move and the record version to your mutation. Derive tenant and actor from the session. Within the transaction verify permission, source, version and neighbors after removing the moving card. Scope requestId uniqueness to actor and workspace, and return the original receipt on retry. Reject stale gaps. In a filtered view define how hidden records affect order or disable manual ordering.
3. Place between afterId (predecessor) and beforeId (successor). A null successor means after the last loaded predecessor, which may have an unloaded successor. Resolve that successor on the server. Both null means an empty visible destination. Use ranks or transactionally rebalanced keys.
4. Commit the authoritative snapshot to state before resolving accepted. Compare monotonic revisions in a functional setter, discard older snapshots, and invalidate both paged queries. If a newer snapshot has already arrived, keep it. The board never applies a returned snapshot. It overlays a move only while the source and insertion gap still exist.
5. Return rejected on a confirmed refusal. Unknown or a thrown error removes the projection and announces uncertainty. Suspend retries in your application until a receipt lookup or refetch resolves ambiguity. Reuse the same request ID for transport retries. Rollback removes only the temporary projection, preserving unrelated edits.

## Pin a card and label a partial lane

Use `canMove={(item) => item.id !== pinnedId}` with `canPlace={(gap) => gap.beforeId !== pinnedId}` to keep the first item in place. The synchronous placement rule receives the proposed neighbors and item after removing the moving card. It runs for drag previews, keyboard choices, approval rechecks and pending projections. Keep the rule pure. Reject a gap on the server if its neighbors or permissions changed. The end of a loaded prefix can still have an unloaded successor.

For a cursor page with no exact total use `renderColumnCount={(column) => column.total === undefined && column.loadMore ? column.items.length + '+' : undefined}`. The renderer sees projected cards while dragging or saving. Return undefined for the default count or null to omit the badge. Style the badge with `[data-slot="kanban-column-count"]`.

The keyboard dialog remembers both neighbors of the chosen gap. A page append, reorder or new placement rule can invalidate that gap. Choose a position again before submitting. If another client moves the card to a different lane during a drag or while the dialog is open, start a new move from the latest lane. In the Manager review example, refresh access before approving to see the previous board's request expire.

## Interaction and customization

In [Field dispatch](https://ui.makerkit.dev/examples/entity-picker-field-dispatch), select **Emergencies** and open the North route. A morning appointment in the South district still blocks Kai even though it is hidden. `canMove` checks the complete schedule, and `canPlace` accepts only the end of the destination lane. Replace Kai with Nia to make Morning available. The example keeps appointments in memory. A production scheduler should check availability, scope, revision and placement atomically before accepting a booking.

Use `renderCardLayout` to put the move button next to a card title or in a footer. It receives the item, the existing `renderCard` content, the card's `busy` state, the board's `locked` state and a `handle` factory. A card with no permitted destination has no handle. Place the button once. Call `handle?.()` for the standard grip in your layout, or pass a Base UI button render element or callback to give it your own appearance. Forward all props and the ref to a single native button so the board can restore focus, handle touch drags and open the keyboard dialog. Keep links and menus beside that button.

```tsx
'use client';

import { KanbanBoard } from '@kit/kanban';

export function Queue() {
  return (
    <KanbanBoard
      columns={[
        { id: 'inbox', title: 'Inbox', items: ['Acme'] },
        { id: 'done', title: 'Done', items: [] },
      ]}
      getId={(name) => name}
      getLabel={(name) => name}
      onMove={async () => 'rejected'}
      renderCardLayout={(_, { content, handle }) => (
        <div className="flex items-center gap-2 p-3">
          {handle?.((props) => (
            <button {...props} type="button">
              Move
            </button>
          ))}
          <strong>{content}</strong>
        </div>
      )}
    />
  );
}
```

This example simulates a refused move so you can check rollback. Returning `undefined` keeps the standard layout for an item. Returning `null` omits the card's inner content and grip while keeping its list position. Filter inaccessible records before passing columns to the board. The **Pinned first card** scenario combines a custom grip with a fixed first position.

Drag a non-interactive card surface with the mouse or drag the grip with mouse or touch. Mark custom interactive regions with `data-no-drag`. Neighboring cards make room as you drag. Escape discards the preview. To move without dragging, focus the grip and press Enter or Space to choose a column and position. Tab to Move, or use Escape to dismiss. Tap the grip on touchscreens. The rest of a card stays available for links, buttons and scrolling. Supply localized labels, including announcements. Give the container a definite height when replacing className. Use host theme tokens and keep app menus and detail dialogs inside your renderers. The default drag preview repeats the card in an inert wrapper. If a card mounts a picker, subscribes to data or uses fixed IDs, supply a lightweight preview such as `renderDragOverlay={(deal) => <strong>{deal.company}</strong>}`. Return `undefined` to repeat a particular card or `null` to suppress the overlay. The board still handles the grip, insertion gap, permissions and keyboard dialog.

`translate(label, count?)` localizes the built-in prompts and announcements for one board. Return the English label for unknown messages. Preserve placeholders such as `{card}` and `{column}` in `{card} moved to {column}`. Entries in `labels` override translated defaults. Style `[data-slot="kanban-board"]`, `[data-slot="kanban-column"]` and `[data-slot="kanban-drag-overlay"]`.

Commit your edits. Compare the saved base, current files and incoming source before accepting any changes. Use the MCP plugin check and apply tools with reviewed per-file decisions. The CLI bulk update can overwrite edits. Recover the exact old artifact if the cache is missing. Treat deletions as intentional until reviewed. Re-run type, browser and production checks after merging.

## API reference

See `src/model.ts` for the exported types. KanbanBoard infers T from the columns.

| Prop               | Contract                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| columns            | Readonly KanbanColumn<T>[] with id, title, ordered items and optional total, loading, error, loadMore                                                                                      |
| getId, getLabel    | Required functions from T to stable identity and accessible text respectively                                                                                                              |
| renderCard         | Optional T to React node, defaults to getLabel                                                                                                                                             |
| renderCardLayout   | Optional item and typed card parts to inner layout. Place the provided handle once when available.                                                                                         |
| renderDragOverlay  | Optional inert preview for the active item                                                                                                                                                 |
| renderColumnHeader | Optional column to React node, count rendered separately                                                                                                                                   |
| renderColumnCount  | Optional projected column to count content                                                                                                                                                 |
| canPlace           | Optional synchronous (placement, item) predicate. KanbanPlacement has the move fields except requestId                                                                                     |
| canMove            | Optional synchronous (item, to, from) predicate, including same-column ordering                                                                                                            |
| beforeMove         | Optional (move, item) to Promise<boolean>                                                                                                                                                  |
| onMove             | Optional (move, item) to Promise<MoveResult>. Omit for read-only. Results are accepted, rejected or unknown                                                                                |
| labels             | Partial KanbanLabels with board, empty, more, retry, loading, cancel, destination, position, first, move, pending, drag, cancelled, after(label), announce(result, itemLabel, columnTitle) |
| className          | Outer region classes, default height 70dvh                                                                                                                                                 |

KanbanMove contains requestId, id, from and to as strings, plus nullable beforeId and afterId. All six fields are required.
