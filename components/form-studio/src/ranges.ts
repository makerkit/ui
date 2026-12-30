// A document selection as the blocks and text it covers, in reading order.
import {
  flattenBlocks,
  isColumns,
  type FormLayoutBlock as Block,
  type FormStyles,
} from '@kit/forms/model';

import type { BlockRef, DocumentSelection, TextPoint } from './contracts';
import { topBlocks } from './tree';
import { isText, type Workspace } from './workspace';

export type Covered = {
  page: string;
  block: Block;
  /** Set when only part of a line is selected. */
  from?: number;
  to?: number;
};

export type Range = {
  start: TextPoint;
  end: TextPoint;
  /** Everything between the two points, without containers. */
  leaves: Array<Covered>;
};

const leavesOf = (blocks: Array<Block>) =>
  flattenBlocks(blocks).filter(
    (b) => b.kind !== 'group' || !b.children?.length,
  );

export function rangeOf(
  work: Workspace,
  selection: Extract<DocumentSelection, { type: 'text' }>,
): Range | undefined {
  const all = work
    .pages()
    .flatMap((page) =>
      leavesOf(work.roots(page)).map((block) => ({ page, block })),
    );

  const find = (p: TextPoint) =>
    all.findIndex((x) => x.page === p.page && x.block.id === p.id);

  let { anchor: start, focus: end } = selection;
  let a = find(start);
  let b = find(end);

  if (a < 0 || b < 0) {
    return;
  }

  if (a > b || (a === b && start.offset > end.offset)) {
    [start, end] = [end, start];
    [a, b] = [b, a];
  }

  const leaves = all.slice(a, b + 1).map(({ page, block }, i): Covered => {
    if (!isText(block)) {
      return { page, block };
    }

    const length = work.length(page, block);
    const from = i === 0 ? Math.min(start.offset, length) : 0;
    const to = i === b - a ? Math.min(end.offset, length) : length;

    return {
      page,
      block,
      ...((from > 0 || to < length) && { from, to }),
    };
  });

  return { start, end, leaves };
}

function emptied(block: Block, covered: ReadonlySet<string>): boolean {
  return (
    covered.has(block.id) ||
    (!!block.children?.length &&
      block.children.every((b) => emptied(b, covered)))
  );
}

/** Whole containers when everything in them is covered. A column on its own is
 * emptied, not taken, so the columns beside it keep their place. */
export function wholeBlocks(
  roots: Array<Block>,
  covered: ReadonlySet<string>,
  {
    styles,
    grid = false,
  }: { styles?: FormStyles | undefined; grid?: boolean | undefined } = {},
): Array<Block> {
  return roots.flatMap((block) => {
    if (covered.has(block.id)) {
      return grid ? [] : [block];
    }

    if (!block.children?.length) {
      return [];
    }

    const own = isColumns(block, styles);
    const inside = wholeBlocks(block.children, covered, { styles, grid: own });

    const all = own
      ? block.children.every((c) => emptied(c, covered))
      : inside.length === block.children.length &&
        inside.every((b, i) => b === block.children![i]);

    return all && !grid ? [block] : inside;
  });
}

/** The outermost selected blocks per page, in reading order. */
export function selectedBlocks(
  work: Workspace,
  blocks: ReadonlyArray<BlockRef>,
) {
  const pages = new Map<string, Set<string>>();

  for (const { page, id } of blocks) {
    pages.set(page, (pages.get(page) ?? new Set()).add(id));
  }

  return work.pages().flatMap((page) => {
    const ids = pages.get(page);
    const found = ids ? topBlocks(work.roots(page), ids) : [];
    return found.length ? [{ page, blocks: found }] : [];
  });
}
