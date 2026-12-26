import { useDroppable } from "@dnd-kit/core";
import { Button } from "@kit/ui/button";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { KanbanColumn, KanbanLabels } from "./model";

export function Lane<T>({
  column,
  labels,
  header,
  children,
  over,
  blocked,
  dragging,
}: {
  column: KanbanColumn<T>;
  labels: KanbanLabels;
  header: ReactNode;
  children: ReactNode;
  over: boolean;
  blocked: boolean;
  dragging: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: "lane:" + column.id });
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef(new Map<Element, number>());
  useLayoutEffect(() => {
    const previous = positions.current;
    const next = new Map<Element, number>();
    positions.current = next;
    if (
      !list.current ||
      (!dragging && !previous.size) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    // Move the inner surface so the row stays a stable collision target.
    for (const row of list.current.children) {
      if (!(row instanceof HTMLElement)) continue;
      const top = row.offsetTop;
      if (dragging) next.set(row, top);
      const last = previous.get(row);
      const surface = row.querySelector("article");
      if (last === undefined || last === top || !surface || row.querySelector("[data-placeholder]"))
        continue;
      const offset = last - top;
      surface.animate([{ translate: "0 " + offset + "px" }, { translate: "0 0" }], {
        duration: 180,
        easing: "cubic-bezier(.2,.8,.2,1)",
      });
    }
  }, [column.items, dragging]);

  return (
    <section
      data-column={column.id}
      aria-label={column.title}
      ref={setNodeRef}
      className={
        "flex w-[min(19rem,84vw)] shrink-0 flex-col overflow-hidden rounded-xl border motion-safe:transition-colors " +
        (blocked
          ? "border-transparent bg-muted/55 opacity-50"
          : over
            ? "border-primary/30 bg-primary/5"
            : "border-transparent bg-muted/55")
      }
    >
      <header className="flex min-h-12 items-center gap-2 px-3 py-3 text-sm font-medium">
        {header ?? column.title}
        <span
          className={
            "ms-auto text-xs tabular-nums " +
            (over
              ? "rounded-md bg-primary px-2 py-0.5 text-primary-foreground"
              : "text-muted-foreground")
          }
        >
          {column.total ?? column.items.length}
        </span>
      </header>
      <div
        tabIndex={0}
        role="group"
        aria-label={column.title}
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [overflow-anchor:none] px-2 pb-3 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <ol ref={list} data-list="" className="relative flex flex-col gap-2.5 py-1">
          {children}
        </ol>
        {!column.items.length && !column.loading && !column.error && (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            {labels.empty}
          </p>
        )}
        {column.error && (
          <p role="alert" className="p-2 text-sm text-destructive">
            {column.error}
          </p>
        )}
        {column.loading ? (
          <div role="status" className="space-y-2 text-center text-xs text-muted-foreground">
            {labels.loading}
            <div className="h-24 rounded-lg bg-muted motion-safe:animate-pulse" />
          </div>
        ) : (
          column.loadMore && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-full"
              onClick={column.loadMore}
            >
              {column.error ? labels.retry : labels.more}
            </Button>
          )
        )}
      </div>
    </section>
  );
}
