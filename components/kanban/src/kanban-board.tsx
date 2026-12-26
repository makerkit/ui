import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
} from "@dnd-kit/core";
import { useId, useRef, useState, useLayoutEffect, useMemo } from "react";
import { Lane } from "./kanban-column";
import { Card, Grip } from "./kanban-card";
import { MoveDialog } from "./move-dialog";
import {
  available,
  plan,
  project,
  type KanbanMove,
  type KanbanLabels,
  type KanbanProps,
  type MoveResult,
} from "./model";

const english: KanbanLabels = {
  board: "Kanban",
  empty: "No cards",
  more: "Load more",
  retry: "Retry",
  loading: "Loading…",
  cancel: "Cancel",
  destination: "Column",
  position: "Position",
  first: "First",
  move: "Move",
  pending: "Saving move…",
  drag: "Drag the handle or activate it to choose a column and position.",
  cancelled: "Move cancelled",
  after: (label) => "After " + label,
  announce: (result, item, column) =>
    result === "accepted"
      ? item + " moved to " + column
      : result === "rejected"
        ? "Move refused for " + item
        : "Could not confirm move for " + item + ". Refresh before retrying.",
};

// Hit-test the laid-out list, never the animated card surface. The moving
// placeholder shifts the other rows. Bias their midpoints back toward the
// gap so a reversal needs only a short movement without oscillating.
const detect: CollisionDetection = (args) => {
  const lane = pointerWithin(args)[0];
  if (!lane || !args.pointerCoordinates) return [];
  const node = args.droppableContainers.find((entry) => entry.id === lane.id)?.node.current;
  const list = node?.querySelector("[data-list]");
  if (!list) return [];
  const gap = list.querySelector("[data-placeholder]")?.getBoundingClientRect();
  let before: string | null = null;
  for (const row of list.children) {
    const id = row.getAttribute("data-card");
    if (id === args.active.id) continue;
    const rect = row.getBoundingClientRect();
    const bias = gap ? Math.min(gap.height / 2, rect.height / 4) : 0;
    const midpoint = rect.top + rect.height / 2;
    const threshold = gap && midpoint < gap.top ? midpoint + bias : midpoint - bias;
    if (args.pointerCoordinates.y < threshold) {
      before = id;
      break;
    }
  }
  return [{ ...lane, data: { ...lane.data, before } }];
};
type Hover = { to: string; before: string | null };

