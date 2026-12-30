import { isColumns, type FormLayoutBlock as Block } from '@kit/forms/model';

import {
  insertColumn,
  isPlain,
  released,
  settleColumns,
  takeBlocks,
  wasColumn,
} from './arrange';
import { caretAt } from './carets';
import type { BlockRef, EditPlan } from './contracts';
import { uid } from './model';
import { WIDE } from './structure-guard';
import { findBlock, locate, patchBlock, withChildren } from './tree';
import { planned, refuse, STALE, unlock, type Workspace } from './workspace';

export function columnActions(open: () => Workspace) {
  return { addColumn, removeColumn };

  function addColumn(at: BlockRef, before?: string): EditPlan {
    const work = open();
    const { page } = at;
    const grid = findBlock(work.roots(page), at.id);
    const styles = work.styles();

    if (!grid) {
      return STALE;
    }

    if (!isColumns(grid, styles)) {
      return refuse('Choose columns first.');
    }

    const stop = work.locked(page, at.id);

    if (stop) {
      return unlock(stop);
    }

    const index = before
      ? grid.children!.findIndex((c) => c.id === before)
      : grid.children!.length;

    if (index < 0) {
      return STALE;
    }

    const column: Block = { kind: 'group', id: uid('column'), children: [] };
    const wider = insertColumn(grid, column, { at: index, styles });

    if (!wider) {
      return refuse(WIDE);
    }

    work.write(
      page,
      patchBlock(work.roots(page), grid.id, () => wider),
    );

    return planned(work, page, {
      ids: [column.id],
      selection: caretAt(work, page, { block: column, edge: 'start' }),
    });
  }

  function removeColumn(at: BlockRef): EditPlan {
    const work = open();
    const { page } = at;
    const roots = work.roots(page);
    const spot = locate(roots, at.id);
    const styles = work.styles();

    if (!spot) {
      return STALE;
    }

    if (!spot.parent || !wasColumn(roots, at.id, styles)) {
      return refuse('Choose a column first.');
    }

    const column = spot.siblings[spot.index]!;
    const before = spot.siblings[spot.index - 1];
    const beside = before ?? spot.siblings[spot.index + 1];

    const stop =
      work.locked(page, at.id, true) ??
      (beside && work.locked(page, beside.id));

    if (stop) {
      return unlock(stop);
    }

    const content = isPlain(column)
      ? (column.children ?? []).map(released)
      : [released(column)];

    let next = takeBlocks(roots, new Set([column.id]), styles).roots;

    if (beside) {
      const own = beside.children ?? [];

      next = withChildren(
        next,
        beside.id,
        before ? [...own, ...content] : [...content, ...own],
      );
    }

    work.write(page, settleColumns(next, [spot.parent], styles));

    return planned(work, page, {
      ids: content.map((b) => b.id),
      selection: () => {
        const all = work.roots(page);

        const near =
          findBlock(all, content[0]?.id ?? '') ??
          findBlock(all, beside?.children?.at(-1)?.id ?? beside?.id ?? '');

        return near
          ? caretAt(work, page, { block: near, edge: 'end' })
          : { type: 'page', page };
      },
    });
  }
}
