import {
  blockStyle,
  columnWeights,
  isColumns,
  isStack,
  type FormLayoutBlock as Block,
  type FormSize,
  type FormStyles,
} from '@kit/forms/model';

import type { Destination } from './contracts';
import { uid } from './model';

export const MAX_COLUMNS = 12;

export type Placed =
  | { roots: Array<Block>; placed: Array<string> }
  | { reason: string; unchanged?: boolean };

export type Styles = FormStyles | undefined;

const sizes = ['desktop', 'tablet', 'mobile'] as const;

export const keyOf = {
  desktop: 'style',
  tablet: 'tablet',
  mobile: 'mobile',
} as const;

const placement = ['span', 'start', 'rowSpan', 'self', 'order'] as const;

/** Settings that arrange children. Everything else is visible design. */
const arrangement = new Set<string>([
  'columns',
  'ratio',
  'tracks',
  'gap',
  'columnGap',
  'rowGap',
  'align',
  'justify',
  'flow',
  'wrap',
  ...placement,
]);

function order(block: Block, size: FormSize, styles: Styles) {
  return blockStyle(block, size, styles).order ?? 0;
}

export function withStyle(
  block: Block,
  key: 'style' | 'tablet' | 'mobile',
  change: Record<string, unknown>,
): Block {
  const style: Record<string, unknown> = { ...block[key] };

  for (const [name, value] of Object.entries(change)) {
    if (value === undefined) {
      delete style[name];
    } else {
      style[name] = value;
    }
  }

  const { [key]: _, ...rest } = block;
  return Object.keys(style).length ? { ...rest, [key]: style } : rest;
}

export function isPlacement(name: string) {
  return (placement as ReadonlyArray<string>).includes(name);
}

/** Position settings only make sense in the parent they were made for. */
export function released(block: Block): Block {
  let next = block;
  const clear = Object.fromEntries(placement.map((k) => [k, undefined]));

  for (const key of Object.values(keyOf)) {
    if (placement.some((name) => next[key]?.[name] !== undefined)) {
      next = withStyle(next, key, clear);
    }
  }

  return next;
}

/** A container that only arranges its children and shows nothing itself. */
export function isPlain(block: Block) {
  return (
    block.kind === 'group' &&
    !block.token &&
    !block.component &&
    !block.locked &&
    !block.screen &&
    Object.values(keyOf).every((key) =>
      Object.entries(block[key] ?? {}).every(
        ([name, value]) => value === undefined || arrangement.has(name),
      ),
    )
  );
}

/** A column taken out of its grid, which means nothing by itself. */
export function isLoose(block: Block) {
  return (
    isPlain(block) &&
    !block.name &&
    !!block.children?.length &&
    !isColumns(block)
  );
}

export function asColumn(blocks: Array<Block>, styles: Styles): Block {
  const [only] = blocks;

  if (blocks.length === 1 && only && isPlain(only) && isStack(only, styles)) {
    return released(only);
  }

  return { kind: 'group', id: uid('column'), children: blocks.map(released) };
}

/** What a column leaves behind when it stops being a column. */
export function asContent(column: Block): Array<Block> {
  return isPlain(column) && !isColumns(column)
    ? (column.children ?? [])
    : [released(column)];
}

export function columnGroup(columns: Array<Block>): Block {
  return {
    kind: 'group',
    id: uid('columns'),
    style: { columns: columns.length, gap: 16 },
    children: columns,
  };
}

/** The settings that give columns these widths. */
export function weigh(weights: Array<number>) {
  if (weights.length === 2) {
    const share = (weights[0]! / (weights[0]! + weights[1]!)) * 100;

    return {
      columns: 2,
      tracks: undefined,
      ratio:
        Math.abs(share - 50) < 0.01
          ? undefined
          : Math.min(99, Math.max(1, Math.round(share * 100) / 100)),
    };
  }

  const even = weights.every((w) => Math.abs(w - weights[0]!) < 0.001);

  return {
    columns: weights.length,
    ratio: undefined,
    tracks: even ? undefined : weights.map((w) => Math.round(w * 1000) / 1000),
  };
}

function occupied(grid: Block, size: FormSize, styles: Styles) {
  let cells = 0;

  for (const child of grid.children ?? []) {
    cells += Math.max(1, blockStyle(child, size, styles).span ?? 1);
  }

  return cells;
}

/** Keep the number of columns and their proportions in step with the children.
 * A grid that already wraps onto several rows only gains or loses a cell. */
function resize({
  grid,
  size,
  styles,
  edit,
  grow,
}: {
  grid: Block;
  size: 'desktop' | 'tablet';
  styles: Styles;
  edit: (weights: Array<number>) => Array<number>;
  grow: boolean;
}): Block {
  const style = blockStyle(grid, size, styles);
  const weights = columnWeights(style);
  const cells = occupied(grid, size, styles);

  if (grow ? cells !== weights.length : cells > weights.length) {
    return grid;
  }

  const next = edit(weights);

  if (!next.length) {
    return grid;
  }

  return withStyle(grid, keyOf[size], weigh(next));
}

function resizeAll({
  grid,
  styles,
  edit,
  grow,
}: {
  grid: Block;
  styles: Styles;
  edit: (weights: Array<number>) => Array<number>;
  grow: boolean;
}) {
  let next = grid;
  const own = grid.tablet?.columns !== undefined;

  const matches =
    own &&
    columnWeights(blockStyle(grid, 'tablet', styles)).length ===
      columnWeights(blockStyle(grid, 'desktop', styles)).length;

  if (matches) {
    next = resize({ grid: next, size: 'tablet', styles, edit, grow });
  }

  return resize({ grid: next, size: 'desktop', styles, edit, grow });
}

