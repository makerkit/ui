import type {
  ColumnDef,
  ColumnPinningState,
  ColumnSizingState,
  VisibilityState,
} from "@tanstack/react-table";
import { useMemo, useSyncExternalStore } from "react";
import { createTableViewStore, type ViewStorage } from "./view-store";

export interface TableView {
  density: "compact" | "standard" | "comfortable";
  columnOrder: string[];
  columnSizing: ColumnSizingState;
  columnVisibility: VisibilityState;
  columnPinning: ColumnPinningState;
}
export interface Preferences {
  key?: string;
  storage?: ViewStorage;
  defaults?: Partial<TableView>;
  value?: TableView;
  onChange?: (next: TableView) => void;
}
function leaves<T>(columns: ColumnDef<T>[]): { id: string; def: ColumnDef<T> }[] {
  return columns.flatMap((def) => {
    if ("columns" in def && def.columns) return leaves(def.columns);
    const id =
      def.id ??
      ("accessorKey" in def
        ? String(def.accessorKey).replaceAll(".", "_")
        : typeof def.header === "string"
          ? def.header
          : "");
    if (!id || Object.hasOwn(Object.prototype, id)) throw Error("Provide a unique safe column ID");
    return [{ id, def }];
  });
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function normalizeView<T>(columns: ColumnDef<T>[], raw: unknown): TableView {
  const view = record(raw);
  const fields = leaves(columns);
  const ids = fields.map((f) => f.id);
  const allowed = new Set(ids);
  if (allowed.size !== ids.length) throw Error("Duplicate column ID");
  const order = Array.isArray(view.columnOrder)
    ? view.columnOrder.filter((id): id is string => allowed.has(id))
    : [];
  const columnOrder = [...new Set([...order, ...ids])];
  const pins = record(view.columnPinning);
  const pinnable = new Set(fields.filter((f) => f.def.enablePinning !== false).map((f) => f.id));
  const side = (value: unknown) => (Array.isArray(value) ? new Set(value) : new Set<string>());
  const left = side(pins.left),
    right = side(pins.right);
  const columnSizing: ColumnSizingState = {},
    columnVisibility: VisibilityState = {};
  for (const { id, def } of fields) {
    if (record(view.columnVisibility)[id] === false && def.enableHiding !== false)
      columnVisibility[id] = false;
    const size = record(view.columnSizing)[id];
    if (typeof size === "number" && Number.isFinite(size) && def.enableResizing !== false)
      columnSizing[id] = Math.min(def.maxSize ?? 1200, Math.max(def.minSize ?? 80, size));
  }
  if (ids[0] && ids.every((id) => columnVisibility[id] === false)) delete columnVisibility[ids[0]];
  return {
    columnOrder,
    columnVisibility,
    columnSizing,
    density:
      view.density === "compact" || view.density === "comfortable" ? view.density : "standard",
    columnPinning: {
      left: columnOrder.filter((id) => pinnable.has(id) && left.has(id)),
      right: columnOrder.filter((id) => pinnable.has(id) && right.has(id) && !left.has(id)),
    },
  };
}
export function usePreferences<T>(columns: ColumnDef<T>[], options: Preferences = {}) {
  const { key, storage, value, defaults, onChange } = options;
  const store = useMemo(
    () => createTableViewStore({ key, storage, defaults: null }),
    [key, storage],
  );
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const view = useMemo(
    () => normalizeView(columns, value ?? snapshot ?? defaults),
    [columns, value, snapshot, defaults],
  );
  function save(next: Partial<TableView> = {}) {
    const result = normalizeView(columns, next);
    if (!value) store.set(result);
    onChange?.(result);
  }
  return { view, save, reset: () => save(defaults) };
}
