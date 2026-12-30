// Typing at the edges of a line: Enter, Backspace, Delete, and content put into
// or cut out of a text selection.
import { isColumns, type FormLayoutBlock as Block } from '@kit/forms/model';

import {
  isPlain,
  placeBlocks,
  released,
  settleColumns,
  takeBlocks,
  wasColumn,
} from './arrange';
import { caretAt } from './carets';
import {
  caret,
  type Destination,
  type DocumentSelection,
  type EditPlan,
  type TextPoint,
} from './contracts';
import { combineFragments, type FragmentData } from './fragments';
import { uid } from './model';
import { rangeOf, selectedBlocks, wholeBlocks, type Covered } from './ranges';
import {
  cutText,
  joinText,
  readText,
  removeText,
  retype,
  sliceText,
} from './rich-text';
import { locate, replaceBlock, trail, withChildren } from './tree';
import {
  emptyLine,
  isText,
  planned,
  refuse,
  STALE,
  UNCHANGED,
  unlock,
  type Refusal,
  type Workspace,
} from './workspace';

/** The container one level up that an empty last line steps out of. */
function outerOf(work: Workspace, page: string, id: string) {
  const path = trail(work.roots(page), id);
  const container = path.at(-2);
  const grid = path.at(-3);
  return grid && isColumns(grid, work.styles()) ? grid : container;
}

export function splitLine(work: Workspace, at: TextPoint): EditPlan {
  const { page } = at;
  const roots = work.roots(page);
  const spot = locate(roots, at.id);

  if (!spot) {
    return STALE;
  }

  const block = spot.siblings[spot.index]!;
  const holder = work.locked(page, spot.parent);

  if (holder) {
    return unlock(holder);
  }

  const put = (next: Array<Block>, line: Block, focus = line) => {
    work.write(page, next);

    return planned(work, page, {
      ids: [line.id],
      selection: caret({ page, id: focus.id, part: 'text', offset: 0 }),
    });
  };

  // An empty container takes its first line.
  if (block.kind === 'group' && !block.children?.length) {
    if (block.locked) {
      return unlock(block);
    }

    const line = emptyLine();
    return put(withChildren(roots, block.id, [line]), line);
  }

  if (!isText(block) || at.part !== 'text') {
    const line = emptyLine();

    return put(
      replaceBlock(roots, block.id, (b) => [b, line]),
      line,
    );
  }

  const type = work.typeOf(page, block);
  // Text after a heading is not another heading.
  const line = released(emptyLine(type === 'heading' ? undefined : block));

  if (work.isEmpty(page, block)) {
    const outer =
      spot.index === spot.siblings.length - 1
        ? outerOf(work, page, block.id)
        : undefined;

    if (!outer) {
      return put(
        replaceBlock(roots, block.id, (b) => [b, line]),
        line,
      );
    }

    const stop = work.locked(page, outer.id) ?? (block.locked && block);

    if (stop) {
      return unlock(stop);
    }

    const below = locate(roots, outer.id)!;
    const holder = work.locked(page, below.parent);

    if (holder) {
      return unlock(holder);
    }

    const fresh = emptyLine();
    const next = replaceBlock(roots, block.id, () => []);

    return put(
      replaceBlock(next, outer.id, (b) => [b, fresh]),
      fresh,
    );
  }

  if (at.offset >= work.length(page, block)) {
    return put(
      replaceBlock(roots, block.id, (b) => [b, line]),
      line,
    );
  }

  if (at.offset <= 0) {
    return put(
      replaceBlock(roots, block.id, (b) => [line, b]),
      line,
      block,
    );
  }

  if (block.locked) {
    return unlock(block);
  }

  const [head, tail] = cutText(work.rich(page, block), at.offset);
  const left = work.withText(page, block, head, type);

  const right = work.withText(
    page,
    line,
    retype(tail, 'paragraph'),
    'paragraph',
  );

  return put(
    replaceBlock(roots, block.id, () => [left, right]),
    right,
  );
}