export function KanbanBoard<T>(props: KanbanProps<T>) {
  const { columns, getId, getLabel, renderColumnHeader, canMove, onMove, renderCard } = props;
  const labels = { ...english, ...props.labels };
  const boardId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const guard = useRef(false);
  const [dialog, setDialog] = useState<string | null>(null);
  const [pending, setPending] = useState<KanbanMove | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const records = useMemo(() => {
    const entries = new Map<string, { item: T; from: string }>();
    for (const column of columns)
      for (const item of column.items) entries.set(getId(item), { item, from: column.id });
    return entries;
  }, [columns, getId]);
  const active = drag === null ? undefined : records.get(drag);
  const selected = dialog === null ? undefined : records.get(dialog);
  useLayoutEffect(() => {
    if (dialog !== null && !selected) {
      setDialog(null);
      container.current?.focus();
    }
  }, [dialog, selected]);
  const locked = !!pending || reviewing;
  function restore(id: string) {
    requestAnimationFrame(() => {
      const board = container.current;
      if (!board) return;
      const handle = board.querySelector<HTMLButtonElement>(
        '[data-handle="' + CSS.escape(id) + '"]',
      );
      if (
        document.activeElement === document.body ||
        document.activeElement === board ||
        (board.contains(document.activeElement) &&
          document.activeElement?.matches("[data-column] > [role=group]")) ||
        document.activeElement?.closest("[data-handle]")
      )
        (handle ?? board).focus();
    });
  }
  async function commit(id: string, to: string, before: string | null) {
    if (guard.current) return;
    setDialog(null);
    const proposal = plan(props, id, to, before, crypto.randomUUID());
    if (!proposal) {
      setNotice(labels.cancelled);
      restore(id);
      return;
    }
    guard.current = true;
    const { move, item } = proposal;
    let result: MoveResult = "unknown";
    let submitted = false;
    try {
      if (props.beforeMove) {
        setReviewing(true);
        if (!(await props.beforeMove(move, item))) return;
      }
      const current = latest.current;
      const valid = plan(current, id, to, before, move.requestId);
      if (
        !valid ||
        valid.move.from !== move.from ||
        valid.move.afterId !== move.afterId ||
        !current.onMove
      )
        return;
      setPending(move);
      setNotice(labels.pending);
      submitted = true;
      restore(id);
      result = await current.onMove(move, valid.item);
    } catch {
      // A network failure can occur after the write committed.
      result = "unknown";
    } finally {
      guard.current = false;
      setReviewing(false);
      setPending(null);
      const title = columns.find((column) => column.id === to)?.title ?? to;
      setNotice(submitted ? labels.announce(result, getLabel(item), title) : labels.cancelled);
      restore(id);
    }
  }
  function destination(hits: ReturnType<CollisionDetection> | null): Hover | null {
    const hit = hits?.[0];
    if (!hit) return null;
    return { to: String(hit.id).slice(5), before: hit.data?.before ?? null };
  }
  const preview =
    drag !== null && hover ? plan(props, drag, hover.to, hover.before, "") : undefined;
  const display = renderCard ?? getLabel;
  // dnd-kit changes context during pointer motion. Keep business card subtrees stable.
  const cards = useMemo(() => {
    const elements = new Map<string, React.ReactNode>();
    for (const [key, record] of records) elements.set(key, display(record.item));
    return elements;
  }, [records, display]);
  const shown = project(props, pending ?? preview?.move ?? null);
  return (
    <div
      ref={container}
      tabIndex={-1}
      role="region"
      aria-label={labels.board}
      className={props.className ?? "h-[70dvh]"}
    >
      <DndContext
        id={boardId}
        sensors={sensors}
        collisionDetection={detect}
        accessibility={{
          restoreFocus: false,
          screenReaderInstructions: { draggable: labels.drag },
          announcements: {
            onDragStart: () => labels.drag,
            onDragOver: () => undefined,
            onDragCancel: () => labels.cancelled,
            onDragEnd: () => undefined,
          },
        }}
        onDragStart={({ active }) => {
          setNotice("");
          setDrag(String(active.id));
        }}
        onDragMove={({ collisions }) => {
          const next = destination(collisions);
          setHover((last) =>
            last?.to === next?.to && last?.before === next?.before ? last : next,
          );
        }}
        onDragCancel={({ active }) => {
          restore(String(active.id));
          setDrag(null);
          setHover(null);
        }}
        onDragEnd={({ active, collisions }) => {
          setDrag(null);
          setHover(null);
          const next = destination(collisions);
          if (next) void commit(String(active.id), next.to, next.before);
        }}
      >
        <div
          data-board=""
          className={
            "flex h-[calc(100%-1.75rem)] gap-3 overflow-x-auto pb-2 " +
            (active ? "cursor-grabbing select-none [&_*]:cursor-grabbing" : "")
          }
        >
          {shown.map((column) => {
            const blocked =
              !!active &&
              (!available(column) || canMove?.(active.item, column.id, active.from) === false);
            const target = active && !blocked && (preview?.move.to ?? active.from) === column.id;
            return (
              <Lane
                key={column.id}
                column={column}
                labels={labels}
                header={renderColumnHeader?.(column)}
                over={!!target}
                dragging={!!active}
                blocked={blocked}
              >
                {column.items.map((item) => {
                  const id = getId(item);
                  const from = records.get(id)?.from ?? column.id;
                  const movable =
                    onMove &&
                    columns.some(
                      (dest) =>
                        available(dest) &&
                        (dest.id !== from || dest.items.length > 1) &&
                        canMove?.(item, dest.id, from) !== false,
                    );
                  return (
                    <Card
                      key={id}
                      id={id}
                      label={labels.move + " " + getLabel(item)}
                      open={movable ? () => setDialog(id) : undefined}
                      locked={locked}
                      busy={pending?.id === id}
                      placeholder={drag === id}
                    >
                      {cards.get(id)}
                    </Card>
                  );
                })}
              </Lane>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>
          {active && (
            <div
              inert
              data-lifted=""
              className="pointer-events-none relative rounded-lg border border-primary/25 bg-card p-3 pe-9 text-sm wrap-anywhere text-card-foreground shadow-xl ring-1 ring-foreground/5 motion-safe:rotate-[1.5deg] motion-safe:scale-[1.025]"
            >
              {display(active.item)}
              <span className="absolute end-0.5 top-1 grid size-8 place-items-center rounded-md bg-primary/10 text-primary pointer-coarse:size-10">
                <Grip />
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <p role="status" className="pt-1 text-xs text-muted-foreground">
        {notice}
      </p>
      {selected && dialog !== null && (
        <MoveDialog
          board={props}
          labels={labels}
          id={dialog}
          title={labels.move + " " + getLabel(selected.item)}
          close={() => {
            setDialog(null);
            restore(dialog);
          }}
          submit={(to, before) => void commit(dialog, to, before)}
        />
      )}
    </div>
  );
}
