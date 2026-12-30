import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
} from '@dnd-kit/core';
import { useId, useRef, useState, useLayoutEffect, useMemo } from 'react';

import { Card, Grip } from './kanban-card';
import { Lane } from './kanban-column';
import {
  positions,
  plan,
  project,
  type KanbanMove,
  type KanbanLabels,
  type KanbanProps,
  type MoveResult,
} from './model';
import { MoveDialog } from './move-dialog';

function defaultLabels(
  t: (label: string, count?: number) => string,
): KanbanLabels {
  return {
    board: t('Kanban'),
    empty: t('No cards'),
    more: t('Load more'),
    retry: t('Retry'),
    loading: t('Loading…'),
    cancel: t('Cancel'),
    destination: t('Column'),
    position: t('Position'),
    first: t('First'),
    move: t('Move'),
    pending: t('Saving move…'),
    drag: t('Drag the handle or activate it to choose a column and position.'),
    cancelled: t('Move cancelled'),
    after: (label) => t('After {card}').replace('{card}', () => label),
    announce: (result, item, column) => {
      if (result === 'accepted') {
        return t('{card} moved to {column}').replace(
          /\{(card|column)\}/g,
          (_, key) => (key === 'card' ? item : column),
        );
      }

      if (result === 'rejected') {
        return t('Move refused for {card}').replace('{card}', () => item);
      }

      return t(
        'Could not confirm move for {card}. Refresh before retrying.',
      ).replace('{card}', () => item);
    },
  };
}

const english = defaultLabels((label) => label);

// Hit-test the laid-out list, never the animated card surface. The moving
// placeholder shifts the other rows. Bias their midpoints back toward the
// gap so a reversal needs only a short movement without oscillating.
const detect: CollisionDetection = (args) => {
  const lane = pointerWithin(args)[0];

  if (!lane || !args.pointerCoordinates) {
    return [];
  }

  const node = args.droppableContainers.find((entry) => entry.id === lane.id)
    ?.node.current;

  const list = node?.querySelector('[data-list]');

  if (!list) {
    return [];
  }

  const gap = list.querySelector('[data-placeholder]')?.getBoundingClientRect();
  let before: string | null = null;

  for (const row of list.children) {
    const id = row.getAttribute('data-card');

    if (id === args.active.id) {
      continue;
    }

    const rect = row.getBoundingClientRect();
    const bias = gap ? Math.min(gap.height / 2, rect.height / 4) : 0;
    const midpoint = rect.top + rect.height / 2;

    const threshold =
      gap && midpoint < gap.top ? midpoint + bias : midpoint - bias;

    if (args.pointerCoordinates.y < threshold) {
      before = id;
      break;
    }
  }

  return [{ ...lane, data: { ...lane.data, before } }];
};

type Hover = { to: string; before: string | null };
type Gesture = { id: string; from: string };