export function joinLine(
  work: Workspace,
  at: TextPoint,
  direction: 'back' | 'forward',
): EditPlan {
  const { page } = at;
  const roots = work.roots(page);
  const spot = locate(roots, at.id);

  if (!spot) {
    return STALE;
  }

  const block = spot.siblings[spot.index]!;
  const back = direction === 'back';
  const near = spot.siblings[spot.index + (back ? -1 : 1)];
  const empty = work.isEmpty(page, block);
  const holder = work.locked(page, spot.parent);

  if (holder) {
    return unlock(holder);
  }

  const drop = (gone: Block, next: DocumentSelection) => {
    if (gone.locked) {
      return unlock(gone);
    }

    work.write(
      page,
      replaceBlock(roots, gone.id, () => []),
    );

    return planned(work, page, { ids: [], selection: next });
  };

  if (!near) {
    if (!back || !empty) {
      return UNCHANGED;
    }

    const [, next] = spot.siblings;

    if (next) {
      return drop(block, caretAt(work, page, { block: next, edge: 'start' }));
    }

    // The only line of a container: the container goes and the line stays.
    // Columns go together, once nothing is left in any of them.
    const outer = outerOf(work, page, block.id);

    if (!outer) {
      return UNCHANGED;
    }

    if (
      isColumns(outer, work.styles()) &&
      !outer.children!.every(
        (c) =>
          isPlain(c) && (c.children ?? []).every((b) => work.isEmpty(page, b)),
      )
    ) {
      return UNCHANGED;
    }

    const stop = work.locked(page, outer.id, true);

    if (stop) {
      return unlock(stop);
    }

    work.write(
      page,
      replaceBlock(roots, outer.id, () => [released(block)]),
    );

    return planned(work, page, {
      ids: [block.id],
      selection: caret({ page, id: block.id, part: 'text', offset: 0 }),
    });
  }

  if (empty) {
    return drop(
      block,
      caretAt(work, page, { block: near, edge: back ? 'end' : 'start' }),
    );
  }

  if (work.isEmpty(page, near)) {
    return drop(near, caret(at));
  }

  if (!isText(block) || !isText(near) || at.part !== 'text') {
    return UNCHANGED;
  }

  const stop = [block, near].find((b) => b.locked);

  if (stop) {
    return unlock(stop);
  }

  const [first, second] = back ? [near, block] : [block, near];
  const offset = work.length(page, first);
  const text = joinText(work.rich(page, first), work.rich(page, second));
  const joined = work.withText(page, first, text);
  const next = replaceBlock(roots, second.id, () => []);

  work.write(
    page,
    replaceBlock(next, first.id, () => [joined]),
  );

  return planned(work, page, {
    ids: [first.id],
    selection: caret({ page, id: first.id, part: 'text', offset }),
  });
}

type Opening = { caret: TextPoint } | { to: Destination };

/**
 * Take a selection out and say where new content belongs: at a caret in a line
 * that remains, or at a destination between blocks.
 */
export function clearSelection(
  work: Workspace,
  selection: DocumentSelection,
): Refusal | Opening {
  if (selection.type === 'blocks') {
    return clearBlocks(work, selection);
  }

  if (selection.type !== 'text') {
    const page = selection.type === 'page' ? selection.page : work.pages()[0]!;
    return { to: { page, parent: null } };
  }

  const range = rangeOf(work, selection);

  if (!range) {
    return STALE;
  }

  const { start, end, leaves } = range;
  const first = leaves[0]!;

  if (leaves.length === 1) {
    if (start.offset === end.offset && start.part === end.part) {
      return { caret: start };
    }

    if (isText(first.block)) {
      const { page, block } = first;
      const stop = work.locked(page, block.id);

      if (stop) {
        return unlock(stop);
      }

      const to = Math.min(end.offset, work.length(page, block));
      const text = removeText(work.rich(page, block), start.offset, to);
      const next = work.withText(page, block, text);

      work.write(
        page,
        replaceBlock(work.roots(page), block.id, () => [next]),
      );

      return { caret: start };
    }
  }

  for (const { page, block } of leaves) {
    const stop = work.locked(page, block.id);

    if (stop) {
      return unlock(stop);
    }
  }

  return clearLeaves(work, leaves, start);
}

