'use client';
import { Plus } from 'lucide-react';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

import {
  blockStyle,
  columnWeights,
  imageSource,
  type FormBlockStyle as Style,
} from '@kit/forms/model';

import { act, findBlock, isGrid } from './block-actions';
import type { BlockRef } from './contracts';
import { useDesign } from './design-context';
import {
  blockElement,
  contentRect,
  height,
  width,
  type Rect,
} from './geometry';
import { borrowStyle, followPointer, Handle } from './handle';
import type { Studio } from './model';
import { editStyle } from './responsive';

const pill =
  'block rounded-full bg-indigo-500 ring-2 ring-white dark:ring-slate-900 ';

type Track = { left: number; right: number };

/** What only the DOM knows: where the tracks and gaps ended up. */
type Shape = {
  zoom: number;
  grid?: Rect;
  tracks: Array<Track>;
  gaps: Array<Rect>;
  /** Width a block may take in its container, unzoomed. */
  room: number;
};

function shapeOf(
  surface: HTMLElement,
  ref: BlockRef,
  grid: BlockRef | undefined,
): Shape | undefined {
  const el = blockElement(surface, ref);

  if (!el) {
    return;
  }

  const zoom = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
  const outer = el.parentElement!;
  const css = getComputedStyle(outer);

  const room =
    outer.clientWidth -
    parseFloat(css.paddingLeft) -
    parseFloat(css.paddingRight);

  const shape: Shape = { zoom, room, tracks: [], gaps: [] };
  const gridEl = grid && blockElement(surface, grid);

  if (gridEl) {
    const rect = contentRect(gridEl, surface);
    const style = getComputedStyle(gridEl);

    let x =
      rect.left +
      (parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth)) *
        zoom;

    const gap = (parseFloat(style.columnGap) || 0) * zoom;
    shape.grid = rect;

    if (style.display === 'grid') {
      for (const size of style.gridTemplateColumns.split(' ')) {
        const w = parseFloat(size) * zoom;

        if (!Number.isFinite(w)) {
          break;
        }

        shape.tracks.push({ left: x, right: x + w });
        x += w + gap;
      }
    }
  }

  const kids = [...el.children].filter((x) => x.matches('[data-block]'));

  for (const [i, kid] of kids.entries()) {
    const next = kids[i + 1];

    if (!next) {
      break;
    }

    const a = contentRect(kid, surface);
    const b = contentRect(next, surface);

    if (b.top >= a.bottom - 1) {
      shape.gaps.push({
        left: Math.min(a.left, b.left),
        right: Math.max(a.right, b.right),
        top: a.bottom,
        bottom: b.top,
      });
    }
  }

  return shape;
}

