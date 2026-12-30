import { useDraggable } from '@dnd-kit/core';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import type { KanbanProps } from './model';

export function Card<T>({
  item,
  renderLayout,
  id,
  label,
  children,
  open,
  locked,
  busy,
  placeholder,
}: {
  item: T;
  renderLayout: KanbanProps<T>['renderCardLayout'];
  id: string;
  label: string;
  children: ReactNode;
  open: (() => void) | undefined;
  locked: boolean;
  busy: boolean;
  placeholder: boolean;
}) {
  const { setActivatorNodeRef, listeners, setNodeRef } = useDraggable({
    id,
    disabled: locked || !open,
  });

  function handle(
    render?: ComponentProps<typeof Button>['render'],
    floating = false,
  ) {
    if (!open) {
      return null;
    }

    return (
      <Button
        ref={setActivatorNodeRef}
        type="button"
        variant="ghost"
        size={render ? 'sm' : 'icon-sm'}
        className={
          'text-muted-foreground cursor-grab touch-none active:cursor-grabbing ' +
          (floating ? 'absolute end-0.5 top-1 ' : '') +
          (render ? 'pointer-coarse:min-h-10' : 'size-8 pointer-coarse:size-10')
        }
        aria-label={label}
        aria-haspopup="dialog"
        aria-disabled={locked}
        data-handle={id}
        {...listeners}
        render={render}
        onClick={() => {
          if (!locked) {
            open();
          }
        }}
      >
        {render ? undefined : <Grip />}
      </Button>
    );
  }

  const layout = renderLayout?.(item, {
    content: children,
    handle: open ? (render) => handle(render) : undefined,
    busy,
    locked,
  });

  const cardStyle = () => {
    if (placeholder) {
      return 'invisible';
    }

    if (busy) {
      return 'opacity-60';
    }

    if (open && !locked) {
      return 'cursor-grab select-none';
    }

    return '';
  };

  return (
    <li data-card={id} aria-busy={busy} className="relative list-none">
      {placeholder && (
        <div
          data-placeholder=""
          aria-hidden="true"
          className="border-primary/40 bg-primary/5 absolute inset-0 rounded-lg border border-dashed"
        />
      )}
      <article
        ref={setNodeRef}
        onPointerDown={(event) => {
          if (
            !open ||
            locked ||
            event.pointerType !== 'mouse' ||
            event.defaultPrevented
          ) {
            return;
          }

          if (!(event.target instanceof Element)) {
            return;
          }

          const control = event.target.closest(
            'button, a, input, textarea, select, label, summary, [contenteditable], [role], [tabindex], [data-no-drag]',
          );

          if (control && event.currentTarget.contains(control)) {
            return;
          }

          listeners?.onPointerDown?.(event);
        }}
        className={
          'bg-card text-card-foreground focus-within:ring-ring relative rounded-lg border shadow-xs focus-within:ring-2 hover:shadow-sm motion-safe:transition-shadow ' +
          cardStyle()
        }
      >
        {layout === undefined ? (
          <>
            <div className="min-w-0 p-3 pe-9 text-sm wrap-anywhere">
              {children}
            </div>
            {handle(undefined, true)}
          </>
        ) : (
          layout
        )}
      </article>
    </li>
  );
}

export function Grip() {
  return (
    <svg
      className="size-4"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="currentColor"
    >
      {[3, 8, 13].map((y) => (
        <g key={y}>
          <circle cx="5.5" cy={y} r="1.35" />
          <circle cx="10.5" cy={y} r="1.35" />
        </g>
      ))}
    </svg>
  );
}