/** Put a new column before `at`, sharing the width with the others. */
export function insertColumn(
  grid: Block,
  column: Block,
  { at, styles }: { at: number; styles: Styles },
): Block | undefined {
  const count = columnWeights(blockStyle(grid, 'desktop', styles)).length;

  if (
    count >= MAX_COLUMNS &&
    occupied(grid, 'desktop', styles) === MAX_COLUMNS
  ) {
    return;
  }

  const next = resizeAll({
    grid,
    styles,
    edit: (w) => w.toSpliced(at, 0, w.reduce((a, b) => a + b, 0) / w.length),
    grow: true,
  });

  return {
    ...next,
    children: arrange((grid.children ?? []).toSpliced(at, 0, column), styles, {
      moved: new Set([column.id]),
    }),
  };
}

export function takeColumn(grid: Block, id: string, styles: Styles): Block {
  const at = grid.children?.findIndex((c) => c.id === id) ?? -1;

  if (at < 0) {
    return grid;
  }

  const next = resizeAll({
    grid,
    styles,
    edit: (w) => (at < w.length ? w.toSpliced(at, 1) : w),
    grow: false,
  });

  return { ...next, children: grid.children!.toSpliced(at, 1) };
}

/** The first or last columns of a grid, at the widths they had. */
export function someColumns(
  grid: Block,
  side: 'first' | 'last',
  { count, styles }: { count: number; styles: Styles },
): Block {
  const all = grid.children ?? [];
  const gone = side === 'first' ? all.slice(count) : all.slice(0, -count);
  return gone.reduce((next, c) => takeColumn(next, c.id, styles), grid);
}

/** A grid that lost all but one column is no longer a grid. Between other
 * columns it stays as one of them. */
export function settle(grid: Block, between: boolean): Array<Block> {
  if (grid.children!.length > 1) {
    return [grid];
  }

  const content = grid.children!.flatMap(asContent);

  const ordered = Object.values(keyOf).some(
    (key) => grid[key]?.order !== undefined,
  );

  if (!between && isPlain(grid) && (!ordered || !content.length)) {
    return content;
  }

  let stack: Block = { ...grid, children: content };

  for (const key of Object.values(keyOf)) {
    stack = withStyle(stack, key, {
      columns: undefined,
      ratio: undefined,
      tracks: undefined,
      flow: undefined,
      align: undefined,
      justify: undefined,
      wrap: undefined,
    });
  }

  return [stack];
}

/**
 * Give moved blocks a place at every size where their new siblings have an
 * order of their own. Without `moved` siblings keep what they show today.
 */
export function arrange(
  children: Array<Block>,
  styles: Styles,
  {
    moved,
    visual,
    before,
    only = false,
  }: {
    moved: ReadonlySet<string>;
    visual?: Destination['visual'];
    before?: string | undefined;
    /** Change nothing at the sizes the author is not looking at. */
    only?: boolean;
  },
): Array<Block> {
  const stay = children.filter((c) => !moved.has(c.id));
  const last = children.findLastIndex((c) => moved.has(c.id));
  const next = children.slice(last + 1).find((c) => !moved.has(c.id))?.id;
  const wanted = new Map<FormSize, Map<string, number>>();

  for (const size of sizes) {
    const own = new Map(children.map((c) => [c.id, order(c, size, styles)]));
    const here = visual?.size === size ? visual : undefined;
    const custom = stay.some((c) => own.get(c.id) !== own.get(stay[0]!.id));

    if (!custom && !here) {
      wanted.set(
        size,
        only
          ? own
          : new Map(
              children.map((c) => [
                c.id,
                own.get(stay[0]?.id ?? c.id) ?? own.get(c.id)!,
              ]),
            ),
      );

      continue;
    }

    // A visual move at one size leaves the others exactly as they were.
    if (only && !here) {
      wanted.set(size, own);
      continue;
    }

    const shown = stay.toSorted((a, b) => own.get(a.id)! - own.get(b.id)!);
    let at = shown.length;

    if (here?.after) {
      at = shown.findIndex((c) => c.id === here.after) + 1;
    } else {
      const anchor = here ? before : next;
      const i = anchor ? shown.findIndex((c) => c.id === anchor) : -1;

      if (i >= 0) {
        at = i;
      }
    }

    const all = shown.toSpliced(
      at,
      0,
      ...children.filter((c) => moved.has(c.id)),
    );

    wanted.set(size, new Map(all.map((c, i) => [c.id, i])));
  }

  let result = children;

  for (const size of sizes) {
    const ranks = wanted.get(size)!;
    const key = keyOf[size];

    // Fall back to the inherited order when it already reads the same.
    const inherited = result.map((c) =>
      withStyle(c, key, { order: undefined }),
    );

    const sequence = (nodes: Array<Block>, rank: (c: Block) => number) =>
      nodes
        .toSorted((a, b) => rank(a) - rank(b))
        .map((c) => c.id)
        .join('\n');

    if (
      sequence(inherited, (c) => order(c, size, styles)) ===
      sequence(result, (c) => ranks.get(c.id)!)
    ) {
      if (result.some((c) => c[key]?.order !== undefined)) {
        result = inherited;
      }

      continue;
    }

    result = result.map((c) =>
      order(c, size, styles) === ranks.get(c.id)
        ? c
        : withStyle(c, key, { order: ranks.get(c.id)! }),
    );
  }

  return result;
}