export function SelectionHandles({
  studio: s,
  block: ref,
  rect,
  surface,
  refresh: refreshOutline,
}: {
  studio: Studio;
  block: BlockRef;
  rect: Rect;
  surface: RefObject<HTMLElement | null>;
  refresh: () => void;
}) {
  const { size } = useDesign();
  const { styles } = s.presentation.theme;
  const found = findBlock(s, ref);
  const parent = found?.parent;

  const gridBlock = [found?.block, parent].find((b) => isGrid(b, styles));

  const gridRef = gridBlock && { page: ref.page, id: gridBlock.id };
  const [shape, set] = useState<Shape>();

  const latest = useRef({ ref, gridRef });

  const remeasure = useCallback(() => {
    const { ref, gridRef } = latest.current;
    const next = shapeOf(surface.current!, ref, gridRef);
    set((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [surface]);

  // Measured after every commit and every step of a gesture, like the outline.
  useLayoutEffect(() => {
    latest.current = { ref, gridRef };
    remeasure();
  });

  // Columns change inside an outline that stays the same.
  const refresh = () => {
    refreshOutline();
    remeasure();
  };

  if (!found || !shape || found.block.locked) {
    return null;
  }

  const { block } = found;
  const v = blockStyle(block, size, styles);
  const { zoom } = shape;
  const target = () => blockElement(surface.current, ref);

  const save = (
    to: BlockRef,
    delta: Parameters<typeof editStyle>[2]['delta'],
    once = true,
  ) => {
    s.store.flush();
    const edit = editStyle(s.store.get(), [to], { size, delta });

    if (once) {
      delete edit.typing;
    }

    s.commit(edit);
  };

  const w = Math.round(width(rect) / zoom);
  const h = Math.round(height(rect) / zoom);
  const column = isGrid(parent, styles);
  const picture = block.kind === 'image';
  const src = imageSource(v.source || block.src);

  const cropped =
    picture && !!src && (v.fit ?? block.fit ?? 'cover') === 'cover';

  return (
    <>
      {block.kind === 'group' && (
        <Spacing
          rect={rect}
          shape={shape}
          values={v}
          group={v.flow !== 'row'}
          target={target}
          refresh={refresh}
          save={(delta, once) => save(ref, delta, once)}
        />
      )}
      {!column && (
        <Handle
          label="Width"
          value={w}
          min={24}
          max={Math.max(24, Math.round(shape.room))}
          target={target}
          perUnit={() => zoom}
          preview={(el, n) => {
            el.style.width = n + 'px';
            el.style.flexGrow = '0';
          }}
          apply={(n, once) =>
            // The last few pixels mean "as wide as there is room for".
            n >= shape.room - 6
              ? save(
                  ref,
                  size === 'desktop'
                    ? {
                        width: undefined,
                        widthValue: undefined,
                        grow: undefined,
                      }
                    : { width: 'fill', widthValue: undefined, grow: undefined },
                  once,
                )
              : save(ref, { width: 'px', widthValue: n, grow: 0 }, once)
          }
          reset={() =>
            save(ref, {
              width: undefined,
              widthValue: undefined,
              grow: undefined,
            })
          }
          refresh={refresh}
          className="h-8 w-3 -translate-x-1/2 -translate-y-1/2"
          style={{ left: rect.right + 3, top: (rect.top + rect.bottom) / 2 }}
        >
          <span className={pill + 'h-5 w-1.5'} />
        </Handle>
      )}
      {block.kind !== 'slot' && block.kind !== 'divider' && (
        <Handle
          label={block.kind === 'group' ? 'Minimum height' : 'Height'}
          vertical
          value={
            block.kind === 'group' ? h : (v.height ?? (picture ? 160 : 24))
          }
          min={block.kind === 'group' ? 0 : 4}
          max={960}
          target={target}
          perUnit={() => zoom}
          preview={(el, n) => {
            if (block.kind === 'group') {
              el.style.minHeight = n + 'px';
            } else {
              el.style.setProperty('--live-height', n + 'px');
            }
          }}
          apply={(n, once) =>
            save(
              ref,
              block.kind === 'group' ? { minHeight: n } : { height: n },
              once,
            )
          }
          reset={() =>
            save(
              ref,
              block.kind === 'group'
                ? { minHeight: undefined }
                : { height: undefined },
            )
          }
          refresh={refresh}
          className="h-3 w-8 -translate-x-1/2 -translate-y-1/2"
          style={{ left: (rect.left + rect.right) / 2, top: rect.bottom + 3 }}
        >
          <span className={pill + 'h-1.5 w-5'} />
        </Handle>
      )}
      {cropped && (
        <Focal
          x={v.focalX ?? 50}
          y={v.focalY ?? 50}
          rect={rect}
          target={() => target()?.querySelector('img') ?? undefined}
          save={(delta, once) => save(ref, delta, once)}
        />
      )}
      {gridBlock && gridRef && shape.grid && (
        <Rails
          studio={s}
          grid={gridRef}
          rect={shape.grid}
          tracks={shape.tracks}
          weights={columnWeights(blockStyle(gridBlock, size, styles))}
          columns={gridBlock.children?.map((c) => c.id) ?? []}
          target={() => blockElement(surface.current, gridRef)}
          refresh={refresh}
          save={(delta, once) => save(gridRef, delta, once)}
        />
      )}
    </>
  );
}

/** The gutter between two columns moves the edge they share. */
function Rails({
  studio: s,
  grid,
  rect,
  tracks,
  weights,
  columns,
  target,
  refresh,
  save,
}: {
  studio: Studio;
  grid: BlockRef;
  rect: Rect;
  tracks: Array<Track>;
  weights: Array<number>;
  columns: Array<string>;
  target: () => HTMLElement | undefined;
  refresh: () => void;
  save: (delta: Style, once: boolean) => void;
}) {
  // Stacked columns have no shared edge to move.
  if (tracks.length !== weights.length) {
    return null;
  }

  const sum = weights.reduce((a, b) => a + b, 0);
  const room = tracks.reduce((n, t) => n + t.right - t.left, 0);

  const add =
    'bg-card hover:bg-muted pointer-events-auto absolute grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border shadow-xs focus-visible:outline-2 focus-visible:outline-indigo-500';

  return (
    <>
      {tracks.slice(0, -1).map((track, i) => {
        const next = tracks[i + 1]!;
        const x = (track.right + next.left) / 2;
        const pair = weights[i]! + weights[i + 1]!;
        const value = (weights[i]! * 100) / pair;

        const split = (n: number) => {
          const list = [...weights];
          list[i] = Math.round((pair * n) / 10) / 10 || 0.1;
          list[i + 1] = Math.round((pair - list[i]!) * 100) / 100;
          return list;
        };

        const two = weights.length === 2;

        return (
          <Handle
            key={i}
            label={
              two
                ? 'Column widths'
                : 'Width of columns ' + (i + 1) + ' and ' + (i + 2)
            }
            unit="%"
            value={value}
            min={10}
            max={90}
            target={target}
            perUnit={() => (room * pair) / sum / 100}
            preview={(el, n) => {
              el.style.gridTemplateColumns = split(n)
                .map((t) => 'minmax(0,' + t + 'fr)')
                .join(' ');
            }}
            apply={(n, once) =>
              save(two ? { ratio: n } : { tracks: split(n) }, once)
            }
            reset={() =>
              save(two ? { ratio: 50 } : { tracks: weights.map(() => 1) }, true)
            }
            refresh={refresh}
            className="w-4 -translate-x-1/2"
            style={{ left: x, top: rect.top, height: height(rect) }}
          >
            <span className="h-full w-px bg-indigo-400/60 group-hover/handle:w-0.5 group-hover/handle:bg-indigo-500" />
            <span className={pill + 'absolute h-7 w-1.5'} />
          </Handle>
        );
      })}
      {weights.length < 12 && (
        <button
          type="button"
          data-chrome=""
          aria-label="Add column"
          title="Add column"
          className={add}
          style={{ left: rect.right + 3, top: rect.top + 10 }}
          onClick={() => {
            const last = columns.at(-1);

            if (last) {
              act(s, 'column-after', [{ page: grid.page, id: last }]);
            }
          }}
        >
          <Plus size={12} />
        </button>
      )}
    </>
  );
}

const edges = ['top', 'right', 'bottom', 'left'] as const;

/** Padding along the inside edges, and the space between stacked blocks. */
function Spacing({
  rect,
  shape,
  values: v,
  group,
  target,
  refresh,
  save,
}: {
  rect: Rect;
  shape: Shape;
  values: Style;
  group: boolean;
  target: () => HTMLElement | undefined;
  refresh: () => void;
  save: (delta: Style, once: boolean) => void;
}) {
  const { zoom } = shape;
  const gap = v.rowGap ?? v.gap ?? 12;

  const tint =
    'rounded-none hover:bg-indigo-500/15 focus-visible:bg-indigo-500/15 active:bg-indigo-500/15';

  return (
    <>
      {edges.map((edge) => {
        const vertical = edge === 'top' || edge === 'bottom';
        const value = v.sides?.[edge] ?? v.padding ?? 0;
        const thick = Math.max(6, Math.min(value * zoom, 48));

        return (
          <Handle
            key={edge}
            label={edge[0]!.toUpperCase() + edge.slice(1) + ' padding'}
            vertical={vertical}
            reverse={edge === 'bottom' || edge === 'right'}
            value={value}
            min={0}
            max={200}
            target={target}
            perUnit={() => zoom}
            preview={(el, n) => {
              el.style.setProperty('padding-' + edge, n + 'px');
            }}
            apply={(n, once) =>
              save({ sides: { ...v.sides, [edge]: n } }, once)
            }
            refresh={refresh}
            className={tint}
            style={{
              left: edge === 'right' ? rect.right - thick : rect.left,
              top: edge === 'bottom' ? rect.bottom - thick : rect.top,
              width: vertical ? width(rect) : thick,
              height: vertical ? thick : height(rect),
            }}
          />
        );
      })}
      {group &&
        shape.gaps.map((g, i) => {
          const thick = Math.max(6, height(g));

          return (
            <Handle
              key={i}
              focusable={!i}
              label="Space between"
              vertical
              value={gap}
              min={0}
              max={120}
              target={target}
              perUnit={() => zoom}
              preview={(el, n) => {
                el.style.rowGap = n + 'px';
              }}
              apply={(n, once) =>
                save(v.rowGap === undefined ? { gap: n } : { rowGap: n }, once)
              }
              refresh={refresh}
              className={tint}
              style={{
                left: g.left,
                width: width(g),
                top: (g.top + g.bottom - thick) / 2,
                height: thick,
              }}
            />
          );
        })}
    </>
  );
}

/** The point of a cropped picture that stays in view at every size. */
function Focal({
  x,
  y,
  rect,
  target,
  save,
}: {
  x: number;
  y: number;
  rect: Rect;
  target: () => HTMLElement | undefined;
  save: (delta: Style, once: boolean) => void;
}) {
  const [live, show] = useState<{ x: number; y: number }>();
  const at = live ?? { x, y };
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  return (
    <button
      type="button"
      data-chrome=""
      aria-label={'Focal point, ' + at.x + '% across, ' + at.y + '% down'}
      title="Drag to choose what stays in view"
      className="pointer-events-auto absolute grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none place-items-center rounded-full border-2 border-white bg-black/25 shadow-md focus-visible:outline-2 focus-visible:outline-indigo-500"
      style={{
        left: rect.left + (width(rect) * at.x) / 100,
        top: rect.top + (height(rect) * at.y) / 100,
      }}
      onDoubleClick={() => save({ focalX: 50, focalY: 50 }, true)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 1;

        const move = {
          ArrowLeft: { focalX: clamp(x - step) },
          ArrowRight: { focalX: clamp(x + step) },
          ArrowUp: { focalY: clamp(y - step) },
          ArrowDown: { focalY: clamp(y + step) },
        }[e.key];

        if (!move) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        save(move, false);
      }}
      onPointerDown={(e) => {
        const el = target();

        if (e.button !== 0 || !el) {
          return;
        }

        e.stopPropagation();
        const restore = borrowStyle(el);
        let next = { x, y };

        followPointer(
          e,
          (delta) => {
            next = {
              x: clamp(x + (delta.x * 100) / width(rect)),
              y: clamp(y + (delta.y * 100) / height(rect)),
            };

            show(next);
            el.style.objectPosition = next.x + '% ' + next.y + '%';
          },
          (commit) => {
            restore();
            show(undefined);

            if (commit && (next.x !== x || next.y !== y)) {
              save({ focalX: next.x, focalY: next.y }, true);
            }
          },
        );
      }}
    >
      <span className="size-1.5 rounded-full bg-white" />
    </button>
  );
}
