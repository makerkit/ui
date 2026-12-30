import { useDroppable } from '@dnd-kit/core';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import type { KanbanColumn, KanbanLabels } from './model';

export function Lane<T>({
  column,
  labels,
  header,
  count,
  children,
  over,
  blocked,
  dragging,
}: {
  column: KanbanColumn<T>;
  labels: KanbanLabels;
  header: ReactNode;
  count: ReactNode;
  children: ReactNode;
  over: boolean;
  blocked: boolean;
  dragging: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: 'lane:' + column.id });
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef(new Map<Element, number>());

  useLayoutEffect(() => {
    const previous = positions.current;
    const next = new Map<Element, number>();
    positions.current = next;

    if (
      !list.current ||
      (!dragging && !previous.size) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    // Move the inner surface so the row stays a stable collision target.
    for (const row of list.current.children) {
      if (!(row instanceof HTMLElement)) {
        continue;
      }

      const top = row.offsetTop;

      if (dragging) {
        next.set(row, top);
      }

      const last = previous.get(row);
      const surface = row.querySelector('article');

      if (
        last === undefined ||
        last === top ||
        !surface ||
        row.querySelector('[data-placeholder]')
      ) {
        continue;
      }

      const offset = last - top;

      surface.animate(
        [{ translate: '0 ' + offset + 'px' }, { translate: '0 0' }],
        {
          duration: 180,
          easing: 'cubic-bezier(.2,.8,.2,1)',
        },
      );
    }
  }, [column.items, dragging]);

  const columnStyle = () => {
    if (blocked) {
      return 'bg-muted/55 border-transparent opacity-50';
    }

    if (over) {
      return 'border-primary/30 bg-primary/5';
    }

    return 'bg-muted/55 border-transparent';
  };

  return (
    <section
      data-column={column.id}
      data-slot="kanban-column"
      aria-label={column.title}
      ref={setNodeRef}
      className={
        'flex w-[min(19rem,84vw)] shrink-0 flex-col overflow-hidden rounded-xl border motion-safe:transition-colors ' +
        columnStyle()
      }
    >
      <header className="flex min-h-12 items-center gap-2 px-3 py-3 text-sm font-medium">
        {header ?? column.title}
        {count !== null && (
          <span
            data-slot="kanban-column-count"
            className={
              'ms-auto text-xs tabular-nums ' +
              (over
                ? 'bg-primary text-primary-foreground rounded-md px-2 py-0.5'
                : 'text-muted-foreground')
            }
          >
            {count === undefined
              ? (column.total ?? column.items.length)
              : count}
          </span>
        )}
      </header>
      <div
        tabIndex={0}
        role="group"
        aria-label={column.title}
        className="focus-visible:ring-ring min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 pb-3 [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-inset"
      >
        <ol
          ref={list}
          data-list=""
          className="relative flex flex-col gap-2.5 py-1"
        >
          {children}
        </ol>
        {!column.items.length && !column.loading && !column.error && (
          <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
            {labels.empty}
          </p>
        )}
        {column.error && (
          <p role="alert" className="text-destructive p-2 text-sm">
            {column.error}
          </p>
        )}
        {column.loading ? (
          <div
            role="status"
            className="text-muted-foreground space-y-2 text-center text-xs"
          >
            {labels.loading}
            <div className="bg-muted h-24 rounded-lg motion-safe:animate-pulse" />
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
