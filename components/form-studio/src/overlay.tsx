'use client';
import { ArrowUp, Ellipsis, GripVertical, Lock, Plus } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

import { act, afterBlock, findBlock, pathTo } from './block-actions';
import { contentNear, placeChip, type Spot } from './chip-place';
import { blocks, type BlockRef } from './contracts';
import { useDesign } from './design-context';
import { useDragHandle, useDragState } from './drag-provider';
import {
  blockElement,
  contentRect,
  height,
  width,
  type Rect,
} from './geometry';
import { InsertButton } from './insert-menu';
import type { Studio } from './model';
import { blockName, nameOf } from './names';
import { editBlocks } from './responsive';
import { SelectionHandles } from './selection-handles';

const same = (a?: BlockRef, b?: BlockRef) =>
  a?.id === b?.id && a?.page === b?.page;

export const tool =
  'grid size-6 shrink-0 place-items-center rounded text-foreground/70 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-indigo-500';

/** Everything an author can grab, drawn above the page in constant size. The
 * page itself stays free of controls, so it matches the published form. */
export function DesignOverlay({
  studio: s,
  surface,
}: {
  studio: Studio;
  surface: RefObject<HTMLElement | null>;
}) {
  const design = useDesign();
  const drag = useDragState();
  const [hover, point] = useState<BlockRef>();
  const { selection } = s.store.get();
  const chosen = selection.type === 'blocks' ? selection.blocks : [];
  const only = chosen.length === 1 ? chosen[0] : undefined;
  // A part of a question has its own ring. The block steps back.
  const part = selection.type === 'blocks' && selection.part;
  const text = selection.type === 'text' ? selection.focus : undefined;
  const active = only ?? (text && { page: text.page, id: text.id });
  const action = selection.type === 'page' && selection.part === 'action';

  const rects = useRects(surface, [
    ...chosen,
    ...(active ? [active] : []),
    ...(hover ? [hover] : []),
  ]);

  const rectOf = (ref?: BlockRef) => ref && rects.of(ref);

  useEffect(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    function move(e: PointerEvent) {
      if (e.pointerType === 'touch' || e.buttons) {
        return;
      }

      const target = e.target as HTMLElement;

      if (target.closest('[data-chrome]')) {
        return;
      }

      const block = target.closest<HTMLElement>('[data-block]');
      const page = block?.closest<HTMLElement>('[data-page]')?.dataset.page;

      const next =
        block && page ? { page, id: block.dataset.block! } : undefined;

      point((old) => (same(old, next) ? old : next));
    }

    const leave = () => point(undefined);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);

    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [surface]);

  if (drag.active) {
    return null;
  }

  const over = hover && !same(hover, active) ? hover : undefined;
  const overRect = rectOf(over);
  const activeRect = rectOf(active);

  return (
    <div
      data-chrome=""
      className="pointer-events-none absolute top-0 left-0 z-20 size-0"
    >
      {over && overRect && (
        <>
          <Outline rect={overRect} kind="hover" />
          <Gutter studio={s} block={over} rect={overRect} />
        </>
      )}
      {chosen.map((ref) => {
        const rect = rectOf(ref);

        return (
          rect && (
            <Outline
              key={ref.page + '/' + ref.id}
              rect={rect}
              kind={part ? 'text' : 'selected'}
            />
          )
        );
      })}
      {text && activeRect && <Outline rect={activeRect} kind="text" />}
      {action && <ActionOutline surface={surface} />}
      {active && activeRect && (
        <>
          <SelectionBar
            key={active.page + '/' + active.id}
            studio={s}
            block={active}
            rect={activeRect}
            surface={surface}
          />
          {only && !design.renaming && (
            <SelectionHandles
              studio={s}
              block={only}
              rect={activeRect}
              surface={surface}
              refresh={rects.refresh}
            />
          )}
          <div
            className="absolute"
            style={{
              left: Math.max(14, activeRect.left - 16),
              top: activeRect.bottom - 10,
            }}
          >
            <InsertButton
              studio={s}
              to={() => afterBlock(s, active)}
              label={'Add after ' + nameOf(s, active.page, active.id)}
              className="bg-card hover:bg-muted pointer-events-auto absolute grid size-6 -translate-x-1/2 place-items-center rounded-full border shadow-xs focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <Plus size={14} />
            </InsertButton>
          </div>
        </>
      )}
    </div>
  );
}

