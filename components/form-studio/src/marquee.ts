// Drag across the page to select whole blocks. Works in content coordinates,
// so scrolling while dragging keeps the starting corner in place.
import { useEffect, useRef, useState, type RefObject } from 'react';

import { selectedIds, type BlockRef } from './contracts';
import { swallowClick } from './drag-session';
import { measure, type Box, type Rect } from './geometry';
import type { Studio } from './model';

const START = 6;

const touches = (a: Rect, b: Rect) =>
  a.right >= b.left &&
  a.left <= b.right &&
  a.bottom >= b.top &&
  a.top <= b.bottom;

/** Leaves under the marquee. A group whose leaves are all hit counts as one. */
export function blocksWithin(
  boxes: ReadonlyArray<Box>,
  area: Rect,
): Array<string> {
  return boxes.flatMap((box) => {
    if (!box.children.length) {
      return touches(box.rect, area) ? [box.id!] : [];
    }

    const inner = blocksWithin(box.children, area);

    const all =
      inner.length === box.children.length &&
      box.children.every((c, i) => c.id === inner[i]);

    return all && box.children.length > 1 ? [box.id!] : inner;
  });
}

export function useMarquee(
  studio: Studio,
  surface: RefObject<HTMLElement | null>,
) {
  const [area, draw] = useState<Rect>();
  const latest = useRef(studio);

  useEffect(() => {
    latest.current = studio;
  });

  useEffect(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    let stop = () => {};

    function down(e: PointerEvent) {
      const target = e.target as HTMLElement;
      const page = target.closest<HTMLElement>('[data-page]');

      if (
        !page ||
        e.button !== 0 ||
        e.pointerType === 'touch' ||
        e.shiftKey ||
        e.metaKey ||
        e.ctrlKey ||
        target.closest(
          '[data-chrome],[data-drag-source],[data-writer],button,a,select,[role=slider]',
        )
      ) {
        return;
      }

      // Dragging inside text selects text, until it leaves the block.
      const block = target
        .closest('input,textarea,[contenteditable=true]')
        ?.closest<HTMLElement>('[data-block]');

      start({
        scroller: el!,
        page: page.dataset.page!,
        e,
        own: block?.getBoundingClientRect(),
      });
    }

    function start({
      scroller,
      page,
      e,
      own,
    }: {
      scroller: HTMLElement;
      page: string;
      e: PointerEvent;
      own: DOMRect | undefined;
    }) {
      const controller = new AbortController();
      const { signal } = controller;
      const s = latest.current;
      const { definition, presentation, selection } = s.store.get();
      let boxes: Array<Box> | undefined;
      let frame = 0;
      let last = { x: e.clientX, y: e.clientY };

      const place = ({ x, y }: typeof last) => {
        const r = scroller.getBoundingClientRect();

        return {
          x: x - r.left + scroller.scrollLeft,
          y: y - r.top + scroller.scrollTop,
        };
      };

      const from = place(last);

      const update = () => {
        frame = requestAnimationFrame(update);
        const r = scroller.getBoundingClientRect();

        if (last.y > r.bottom - 36) {
          scroller.scrollTop += 12;
        }

        if (last.y < r.top + 36) {
          scroller.scrollTop -= 12;
        }

        const to = place(last);

        const next = {
          left: Math.min(from.x, to.x),
          right: Math.max(from.x, to.x),
          top: Math.min(from.y, to.y),
          bottom: Math.max(from.y, to.y),
        };

        draw(next);
        const ids = blocksWithin(boxes!, next);

        const current = selectedIds(s.store.get().selection, page);

        if (ids.join('\n') === current.join('\n')) {
          return;
        }

        const [first, ...rest] = ids.map((id): BlockRef => ({ page, id }));

        s.store.select(
          first
            ? { type: 'blocks', blocks: [first, ...rest], anchor: first }
            : { type: 'page', page },
        );
      };

      const end = (keep: boolean) => {
        controller.abort();
        cancelAnimationFrame(frame);
        draw(undefined);

        if (!boxes) {
          return;
        }

        swallowClick();

        if (!keep) {
          s.store.select(selection);
        }
      };

      stop();
      stop = () => end(false);

      window.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerId !== e.pointerId) {
            return;
          }

          if (!event.buttons) {
            return end(!!boxes);
          }

          last = { x: event.clientX, y: event.clientY };

          if (boxes) {
            return event.preventDefault();
          }

          const far = Math.hypot(last.x - e.clientX, last.y - e.clientY);

          if (
            far < START ||
            (own && last.y > own.top - 3 && last.y < own.bottom + 3)
          ) {
            return;
          }

          s.store.flush();

          boxes =
            measure(scroller, { definition, presentation }, false).pages.find(
              (p) => p.page === page,
            )?.children ?? [];

          window.getSelection()?.removeAllRanges();
          (document.activeElement as HTMLElement | null)?.blur();
          scroller.focus({ preventScroll: true });
          update();
        },
        { signal, capture: true },
      );

      window.addEventListener('pointerup', () => end(true), {
        signal,
        capture: true,
      });

      window.addEventListener('pointercancel', () => end(false), { signal });

      window.addEventListener(
        'selectstart',
        (event) => {
          if (boxes) {
            event.preventDefault();
          }
        },
        { signal, capture: true },
      );

      window.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape' || !boxes) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          end(false);
        },
        { signal, capture: true },
      );
    }

    el.addEventListener('pointerdown', down);

    return () => {
      el.removeEventListener('pointerdown', down);
      stop();
    };
  }, [surface]);

  return area;
}
