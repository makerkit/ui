import type { ComponentProps, ReactNode } from 'react';

import type { Button } from '@kit/ui/button';

export interface KanbanColumn<T> {
  id: string;
  title: string;
  items: ReadonlyArray<T>;
  total?: number;
  loading?: boolean;
  error?: string;
  loadMore?: () => void;
}

export interface KanbanMove {
  requestId: string;
  id: string;
  from: string;
  to: string;
  beforeId: string | null;
  afterId: string | null;
}

export type KanbanPlacement = Omit<KanbanMove, 'requestId'>;

export type MoveResult = 'accepted' | 'rejected' | 'unknown';

export interface KanbanLabels {
  board: string;
  empty: string;
  more: string;
  retry: string;
  loading: string;
  cancel: string;
  destination: string;
  position: string;
  first: string;
  move: string;
  pending: string;
  drag: string;
  cancelled: string;
  after: (label: string) => string;
  announce: (result: MoveResult, item: string, column: string) => string;
}

export interface KanbanProps<T> {
  columns: ReadonlyArray<KanbanColumn<T>>;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  renderCard?: (item: T) => ReactNode;
  /** Arrange the card and its one authorized move button. The board keeps
   * the draggable surface and collision target outside this layout. */
  renderCardLayout?: (
    item: T,
    parts: {
      content: ReactNode;
      handle:
        | ((render?: ComponentProps<typeof Button>['render']) => ReactNode)
        | undefined;
      busy: boolean;
      locked: boolean;
    },
  ) => ReactNode;
  /** Inert preview. Return undefined for the card or null for no overlay. */
  renderDragOverlay?: (item: T) => ReactNode;
  translate?: (label: string, count?: number) => string;
  renderColumnHeader?: (column: KanbanColumn<T>) => ReactNode;
  /** Return undefined for the built-in count, null for none. */
  renderColumnCount?: (column: KanbanColumn<T>) => ReactNode;
  /** Synchronous rule for the visible insertion gap after removing the card. */
  canPlace?: (placement: Readonly<KanbanPlacement>, item: T) => boolean;
  canMove?: (item: T, to: string, from: string) => boolean;
  beforeMove?: (move: KanbanMove, item: T) => Promise<boolean>;
  onMove?: (move: KanbanMove, item: T) => Promise<MoveResult>;
  labels?: Partial<KanbanLabels>;
  className?: string;
}

export function available<T>(column: KanbanColumn<T>) {
  return (
    !column.error &&
    (column.items.length > 0 || (!column.loading && !column.total))
  );
}
// Iterate lazily so a grip only needs to find one legal position.
export function* positions<T>(
  props: KanbanProps<T>,
  item: T,
  { from, target }: { from: string; target: KanbanColumn<T> },
) {
  const { getId, canMove, canPlace } = props;
  const to = target.id;

  if (
    !props.onMove ||
    !available(target) ||
    canMove?.(item, to, from) === false
  ) {
    return;
  }

  const id = getId(item);
  let previous: T | undefined;
  let unchanged = false;
  let index = 0;

  for (let i = 0; i <= target.items.length; i++) {
    const next = target.items[i];
    const beforeId = next === undefined ? null : getId(next);

    if (beforeId === id) {
      unchanged = true;
      continue;
    }

    if (!unchanged) {
      const placement: KanbanPlacement = {
        id,
        from,
        to,
        beforeId,
        afterId: previous === undefined ? null : getId(previous),
      };

      if (canPlace?.(placement, item) !== false) {
        yield { placement, previous, index };
      }
    }

    previous = next;
    unchanged = false;
    index++;
  }
}

export function plan<T>(
  props: KanbanProps<T>,
  id: string,
  {
    to,
    beforeId,
    requestId,
  }: { to: string; beforeId: string | null; requestId: string },
) {
  const { columns, getId } = props;

  const source = columns.find((column) =>
    column.items.some((item) => getId(item) === id),
  );

  const target = columns.find((column) => column.id === to);

  if (!source || !target) {
    return;
  }

  const item = source.items.find((value) => getId(value) === id);

  if (item === undefined) {
    return;
  }

  for (const { placement, index } of positions(props, item, {
    from: source.id,
    target,
  })) {
    if (placement.beforeId === beforeId) {
      return { item, move: { ...placement, requestId }, index };
    }
  }
}

// Project only onto the same gap. Never resurrect a missing card or overwrite a fresh page.
export function project<T>(props: KanbanProps<T>, pending: KanbanMove | null) {
  if (!pending) {
    return props.columns;
  }

  const change = plan(props, pending.id, {
    to: pending.to,
    beforeId: pending.beforeId,
    requestId: pending.requestId,
  });

  if (
    !change ||
    change.move.from !== pending.from ||
    change.move.afterId !== pending.afterId
  ) {
    return props.columns;
  }

  return props.columns.map((column) => {
    if (column.id !== pending.from && column.id !== pending.to) {
      return column;
    }

    const items = column.items.filter(
      (item) => props.getId(item) !== pending.id,
    );

    if (column.id === pending.to) {
      items.splice(change.index, 0, change.item);
    }

    if (column.total === undefined && column.loadMore) {
      return { ...column, items };
    }

    const total =
      (column.total ?? column.items.length) +
      items.length -
      column.items.length;

    return { ...column, items, total };
  });
}