function Outline({
  rect,
  kind,
}: {
  rect: Rect;
  kind: 'hover' | 'selected' | 'text';
}) {
  return (
    <div
      data-outline-kind={kind}
      className={
        'absolute rounded-[7px] ' +
        {
          hover: 'ring-1 ring-indigo-400/60',
          text: 'ring-1 ring-indigo-400/60',
          selected: 'ring-2 ring-indigo-500',
        }[kind]
      }
      style={box(rect, 3)}
    />
  );
}

function ActionOutline({
  surface,
}: {
  surface: RefObject<HTMLElement | null>;
}) {
  const [rect, set] = useState<Rect>();

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = surface.current?.querySelector(
        '[data-editing=true] [data-action]',
      );

      const next = el ? contentRect(el, surface.current!) : undefined;
      set((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    });

    return () => cancelAnimationFrame(frame);
  });

  return rect ? <Outline rect={rect} kind="selected" /> : null;
}

export function box(rect: Rect, grow = 0) {
  return {
    left: rect.left - grow,
    top: rect.top - grow,
    width: width(rect) + grow * 2,
    height: height(rect) + grow * 2,
  };
}

/** A grip beside whatever is under the pointer. */
function Gutter({
  studio: s,
  block: ref,
  rect,
}: {
  studio: Studio;
  block: BlockRef;
  rect: Rect;
}) {
  const label = nameOf(s, ref.page, ref.id);
  const handle = useDragHandle({ blocks: [ref], label }, { studio: s });

  if (findBlock(s, ref)?.block.locked) {
    return null;
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      {...handle}
      aria-label={'Drag ' + label}
      title="Drag to move"
      className="text-muted-foreground hover:text-foreground hover:bg-card pointer-events-auto absolute grid h-6 w-5 cursor-grab touch-none place-items-center rounded active:cursor-grabbing"
      style={{
        ...handle.style,
        left: Math.max(0, rect.left - 22),
        top: rect.top + Math.min(2, height(rect) / 2 - 12),
      }}
      onClick={() => s.store.select(blocks(ref.page, [ref.id]))}
    >
      <GripVertical size={14} />
    </button>
  );
}

/** Grip, parent, name and menu for the selected block. It sticks to the top of
 * the surface while a tall section scrolls behind it. */
function SelectionBar({
  studio: s,
  block: ref,
  rect,
  surface,
}: {
  studio: Studio;
  block: BlockRef;
  rect: Rect;
  surface: RefObject<HTMLElement | null>;
}) {
  const design = useDesign();
  const label = nameOf(s, ref.page, ref.id);
  const handle = useDragHandle({ blocks: [ref], label }, { studio: s });
  const bar = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLButtonElement>(null);
  const [spot, set] = useState<Spot & { full: number }>();

  // Read from the page, because only the page knows where its text ended up.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = surface.current;

      if (!el || !bar.current) {
        return;
      }

      const now = bar.current.offsetWidth;
      // Without its name it cannot be measured, but it was before.
      const full = name.current ? now : (spot?.full ?? now);

      const next = {
        ...placeChip(
          rect,
          {
            full,
            compact: name.current ? now - name.current.offsetWidth : now,
            height: bar.current.offsetHeight,
          },
          {
            others: contentNear(el, rect),
            room: {
              left: 0,
              top: 0,
              right: el.scrollLeft + el.clientWidth,
              bottom: el.scrollHeight,
            },
            now: spot,
          },
        ),
        full,
      };

      if (JSON.stringify(next) !== JSON.stringify(spot)) {
        set(next);
      }
    });

    return () => cancelAnimationFrame(frame);
  });

  const path = pathTo(s, ref);
  const block = path.at(-1);
  const parent = path.at(-2);

  if (!block) {
    return null;
  }

  const renaming =
    design.renaming?.at === 'canvas' && same(design.renaming, ref);

  return (
    <div
      // Above the handles, which fill the padding and the gaps of a section.
      className="absolute z-10"
      style={{
        left: spot?.left ?? rect.left,
        top: spot?.top ?? rect.top,
        height: Math.max(28, rect.bottom - (spot?.top ?? rect.top)),
        // The first pass only measures it.
        ...(!spot && { visibility: 'hidden' }),
      }}
    >
      <div
        ref={bar}
        role="toolbar"
        aria-label={'Selected: ' + label}
        className="bg-card text-foreground pointer-events-auto sticky top-1 flex h-7 w-max items-center rounded-md border px-0.5 text-xs shadow-sm"
      >
        {block.locked ? (
          <button
            type="button"
            aria-label={'Unlock ' + label}
            title="Unlock"
            className={tool}
            onClick={() => act(s, 'lock', [ref])}
          >
            <Lock size={13} />
          </button>
        ) : (
          <button
            type="button"
            {...handle}
            aria-label={'Move ' + label}
            title="Drag to move, or press Space and use the arrow keys"
            className={tool + ' cursor-grab active:cursor-grabbing'}
          >
            <GripVertical size={14} />
          </button>
        )}
        {parent && (
          <button
            type="button"
            aria-label={'Select ' + blockName(s, ref.page, parent)}
            title={'Select ' + blockName(s, ref.page, parent)}
            className={tool}
            onClick={() => s.store.select(blocks(ref.page, [parent.id]))}
          >
            <ArrowUp size={14} />
          </button>
        )}
        {renaming && (
          <Rename studio={s} block={ref} value={block.name ?? label} />
        )}
        {!renaming && !spot?.compact && (
          <button
            ref={name}
            type="button"
            title="Double-click to rename"
            className="max-w-40 truncate rounded px-1 py-0.5 font-medium"
            onClick={() => s.store.select(blocks(ref.page, [ref.id]))}
            onDoubleClick={() => design.rename(ref)}
          >
            {label}
          </button>
        )}
        <button
          type="button"
          aria-label={'Actions for ' + label}
          aria-haspopup="menu"
          title="Actions"
          className={tool}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            design.openMenu({ x: r.left, y: r.bottom + 4, ref });
          }}
        >
          <Ellipsis size={14} />
        </button>
      </div>
    </div>
  );
}

