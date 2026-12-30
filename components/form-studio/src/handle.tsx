'use client';
import { useState, type CSSProperties, type ReactNode } from 'react';

/** Follow one pointer until it is released, cancelled or Escape is pressed.
 * Nothing is written before `finish(true)`. */
export function followPointer(
  e: React.PointerEvent<HTMLElement>,
  move: (delta: { x: number; y: number }, event: PointerEvent) => void,
  finish: (commit: boolean) => void,
) {
  const el: HTMLElement = e.currentTarget;
  const { pointerId, clientX, clientY } = e;
  const controller = new AbortController();
  const { signal } = controller;

  const end = (commit: boolean) => {
    if (signal.aborted) {
      return;
    }

    controller.abort();
    finish(commit);
  };

  el.setPointerCapture(pointerId);

  el.addEventListener(
    'pointermove',
    (event) =>
      move({ x: event.clientX - clientX, y: event.clientY - clientY }, event),
    { signal },
  );

  el.addEventListener('pointerup', () => end(true), { signal });
  el.addEventListener('pointercancel', () => end(false), { signal });
  el.addEventListener('lostpointercapture', () => end(false), { signal });
  window.addEventListener('blur', () => end(false), { signal });

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      end(false);
    },
    { signal, capture: true },
  );
}

/** Change an element's look during a gesture and put it back afterwards. */
export function borrowStyle(el: HTMLElement) {
  const before = el.style.cssText;

  return () => {
    el.style.cssText = before;
  };
}

/** A direct-manipulation slider. It shows the result on the real element while
 * dragging, then commits once. Arrow keys do the same without a pointer. */
export function Handle({
  label,
  value,
  min,
  max,
  unit = 'px',
  vertical = false,
  reverse = false,
  target,
  perUnit,
  preview,
  apply,
  reset,
  refresh,
  style,
  className,
  children,
  focusable = true,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  vertical?: boolean;
  /** Moving towards the start of the page increases the value. */
  reverse?: boolean;
  target: () => HTMLElement | undefined;
  /** Screen pixels that make up one unit. */
  perUnit: (el: HTMLElement) => number;
  preview: (el: HTMLElement, value: number) => void;
  /** `gesture` is one undo step on its own; arrow keys within a pause join. */
  apply: (value: number, gesture: boolean) => void;
  reset?: (() => void) | undefined;
  refresh: () => void;
  style: CSSProperties;
  className?: string;
  children?: ReactNode;
  focusable?: boolean;
}) {
  const [live, show] = useState<number>();
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

  return (
    <div
      data-chrome=""
      data-edit-action=""
      role="slider"
      tabIndex={focusable ? 0 : -1}
      aria-hidden={focusable ? undefined : true}
      aria-label={label}
      aria-valuenow={clamp(live ?? value)}
      aria-valuetext={clamp(live ?? value) + (unit === '%' ? '%' : ' ' + unit)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      style={style}
      className={
        'group/handle pointer-events-auto absolute flex touch-none items-center justify-center rounded select-none focus-visible:outline-2 focus-visible:outline-indigo-500 ' +
        (vertical ? 'cursor-row-resize ' : 'cursor-col-resize ') +
        (className ?? '')
      }
      onDoubleClick={() => reset?.()}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 1;

        const delta = {
          ArrowRight: step,
          ArrowUp: step,
          ArrowLeft: -step,
          ArrowDown: -step,
        }[e.key];

        if (delta === undefined) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        apply(clamp(value + delta), false);
      }}
      onPointerDown={(e) => {
        const el = target();

        if (e.button !== 0 || !el) {
          return;
        }

        e.stopPropagation();
        const restore = borrowStyle(el);
        const scale = perUnit(el) || 1;
        let next = value;

        followPointer(
          e,
          (delta) => {
            const moved = (vertical ? delta.y : delta.x) * (reverse ? -1 : 1);
            next = clamp(value + moved / scale);
            show(next);
            preview(el, next);
            refresh();
          },
          (commit) => {
            restore();
            show(undefined);

            if (commit && next !== clamp(value)) {
              apply(next, true);
            }

            refresh();
          },
        );
      }}
    >
      {children}
      {live !== undefined && (
        <span className="absolute -top-7 z-10 rounded bg-indigo-600 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-white tabular-nums">
          {live}
          {unit}
        </span>
      )}
    </div>
  );
}
