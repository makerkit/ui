import {
  blockStyle,
  columnWeights,
  FORM_LAYOUT_DEPTH,
  flattenBlocks,
  isColumns,
  isStack,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import type { Destination } from './contracts';
import {
  childrenOf,
  contains,
  depthOf,
  findBlock,
  locate,
  patchBlock,
  replaceBlock,
  topBlocks,
  trail,
  withChildren,
  without,
} from './tree';
export {
  MAX_COLUMNS,
  type Placed,
  isPlacement,
  released,
  isPlain,
  isLoose,
  columnGroup,
  weigh,
  insertColumn,
  someColumns,
  arrange,
} from './columns';
import {
  MAX_COLUMNS,
  type Placed,
  type Styles,
  keyOf,
  withStyle,
  released,
  isPlain,
  asColumn,
  asContent,
  columnGroup,
  weigh,
  insertColumn,
  takeColumn,
  settle,
  arrange,
} from './columns';

function deepest(roots: Array<Block>) {
  return Math.max(0, ...roots.map(depthOf));
}

const missing = { reason: 'That place is no longer there.' };

/** Insert blocks that are not in the tree yet. */
export function placeBlocks(
  roots: Array<Block>,
  pieces: Array<Block>,
  {
    to,
    styles,
    alone,
  }: { to: Destination; styles: Styles; alone?: boolean | undefined },
): Placed {
  if (!pieces.length) {
    return { reason: '', unchanged: true };
  }

  let { parent, before } = to;
  let next: Array<Block>;
  let placed: Array<string>;

  if (to.beside) {
    const at = locate(roots, to.beside.id);

    if (!at) {
      return missing;
    }

    const target = at.siblings[at.index]!;
    const column = at.parent ? locate(roots, at.parent) : undefined;
    const outer = column?.siblings[column.index];

    const grid =
      column?.parent &&
      isColumns(findBlock(roots, column.parent)!, styles) &&
      (alone ?? outer!.children!.length === 1)
        ? column.parent
        : undefined;

    const left = to.beside.side === 'left';

    if (outer && isColumns(outer, styles)) {
      parent = at.parent;
      before = at.siblings[at.index + (left ? 0 : 1)]?.id;
    } else if (grid) {
      parent = grid;
      before = column!.siblings[column!.index + (left ? 0 : 1)]?.id;
    } else {
      const other = asColumn(pieces, styles);
      const here = asColumn([target], styles);
      let row = columnGroup(left ? [other, here] : [here, other]);

      // The pair takes the place of the block at every size.
      for (const key of Object.values(keyOf)) {
        const rank = target[key]?.order;

        if (rank !== undefined) {
          row = withStyle(row, key, { order: rank });
        }
      }

      next = replaceBlock(roots, target.id, () => [row]);

      return deepest(next) > FORM_LAYOUT_DEPTH
        ? { reason: 'This is nested too deeply.' }
        : { roots: next, placed: pieces.map((b) => b.id) };
    }
  }

  const container = parent === null ? undefined : findBlock(roots, parent);

  if (parent !== null && container?.kind !== 'group') {
    return missing;
  }

  const siblings = childrenOf(roots, parent)!;
  let at = before ? siblings.findIndex((b) => b.id === before) : -1;

  if (before && at < 0) {
    return missing;
  }

  if (!before && to.visual?.after) {
    const after = siblings.findIndex((b) => b.id === to.visual!.after);

    if (after < 0) {
      return missing;
    }

    at = after + 1;
  } else if (at < 0) {
    at = siblings.length;
  }

  if (container && isColumns(container, styles)) {
    const columns = pieces.every((b) => isStack(b, styles) && isPlain(b))
      ? pieces.map(released)
      : [asColumn(pieces, styles)];

    let grid = container;

    for (const [i, column] of columns.entries()) {
      const wider = insertColumn(grid, column, { at: at + i, styles });

      if (!wider) {
        return { reason: 'A row can have up to ' + MAX_COLUMNS + ' columns.' };
      }

      grid = wider;
    }

    next = patchBlock(roots, container.id, () => grid);

    placed = columns.some((c) => pieces.some((p) => p.id === c.id))
      ? columns.map((c) => c.id)
      : pieces.map((b) => b.id);
  } else {
    const content = pieces.map(released);

    const children = arrange(siblings.toSpliced(at, 0, ...content), styles, {
      moved: new Set(content.map((b) => b.id)),
      ...(to.visual && { visual: to.visual }),
      before,
    });

    next = withChildren(roots, parent, children);

    // A stretched column spreads its rows. Only a single block should fill it.
    if (siblings.length === 1 && container?.style?.align === 'stretch') {
      next = patchBlock(next, container.id, (b) =>
        withStyle(b, 'style', { align: undefined }),
      );
    }

    placed = content.map((b) => b.id);
  }

  if (deepest(next) > FORM_LAYOUT_DEPTH) {
    return { reason: 'This is nested too deeply.' };
  }

  return { roots: next, placed };
}

/**
 * Take blocks out. Emptied columns stay, so nothing beside them moves. Taking a
 * column itself closes the gap, once `settleColumns` has run.
 */
export function takeBlocks(
  roots: Array<Block>,
  ids: ReadonlySet<string>,
  styles: Styles,
): { roots: Array<Block>; pieces: Array<Block>; grids: Array<string> } {
  const pieces: Array<Block> = [];
  const grids: Array<string> = [];
  const loose = new Set<string>();
  let next = roots;

  for (const block of topBlocks(roots, ids)) {
    const parent = locate(roots, block.id)!.parent;
    const grid = parent ? findBlock(roots, parent)! : undefined;

    if (grid && isColumns(grid, styles)) {
      next = patchBlock(next, grid.id, (g) => takeColumn(g, block.id, styles));

      if (!grids.includes(grid.id)) {
        grids.push(grid.id);
      }
    } else {
      loose.add(block.id);
    }

    pieces.push(block);
  }

  return { roots: without(next, loose), pieces, grids };
}

export function settleColumns(
  roots: Array<Block>,
  grids: ReadonlyArray<string>,
  styles: Styles,
) {
  let next = roots;

  for (const id of grids) {
    const [parent, grid] = [undefined, ...trail(next, id)].slice(-2);

    if (grid?.children) {
      next = replaceBlock(next, id, (block) =>
        settle(block, !!parent && isColumns(parent, styles)),
      );
    }
  }

  return next;
}

/** Whether a piece came from a grid, where it was a whole column. */
export function wasColumn(roots: Array<Block>, id: string, styles: Styles) {
  const parent = locate(roots, id)?.parent;
  return !!parent && isColumns(findBlock(roots, parent)!, styles);
}

/** Every column on the page. */
export function columnsOf(roots: Array<Block>, styles: Styles): Array<Block> {
  return flattenBlocks(roots).flatMap((b) =>
    isColumns(b, styles) ? (b.children ?? []) : [],
  );
}

/** Whether these blocks fill neighboring columns, each its own. */
export function sideBySide(
  roots: Array<Block>,
  ids: ReadonlySet<string>,
  styles: Styles,
) {
  const filled = columnsOf(roots, styles).filter(
    (c) =>
      ids.has(c.id) || (c.children?.length === 1 && ids.has(c.children[0]!.id)),
  );

  if (ids.size < 2 || filled.length !== ids.size) {
    return false;
  }

  const { siblings, index } = locate(roots, filled[0]!.id)!;
  return filled.every((c, i) => siblings[index + i]?.id === c.id);
}

export function moveBlocks(
  roots: Array<Block>,
  ids: ReadonlySet<string>,
  { to, styles }: { to: Destination; styles: Styles },
): Placed {
  let pieces = topBlocks(roots, ids);

  if (!pieces.length) {
    return missing;
  }

  if (to.parent && pieces.some((b) => contains(b, to.parent!))) {
    return pieces.some((b) => b.id === to.parent)
      ? { reason: '', unchanged: true }
      : { reason: 'A section can’t go inside itself.' };
  }

  const target = to.beside?.id;

  if (target && pieces.some((b) => contains(b, target))) {
    return { reason: '', unchanged: true };
  }

  const siblings = childrenOf(roots, to.parent);

  if (!siblings) {
    return missing;
  }

  const moving = new Set(pieces.map((b) => b.id));
  let { before } = to;

  // Dropping before something that moves along means before what follows it.
  if (before && moving.has(before)) {
    before = siblings
      .slice(siblings.findIndex((b) => b.id === before))
      .find((b) => !moving.has(b.id))?.id;
  }

  if (to.visual?.after && moving.has(to.visual.after)) {
    return { reason: '', unchanged: true };
  }

  const peers = pieces.every((b) => siblings.some((s) => s.id === b.id));

  if (to.visual && peers && !to.beside) {
    const anchor = to.visual.after ?? before;

    if (anchor && !siblings.some((b) => b.id === anchor)) {
      return missing;
    }

    return {
      roots: withChildren(
        roots,
        to.parent,
        arrange(siblings, styles, {
          moved: moving,
          visual: to.visual,
          before,
          only: true,
        }),
      ),
      placed: [...moving],
    };
  }

  const beside = target ? locate(roots, target) : undefined;

  if (target && !beside) {
    return missing;
  }

  const holder = beside?.parent ? locate(roots, beside.parent) : undefined;
  const alone = holder?.siblings[holder.index]?.children?.length === 1;
  const container = beside ? beside.parent : to.parent;

  let grid =
    container && isColumns(findBlock(roots, container)!, styles)
      ? container
      : undefined;

  if (!grid && beside && alone && holder?.parent) {
    const outer = findBlock(roots, holder.parent)!;

    if (isColumns(outer, styles)) {
      grid = outer.id;
    }
  }

  // Everything in a column moving to another column position of the same grid
  // is the column itself moving. Nothing empty stays behind.
  if (grid) {
    const from = locate(roots, pieces[0]!.id)!.parent;
    const column = from ? findBlock(roots, from) : undefined;

    if (
      column &&
      locate(roots, column.id)!.parent === grid &&
      column.children!.length === pieces.length &&
      column.children!.every((b) => moving.has(b.id))
    ) {
      pieces = [column];
    }
  }

  const taken = takeBlocks(roots, new Set(pieces.map((b) => b.id)), styles);
  const wide = grid ? findBlock(roots, grid) : undefined;

  // Reordering columns of one grid keeps every column's own width.
  if (wide && pieces.every((b) => wide.children!.some((c) => c.id === b.id))) {
    const columns = wide.children!;
    let anchor = before;

    if (beside) {
      const next = holder && beside.parent !== grid ? holder : beside;

      anchor = next.siblings
        .slice(next.index + (to.beside!.side === 'left' ? 0 : 1))
        .find((b) => !pieces.some((p) => p.id === b.id))?.id;
    }

    const rest = columns.filter((c) => !pieces.some((p) => p.id === c.id));
    const at = anchor ? rest.findIndex((c) => c.id === anchor) : rest.length;

    if (at < 0) {
      return missing;
    }

    const children = rest.toSpliced(at, 0, ...pieces);
    let next: Block = { ...wide };

    for (const size of ['tablet', 'desktop'] as const) {
      const style = blockStyle(wide, size, styles);
      const weights = columnWeights(style);
      const key = keyOf[size];

      if (
        weights.length === columns.length &&
        (wide[key]?.tracks || wide[key]?.ratio || size === 'desktop') &&
        weights.some((w) => w !== weights[0])
      ) {
        next = withStyle(
          next,
          key,
          weigh(children.map((c) => weights[columns.indexOf(c)]!)),
        );
      }
    }

    next.children = arrange(children, styles, {
      moved: new Set(pieces.map((b) => b.id)),
    });

    return {
      roots: patchBlock(roots, wide.id, () => next),
      placed: pieces.map((b) => b.id),
    };
  }

  const content = pieces.flatMap((b) =>
    !grid && wasColumn(roots, b.id, styles) ? asContent(b) : [b],
  );

  if (!content.length) {
    return { reason: 'This column is empty.' };
  }

  const { before: _, ...rest } = to;

  const result = placeBlocks(taken.roots, content, {
    to: { ...rest, ...(before && { before }) },
    styles,
    alone,
  });

  if ('reason' in result) {
    return result;
  }

  return { ...result, roots: settleColumns(result.roots, taken.grids, styles) };
}
