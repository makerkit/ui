import type { ReactNode } from "react";

export interface KanbanColumn<T> {
  id: string;
  title: string;
  items: readonly T[];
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

export type MoveResult = "accepted" | "rejected" | "unknown";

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
  columns: readonly KanbanColumn<T>[];
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  renderCard?: (item: T) => ReactNode;
  renderColumnHeader?: (column: KanbanColumn<T>) => ReactNode;
  canMove?: (item: T, to: string, from: string) => boolean;
  beforeMove?: (move: KanbanMove, item: T) => Promise<boolean>;
  onMove?: (move: KanbanMove, item: T) => Promise<MoveResult>;
  labels?: Partial<KanbanLabels>;
  className?: string;
}

export function available<T>(column: KanbanColumn<T>) {
  return !column.error && (column.items.length > 0 || (!column.loading && !column.total));
}
export function plan<T>(
  props: KanbanProps<T>,
  id: string,
  to: string,
  beforeId: string | null,
  requestId: string,
) {
  const { columns, getId, canMove } = props;
  const source = columns.find((column) => column.items.some((item) => getId(item) === id));
  const target = columns.find((column) => column.id === to);
  if (!source || !target || !props.onMove || !available(target)) return;
  const item = source.items.find((value) => getId(value) === id);
  if (item === undefined || canMove?.(item, to, source.id) === false) return;
  const rest = target.items.filter((value) => getId(value) !== id);
  const index =
    beforeId === null ? rest.length : rest.findIndex((value) => getId(value) === beforeId);
  if (index < 0 || (source === target && source.items.indexOf(item) === index)) return;
  const previous = rest[index - 1];
  const move: KanbanMove = {
    id,
    from: source.id,
    to,
    beforeId,
    afterId: previous === undefined ? null : getId(previous),
    requestId,
  };
  return { item, move, index };
}

// Project only onto the same gap. Never resurrect a missing card or overwrite a fresh page.
export function project<T>(props: KanbanProps<T>, pending: KanbanMove | null) {
  if (!pending) return props.columns;
  const change = plan(props, pending.id, pending.to, pending.beforeId, pending.requestId);
  if (!change || change.move.from !== pending.from || change.move.afterId !== pending.afterId)
    return props.columns;
  return props.columns.map((column) => {
    if (column.id !== pending.from && column.id !== pending.to) return column;
    const items = column.items.filter((item) => props.getId(item) !== pending.id);
    if (column.id === pending.to) items.splice(change.index, 0, change.item);
    const total = (column.total ?? column.items.length) + items.length - column.items.length;
    return { ...column, items, total };
  });
}
