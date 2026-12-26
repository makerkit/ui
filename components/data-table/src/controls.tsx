import { TableSelect } from "./table-select";
import { useRef, useState } from "react";
import { Button } from "@kit/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@kit/ui/dialog";
import type { Column, Header, Table } from "@tanstack/react-table";
import type { TableView } from "./preferences";
export function label<T>(column: Column<T>) {
  const { header, meta } = column.columnDef;
  return meta?.makerkit?.label ?? (typeof header === "string" ? header : column.id);
}
export function ColumnManager<T>({
  table,
  view,
  save,
  reset,
}: {
  table: Table<T>;
  view: TableView;
  save: (view: TableView) => void;
  reset: () => void;
}) {
  "use no memo";
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const columns = table.getAllLeafColumns();
  function move(id: string, index: number) {
    const order = view.columnOrder.filter((key) => key !== id);
    order.splice(index, 0, id);
    table.setColumnOrder(order);
  }
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        size="icon-sm"
        variant="ghost"
        className="size-7 rounded-md only:border only:border-input hover:bg-muted hover:text-foreground aria-expanded:bg-muted"
        title="Columns"
        aria-label="Columns"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
          <path d="M9 4v16M15 4v16" />
        </svg>
      </Button>
      {open && (
        <Dialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) requestAnimationFrame(() => trigger.current?.focus());
          }}
        >
          <DialogContent>
            <DialogTitle>Display options</DialogTitle>
            <div className="flex flex-wrap gap-2 text-sm">
              <input
                className="min-w-0 flex-1 rounded-md border px-2 py-1.5"
                aria-label="Search columns"
                placeholder="Find a column…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <TableSelect
                label="Density"
                value={view.density}
                onChange={(density) => {
                  if (density === "standard" || density === "compact" || density === "comfortable")
                    save({ ...view, density });
                }}
                options={[
                  { value: "compact", label: "Compact" },
                  { value: "standard", label: "Standard" },
                  { value: "comfortable", label: "Comfortable" },
                ]}
              />
            </div>
            <div className="max-h-[55dvh] divide-y overflow-auto text-sm">
              {columns.map((column, index) => {
                const name = label(column);
                if (!name.toLowerCase().includes(query.toLowerCase())) return null;
                return (
                  <div
                    key={column.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("application/x-column", column.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const id = e.dataTransfer.getData("application/x-column");
                      if (view.columnOrder.includes(id)) move(id, index);
                    }}
                    className="flex items-center gap-1 py-2"
                  >
                    <span aria-hidden className="cursor-grab text-muted-foreground">
                      ⠿
                    </span>
                    <label className="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={column.getIsVisible()}
                        disabled={
                          !column.getCanHide() ||
                          column.getIsGrouped() ||
                          (column.getIsVisible() && table.getVisibleLeafColumns().length === 1)
                        }
                        onChange={column.getToggleVisibilityHandler()}
                      />
                      <span className="truncate">{name}</span>
                    </label>
                    <TableSelect
                      label={"Pin " + name}
                      className="w-24"
                      disabled={!column.getCanPin()}
                      value={column.getIsPinned() || "none"}
                      onChange={(side) =>
                        column.pin(side === "left" || side === "right" ? side : false)
                      }
                      options={[
                        { value: "none", label: "Unpinned" },
                        { value: "left", label: "Left" },
                        { value: "right", label: "Right" },
                      ]}
                    />
                    <button
                      type="button"
                      className="size-7 disabled:opacity-40"
                      aria-label={"Move " + name + " earlier"}
                      disabled={!index}
                      onClick={() => move(column.id, index - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="size-7 disabled:opacity-40"
                      aria-label={"Move " + name + " later"}
                      disabled={index === columns.length - 1}
                      onClick={() => move(column.id, index + 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="size-7"
                      aria-label={"Reset width " + name}
                      onClick={() => column.resetSize()}
                    >
                      ↺
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  reset();
                  setQuery("");
                }}
              >
                Restore defaults
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setOpen(false);
                  requestAnimationFrame(() => trigger.current?.focus());
                }}
              >
                Done
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
export function Resize<T>({ header, table }: { header: Header<T, unknown>; table: Table<T> }) {
  "use no memo";
  const column = header.column;
  if (!column.getCanResize()) return null;
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={"Resize " + label(column)}
      aria-orientation="vertical"
      aria-valuemin={column.columnDef.minSize}
      aria-valuemax={column.columnDef.maxSize}
      aria-valuenow={column.getSize()}
      className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none border-r hover:border-foreground focus:border-foreground"
      onDoubleClick={() => column.resetSize()}
      onMouseDown={header.getResizeHandler()}
      onTouchStart={header.getResizeHandler()}
      onKeyDown={(e) => {
        if (e.key === "Enter") column.resetSize();
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          table.setColumnSizing((old) => ({
            ...old,
            [column.id]: column.getSize() + (e.key === "ArrowLeft" ? -16 : 16),
          }));
        }
      }}
    />
  );
}