/** An empty line holds the place, so columns do not close before it is used. */
function clearBlocks(
  work: Workspace,
  selection: Extract<DocumentSelection, { type: 'blocks' }>,
): Refusal | Opening {
  const styles = work.styles();
  const groups = selectedBlocks(work, selection.blocks);
  const [group] = groups;

  if (!group) {
    return STALE;
  }

  const { page } = group;
  const first = group.blocks[0]!;
  const holder = work.locked(page, locate(work.roots(page), first.id)!.parent);

  if (holder) {
    return unlock(holder);
  }

  for (const { page, blocks } of groups) {
    for (const block of blocks) {
      const stop = work.locked(page, block.id, true);

      if (stop) {
        return unlock(stop);
      }
    }
  }

  const line = emptyLine();

  const stand: Block = wasColumn(work.roots(page), first.id, styles)
    ? { ...first, id: uid('column'), children: [line] }
    : line;

  for (const key of ['component', 'token', 'name', 'screen'] as const) {
    delete stand[key];
  }

  for (const { page: own, blocks } of groups) {
    let roots = work.roots(own);
    let gone = blocks;

    if (own === page) {
      roots = replaceBlock(roots, first.id, () => [stand]);
      gone = blocks.slice(1);
    }

    const ids = new Set(gone.map((b) => b.id));
    const taken = takeBlocks(roots, ids, styles);
    work.write(own, settleColumns(taken.roots, taken.grids, work.styles()));
  }

  return { caret: { page, id: line.id, part: 'text', offset: 0 } };
}

function clearLeaves(
  work: Workspace,
  leaves: ReadonlyArray<Covered>,
  start: TextPoint,
): Opening {
  const first = leaves[0]!;
  const last = leaves.at(-1)!;

  const parentOf = ({ page, block }: Covered) =>
    locate(work.roots(page), block.id)!.parent;

  // The first line stays to hold the caret, even when nothing is left of it.
  let point = start;
  let head: Block;

  if (isText(first.block)) {
    const text = work.rich(first.page, first.block);
    const [left] = cutText(text, first.from ?? 0);
    head = work.withText(first.page, first.block, left);
  } else if (first.block.kind === 'group') {
    // An empty section or column stays and takes the caret itself.
    head = first.block;
    point = { page: first.page, id: head.id, part: 'text', offset: 0 };
  } else {
    head = emptyLine();
    point = { page: first.page, id: head.id, part: 'text', offset: 0 };
  }

  let tail: Block | undefined;

  if (isText(last.block) && last.to !== undefined) {
    const text = work.rich(last.page, last.block);
    const [, right] = cutText(text, last.to);

    // Lines join inside one container. Across columns each keeps its own.
    if (
      isText(head) &&
      first.page === last.page &&
      parentOf(first) === parentOf(last)
    ) {
      head = work.withText(
        first.page,
        head,
        joinText(work.rich(first.page, head), right),
      );
    } else if (!readText(right).empty) {
      tail = work.withText(last.page, last.block, right);
    }
  }

  for (const page of new Set(leaves.map((l) => l.page))) {
    const covered = new Set(
      leaves.flatMap((l) =>
        l.page === page && l !== first && !(tail && l === last)
          ? [l.block.id]
          : [],
      ),
    );

    let roots = work.roots(page);
    const gone = wholeBlocks(roots, covered, { styles: work.styles() });

    // A page between two others goes with its content, unless a route needs it.
    if (
      page !== first.page &&
      page !== last.page &&
      gone.length === roots.length &&
      !work.routed(page)
    ) {
      work.removePage(page);
      continue;
    }

    if (page === first.page) {
      roots = replaceBlock(roots, first.block.id, () => [head]);
    }

    if (tail && page === last.page) {
      roots = replaceBlock(roots, last.block.id, () => [tail]);
    }

    const ids = new Set(gone.map((b) => b.id));
    const taken = takeBlocks(roots, ids, work.styles());
    work.write(page, settleColumns(taken.roots, taken.grids, work.styles()));
  }

  return { caret: point };
}