export function Rename({
  studio: s,
  block: ref,
  value,
}: {
  studio: Studio;
  block: BlockRef;
  value: string;
}) {
  const { rename } = useDesign();
  const cancelled = useRef(false);

  return (
    <input
      autoFocus
      aria-label="Name"
      defaultValue={value}
      maxLength={80}
      className="focus:bg-muted field-sizing-content h-5 max-w-48 min-w-16 rounded px-1 text-xs font-medium outline-none"
      onFocus={(e) => e.currentTarget.select()}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();

        if (e.nativeEvent.isComposing) {
          return;
        }

        cancelled.current = e.key === 'Escape';

        if (e.key === 'Enter' || e.key === 'Escape') {
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const name = e.currentTarget.value.trim();
        rename();

        if (cancelled.current || name === value) {
          return;
        }

        s.commit(
          editBlocks(s.store.get(), [ref], (block) => {
            const { name: _, ...rest } = block;
            // An empty name goes back to describing the content.
            return name ? { ...rest, name } : rest;
          }),
        );
      }}
    />
  );
}

/** Rectangles that follow the page: React commits, late images, fonts, zoom. */
function useRects(
  surface: RefObject<HTMLElement | null>,
  refs: ReadonlyArray<BlockRef>,
) {
  const [rects, set] = useState<Record<string, Rect>>({});
  const latest = useRef(refs);
  const key = (ref: BlockRef) => ref.page + '\n' + ref.id;

  const signature = refs.map(key).join('\n');

  const refresh = useCallback(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    const next: Record<string, Rect> = {};

    for (const ref of latest.current) {
      const block = blockElement(el, ref);

      if (block) {
        next[key(ref)] = contentRect(block, el);
      }
    }

    set((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [surface]);

  useLayoutEffect(() => {
    latest.current = refs;
    const frame = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(frame);
  });

  useEffect(() => {
    const el = surface.current;

    if (!el) {
      return;
    }

    const observer = new ResizeObserver(refresh);
    observer.observe(el);

    for (const ref of latest.current) {
      const block = blockElement(el, ref);

      if (block) {
        observer.observe(block);
      }
    }

    const page = el.querySelector('[data-stage]');

    if (page) {
      observer.observe(page);
    }

    el.addEventListener('load', refresh, true);

    return () => {
      observer.disconnect();
      el.removeEventListener('load', refresh, true);
    };
  }, [surface, refresh, signature]);

  return { of: (ref: BlockRef) => rects[key(ref)], refresh };
}
