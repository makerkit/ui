// Break one page in two, or make two pages one.
import {
  flattenBlocks,
  isColumns,
  type FormLayoutBlock as Block,
  type FormStyles,
  type Step,
} from '@kit/forms/model';

import { released, settleColumns, someColumns } from './arrange';
import { caretAt } from './carets';
import type { BlockRef, TextPoint, EditPlan } from './contracts';
import { newPage, uid } from './model';
import { cutText, emptyHeading, retype } from './rich-text';
import { contains, findBlock, replaceBlock, trail } from './tree';
import {
  emptyLine,
  isText,
  planned,
  refuse,
  STALE,
  unlock,
  type Workspace,
} from './workspace';

/** Both halves keep their containers, except where one would be empty. */
function divide({
  nodes,
  id,
  inclusive,
  styles,
  cut,
}: {
  nodes: Array<Block>;
  id: string;
  inclusive: boolean;
  styles: FormStyles | undefined;
  cut: Array<string>;
}): [Array<Block>, Array<Block>] {
  const at = nodes.findIndex((b) => contains(b, id));
  const node = nodes[at]!;

  if (node.id === id) {
    const end = at + (inclusive ? 1 : 0);
    return [nodes.slice(0, end), nodes.slice(end)];
  }

  const [head, tail] = divide({
    nodes: node.children ?? [],
    id,
    inclusive,
    styles,
    cut,
  });

  const before = nodes.slice(0, at);
  const after = nodes.slice(at + 1);

  if (!head.length) {
    return [before, [node, ...after]];
  }

  if (!tail.length) {
    return [[...before, node], after];
  }

  const grid = isColumns(node, styles);
  const second = uid('group');

  if (grid) {
    cut.push(node.id, second);
  }

  const half = (side: 'first' | 'last', children: Array<Block>): Block => ({
    ...(grid
      ? someColumns(node, side, { count: children.length, styles })
      : node),
    children,
  });

  return [
    [...before, half('first', head)],
    [{ ...half('last', tail), id: second }, ...after],
  ];
}

export function splitPageAt(
  work: Workspace,
  at: TextPoint | BlockRef,
): EditPlan {
  const { page } = at;
  const step = work.step(page);
  let roots = work.roots(page);
  const block = findBlock(roots, at.id);

  if (!step || !block) {
    return STALE;
  }

  const stop = work.locked(page, at.id);

  if (stop && stop !== block) {
    return unlock(stop);
  }

  let start = at.id;
  let inclusive = false;

  if ('part' in at) {
    const text = at.part === 'text' && isText(block);
    const length = text ? work.length(page, block) : 0;

    if (text && at.offset > 0 && at.offset < length) {
      if (block.locked) {
        return unlock(block);
      }

      const [head, tail] = cutText(work.rich(page, block), at.offset);
      const left = work.withText(page, block, head);

      const right = work.withText(
        page,
        released(emptyLine(block)),
        retype(tail, 'paragraph'),
        'paragraph',
      );

      roots = replaceBlock(roots, block.id, () => [left, right]);
      start = right.id;
    } else {
      inclusive = at.offset > 0 || (text && !length && roots.at(-1) === block);
    }
  }

  const linked = trail(roots, start).find((b) => b.component);

  if (linked && linked.id !== start) {
    return refuse('Unlink this section before breaking the page inside it.');
  }

  const styles = work.styles();
  const cut: Array<string> = [];

  const [kept, moved] = divide({
    nodes: roots,
    id: start,
    inclusive,
    styles,
    cut,
  });

  if (!kept.length) {
    return refuse('Keep something above the page break.');
  }

  const { branches, checkpoint, checks, ...rest } = step;
  const pages = work.pages();

  const target: Step = {
    ...newPage(),
    ...(branches?.length && { branches }),
    ...(checkpoint && { checkpoint }),
    ...(checks?.length && { checks }),
  };

  // What runs when a page is finished now runs after its last part.
  if (branches?.length || checkpoint || checks?.length) {
    work.replacePage(rest);
    work.rehome(page, target.id);
  }

  work.addPage(target, pages[pages.indexOf(page) + 1]);

  const content = settleColumns(
    work.transfer(page, target.id, moved),
    cut,
    styles,
  ).map(released);

  work.write(page, settleColumns(kept, cut, styles));

  work.write(
    target.id,
    content.length
      ? content
      : [{ kind: 'spacer', id: uid('title'), rich: emptyHeading() }],
  );

  return planned(work, target.id, {
    ids: content.map((b) => b.id),
    selection: () =>
      caretAt(work, target.id, {
        block: work.roots(target.id)[0]!,
        edge: 'start',
      }),
  });
}

export function mergePages(
  work: Workspace,
  page: string,
  into: 'previous' | 'next',
): EditPlan {
  const pages = work.pages();
  const at = pages.indexOf(page);

  if (at < 0) {
    return STALE;
  }

  const first = into === 'previous' ? pages[at - 1] : page;
  const second = into === 'previous' ? page : pages[at + 1];

  if (!first) {
    return refuse('This is the first page.');
  }

  if (!second) {
    return refuse('This is the last page.');
  }

  const lead = work.step(first)!;
  const { branches, checkpoint, checks } = work.step(second)!;

  if (lead.branches?.length) {
    return refuse('Remove the routes between these pages first.');
  }

  if (work.routed(second)) {
    return refuse('Another page leads to the second page. Change that first.');
  }

  const stop = flattenBlocks(work.roots(second)).find((b) => b.locked);

  if (stop) {
    return unlock(stop);
  }

  // The first page keeps its identity, so routes to it still lead to its start.
  const moved = work.transfer(second, first, work.roots(second));
  work.write(first, [...work.roots(first), ...moved]);
  work.removePage(second);

  if (branches?.length || checkpoint || checks?.length) {
    work.rehome(second, first);

    work.replacePage({
      ...lead,
      ...(branches?.length && { branches }),
      ...((checkpoint || lead.checkpoint) && { checkpoint: true }),
      ...((checks || lead.checks) && {
        checks: [...(lead.checks ?? []), ...(checks ?? [])],
      }),
    });
  }

  return planned(work, first, {
    ids: moved.map((b) => b.id),
    selection: () =>
      moved[0]
        ? caretAt(work, first, { block: moved[0], edge: 'start' })
        : { type: 'page', page: first },
  });
}
