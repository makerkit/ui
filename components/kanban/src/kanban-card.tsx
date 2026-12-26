import { useDraggable } from "@dnd-kit/core";
import { Button } from "@kit/ui/button";
import type { ReactNode } from "react";

export function Card({
  id,
  label,
  children,
  open,
  locked,
  busy,
  placeholder,
}: {
  id: string;
  label: string;
  children: ReactNode;
  open: (() => void) | undefined;
  locked: boolean;
  busy: boolean;
  placeholder: boolean;
}) {
  const drag = useDraggable({ id, disabled: locked || !open });
  return (
    <li data-card={id} aria-busy={busy} className="relative list-none">
      {placeholder && (
        <div
          data-placeholder=""
          aria-hidden="true"
          className="absolute inset-0 rounded-lg border border-dashed border-primary/40 bg-primary/5"
        />
      )}
      <article
        ref={drag.setNodeRef}
        onPointerDown={(event) => {
          if (!open || locked || event.pointerType !== "mouse" || event.defaultPrevented) return;
          if (!(event.target instanceof Element)) return;
          const control = event.target.closest(
            "button, a, input, textarea, select, label, summary, [contenteditable], [role], [tabindex], [data-no-drag]",
          );
          if (control && event.currentTarget.contains(control)) return;
          drag.listeners?.onPointerDown?.(event);
        }}
        className={
          "relative rounded-lg border bg-card text-card-foreground shadow-xs motion-safe:transition-shadow hover:shadow-sm focus-within:ring-2 focus-within:ring-ring " +
          (placeholder
            ? "invisible"
            : busy
              ? "opacity-60"
              : open && !locked
                ? "cursor-grab select-none"
                : "")
        }
      >
        <div className="min-w-0 p-3 pe-9 text-sm wrap-anywhere">{children}</div>
        {open && (
          <Button
            ref={drag.setActivatorNodeRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute end-0.5 top-1 size-8 touch-none cursor-grab text-muted-foreground active:cursor-grabbing pointer-coarse:size-10"
            aria-label={label}
            aria-haspopup="dialog"
            aria-disabled={locked}
            data-handle={id}
            {...drag.listeners}
            onClick={() => {
              if (!locked) open();
            }}
          >
            <Grip />
          </Button>
        )}
      </article>
    </li>
  );
}

export function Grip() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      {[3, 8, 13].map((y) => (
        <g key={y}>
          <circle cx="5.5" cy={y} r="1.35" />
          <circle cx="10.5" cy={y} r="1.35" />
        </g>
      ))}
    </svg>
  );
}