/** Put blocks at a caret. Open ends continue the line they land in. */
export function putAt(
  work: Workspace,
  point: TextPoint,
  {
    content,
    open,
  }: { content: ReadonlyArray<Block>; open: FragmentData['open'] },
):
  | Refusal
  | { to: Destination }
  | { placed: Array<string>; caret?: DocumentSelection } {
  const { page } = point;
  const roots = work.roots(page);
  const spot = locate(roots, point.id);

  if (!spot) {
    return STALE;
  }

  const block = spot.siblings[spot.index]!;
  const stop = work.locked(page, block.id);

  if (stop) {
    return unlock(stop);
  }

  if (block.kind === 'group') {
    return { to: { page, parent: block.id } };
  }

  if (!isText(block) || point.part !== 'text') {
    const next = spot.siblings[spot.index + 1]?.id;
    return { to: { page, parent: spot.parent, ...(next && { before: next }) } };
  }

  const pieces = [...content];
  const [left, right] = cutText(work.rich(page, block), point.offset);
  const lead = pieces[0];
  const inline = pieces.length === 1 && !!open?.start && !!open.end;
  let before: Block | undefined;
  let after: Block | undefined;
  let end: TextPoint | undefined;

  const endOf = (id: string, length: number): TextPoint => ({
    page,
    id,
    part: 'text',
    offset: length,
  });

  const rest = () =>
    work.withText(
      page,
      released(emptyLine(block)),
      retype(right, 'paragraph'),
      'paragraph',
    );

  if (open?.start && lead && isText(lead)) {
    const joined = joinText(left, work.rich(page, lead));
    end = endOf(block.id, readText(joined).text.length);

    before = work.withText(
      page,
      block,
      inline ? joinText(joined, right) : joined,
    );

    pieces.shift();

    if (!inline && !readText(right).empty) {
      after = rest();
    }
  } else if (readText(left).empty) {
    if (!readText(right).empty) {
      after = work.withText(page, block, right);
    }
  } else {
    before = work.withText(page, block, left);

    if (!readText(right).empty) {
      after = rest();
    }
  }

  const final = pieces.at(-1);

  if (after && open?.end && final && isText(final)) {
    const text = work.rich(page, final);
    end = endOf(final.id, readText(text).text.length);
    const joined = joinText(text, work.rich(page, after));
    pieces[pieces.length - 1] = work.withText(page, final, joined);
    after = undefined;
  }

  if (!content.length) {
    return { placed: [], caret: caret(point) };
  }

  // A marker keeps the place, then the blocks are placed like any others.
  const marker = emptyLine();

  const held = replaceBlock(roots, block.id, () =>
    [before, marker, after].filter((b) => b !== undefined),
  );

  const finish = (tree: Array<Block>) =>
    work.write(
      page,
      replaceBlock(tree, marker.id, () => []),
    );

  if (!pieces.length) {
    finish(held);
    return { placed: [block.id], ...(end && { caret: caret(end) }) };
  }

  const to = { page, parent: spot.parent, before: marker.id };
  const result = placeBlocks(held, pieces, { to, styles: work.styles() });

  if ('reason' in result) {
    return refuse(result.reason);
  }

  finish(result.roots);
  return { placed: result.placed, ...(end && { caret: caret(end) }) };
}

export function copyRange(
  work: Workspace,
  selection: Extract<DocumentSelection, { type: 'text' }>,
  capture: (page: string, blocks: ReadonlyArray<Block>) => FragmentData,
): FragmentData | undefined {
  const range = rangeOf(work, selection);

  if (!range) {
    return;
  }

  const { start, end, leaves } = range;
  const first = leaves[0]!;
  const last = leaves.at(-1)!;
  const single = leaves.length === 1;

  if (single && start.offset === end.offset && start.part === end.part) {
    return;
  }

  const parts = [...new Set(leaves.map((l) => l.page))].map((page) => {
    const own = leaves.filter((l) => l.page === page);
    const covered = new Set(own.map((l) => l.block.id));

    const part = capture(
      page,
      wholeBlocks(work.roots(page), covered, { styles: work.styles() }),
    );

    for (const leaf of own) {
      if (leaf.from === undefined) {
        continue;
      }

      const text = work.rich(page, leaf.block);
      const rich = sliceText(text, leaf.from, leaf.to!);
      const { text: value, empty } = readText(rich);
      const type = work.typeOf(page, leaf.block);

      part.blocks = replaceBlock(part.blocks, leaf.block.id, (b) => [
        { ...b, rich, kind: empty ? 'spacer' : 'slot' },
      ]);

      if (empty) {
        delete part.copy[leaf.block.id];
      } else {
        part.copy[leaf.block.id] = { type, text: value };
      }
    }

    return part;
  });

  const result = combineFragments(parts);

  if (!result.blocks.length) {
    return;
  }

  const head = isText(first.block) && first.from !== undefined;
  const tail = isText(last.block) && last.to !== undefined;

  // Part of one line is inline text, whichever end it was taken from.
  if (head || tail) {
    result.open = {
      ...((head || single) && { start: true }),
      ...((tail || single) && { end: true }),
    };
  }

  return result;
}