export function KanbanBoard<T>(props: KanbanProps<T>) {
  const {
    columns,
    getId,
    getLabel,
    renderColumnHeader,
    renderColumnCount,
    renderCard,
  } = props;

  const labels = {
    ...(props.translate ? defaultLabels(props.translate) : english),
    ...props.labels,
  };

  const boardId = useId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const container = useRef<HTMLDivElement>(null);
  const latest = useRef<KanbanProps<T> | null>(props);
  const guard = useRef(false);
  const [dialog, setDialog] = useState<Gesture | null>(null);
  const [pending, setPending] = useState<KanbanMove | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState('');
  const [drag, setDrag] = useState<Gesture | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  useLayoutEffect(() => {
    latest.current = props;

    return () => {
      latest.current = null;
    };
  });

  const records = useMemo(() => {
    const entries = new Map<string, { item: T; from: string }>();

    for (const column of columns) {
      for (const item of column.items) {
        entries.set(getId(item), { item, from: column.id });
      }
    }

    return entries;
  }, [columns, getId]);

  function original(gesture: Gesture | null) {
    if (!gesture) {
      return;
    }

    const current = records.get(gesture.id);
    return current?.from === gesture.from ? current : undefined;
  }

  const active = original(drag);
  const selected = original(dialog);
  const previousDialog = useRef(dialog);

  if (dialog !== null && !selected) {
    setDialog(null);
  }

  useLayoutEffect(() => {
    if (
      previousDialog.current &&
      !dialog &&
      !original(previousDialog.current)
    ) {
      container.current?.focus();
    }

    previousDialog.current = dialog;
  });

  const locked = !!pending || reviewing;

  function restore(id: string) {
    requestAnimationFrame(() => {
      const board = container.current;

      if (!board) {
        return;
      }

      const handle = board.querySelector<HTMLButtonElement>(
        '[data-handle="' + CSS.escape(id) + '"]',
      );

      if (
        document.activeElement === document.body ||
        document.activeElement === board ||
        (board.contains(document.activeElement) &&
          document.activeElement?.matches('[data-column] > [role=group]')) ||
        document.activeElement?.closest('[data-handle]')
      ) {
        (handle ?? board).focus();
      }
    });
  }

  async function commit(
    { id, from }: Gesture,
    to: string,
    before: string | null,
  ) {
    if (guard.current) {
      return;
    }

    setDialog(null);

    const proposal = plan(props, id, {
      to,
      beforeId: before,
      requestId: crypto.randomUUID(),
    });

    if (!proposal || proposal.move.from !== from) {
      setNotice(labels.cancelled);
      restore(id);
      return;
    }

    guard.current = true;
    const { move, item } = proposal;
    let result: MoveResult = 'unknown';
    let submitted = false;

    try {
      if (props.beforeMove) {
        setReviewing(true);

        if (!(await props.beforeMove(move, item))) {
          return;
        }
      }

      const current = latest.current;

      if (!current) {
        return;
      }

      const valid = plan(current, id, {
        to,
        beforeId: before,
        requestId: move.requestId,
      });

      if (
        !valid ||
        valid.move.from !== move.from ||
        valid.move.afterId !== move.afterId ||
        !current.onMove
      ) {
        return;
      }

      setPending(move);
      setNotice(labels.pending);
      submitted = true;
      restore(id);
      result = await current.onMove(move, valid.item);
    } catch {
      // A network failure can occur after the write committed.
      result = 'unknown';
    } finally {
      guard.current = false;
      setReviewing(false);
      setPending(null);
      const title = columns.find((column) => column.id === to)?.title ?? to;

      setNotice(
        submitted
          ? labels.announce(result, getLabel(item), title)
          : labels.cancelled,
      );

      restore(id);
    }
  }

  function destination(
    hits: ReturnType<CollisionDetection> | null,
  ): Hover | null {
    const hit = hits?.[0];

    if (!hit) {
      return null;
    }

    return { to: String(hit.id).slice(5), before: hit.data?.before ?? null };
  }

  const preview =
    drag && active && hover
      ? plan(props, drag.id, {
          to: hover.to,
          beforeId: hover.before,
          requestId: '',
        })
      : undefined;

  const display = renderCard ?? getLabel;
  // dnd-kit changes context during pointer motion. Keep business card subtrees stable.
  const cards = useMemo(() => {
    const elements = new Map<string, React.ReactNode>();

    for (const [key, record] of records) {
      elements.set(key, display(record.item));
    }

    return elements;
  }, [records, display]);

  const shown = project(props, pending ?? preview?.move ?? null);
  const overlay = active && props.renderDragOverlay?.(active.item);

  return (
    <div
      ref={container}
      data-slot="kanban-board"
      tabIndex={-1}
      role="region"
      aria-label={labels.board}
      className={props.className ?? 'h-[70dvh]'}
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
          setNotice('');
          const id = String(active.id);
          const entry = records.get(id);

          if (entry) {
            setDrag({ id, from: entry.from });
          }
        }}
        onDragMove={({ collisions }) => {
          const next = destination(collisions);

          setHover((last) =>
            last?.to === next?.to && last?.before === next?.before
              ? last
              : next,
          );
        }}
        onDragCancel={({ active }) => {
          restore(String(active.id));
          setDrag(null);
          setHover(null);
        }}
        onDragEnd={({ collisions }) => {
          setDrag(null);
          setHover(null);
          const next = destination(collisions);

          if (next && drag) {
            void commit(drag, next.to, next.before);
          } else if (drag) {
            restore(drag.id);
          }
        }}
      >
        <div
          data-board=""
          className={
            'flex h-[calc(100%-1.75rem)] gap-3 overflow-x-auto pb-2 ' +
            (active ? 'cursor-grabbing select-none [&_*]:cursor-grabbing' : '')
          }
        >
          {shown.map((column, index) => {
            const blocked =
              !!active &&
              !!positions(props, active.item, {
                from: active.from,
                target: columns[index]!,
              }).next().done;

            const target =
              active &&
              !blocked &&
              (preview?.move.to ?? active.from) === column.id;

            return (
              <Lane
                key={column.id}
                column={column}
                labels={labels}
                header={renderColumnHeader?.(column)}
                count={renderColumnCount?.(column)}
                over={!!target}
                dragging={!!active}
                blocked={blocked}
              >
                {column.items.map((item) => {
                  const id = getId(item);
                  const from = records.get(id)?.from ?? column.id;

                  const movable = columns.some(
                    (dest) =>
                      !positions(props, item, { from, target: dest }).next()
                        .done,
                  );

                  return (
                    <Card
                      key={id}
                      item={item}
                      renderLayout={props.renderCardLayout}
                      id={id}
                      label={labels.move + ' ' + getLabel(item)}
                      open={movable ? () => setDialog({ id, from }) : undefined}
                      locked={locked}
                      busy={pending?.id === id}
                      placeholder={!!active && drag?.id === id}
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
          {active && overlay !== null && (
            <div
              inert
              data-lifted=""
              data-slot="kanban-drag-overlay"
              className="border-primary/25 bg-card text-card-foreground ring-foreground/5 pointer-events-none relative rounded-lg border p-3 pe-9 text-sm wrap-anywhere shadow-xl ring-1 motion-safe:scale-[1.025] motion-safe:rotate-[1.5deg]"
            >
              {overlay === undefined ? cards.get(getId(active.item)) : overlay}
              <span className="bg-primary/10 text-primary absolute end-0.5 top-1 grid size-8 place-items-center rounded-md pointer-coarse:size-10">
                <Grip />
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <p role="status" className="text-muted-foreground pt-1 text-xs">
        {notice}
      </p>
      {selected && dialog !== null && (
        <MoveDialog
          board={props}
          labels={labels}
          id={dialog.id}
          title={labels.move + ' ' + getLabel(selected.item)}
          close={() => {
            setDialog(null);
            restore(dialog.id);
          }}
          submit={(to, before) => void commit(dialog, to, before)}
        />
      )}
    </div>
  );
}
