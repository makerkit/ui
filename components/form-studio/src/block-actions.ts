// What an author can do to blocks from the canvas, the outline, a menu or the
// keyboard. Every entry point ends in the same plan and one undo step.
import {
  flattenBlocks,
  isColumns,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import {
  blocks as selectBlocks,
  focusOf,
  type BlockRef,
  type Destination,
  type DocumentEdit,
  type EditPlan,
} from './contracts';
import { fragmentOf, type FragmentSource } from './fragments';
import type { Studio } from './model';
import { opening, outermost, selecting, structureOf } from './plan';
import { editBlocks } from './responsive';
import type { Structure } from './structure';
import { documentPage } from './studio-document';

export type Found = {
  block: Block;
  parent: Block | undefined;
  siblings: ReadonlyArray<Block>;
  index: number;
};

export function findBlock(
  s: Pick<Studio, 'store'>,
  ref: BlockRef | undefined,
): Found | undefined {
  if (!ref) {
    return;
  }

  const { definition, presentation } = s.store.get();
  const step = definition.steps.find((x) => x.id === ref.page);

  if (!step) {
    return;
  }

  function search(
    siblings: ReadonlyArray<Block>,
    parent: Block | undefined,
  ): Found | undefined {
    for (const [index, block] of siblings.entries()) {
      if (block.id === ref!.id) {
        return { block, parent, siblings, index };
      }

      const deep = block.children && search(block.children, block);

      if (deep) {
        return deep;
      }
    }

    return;
  }

  return search(documentPage(step, presentation).roots, undefined);
}

/** From the page down to the block itself. */
export function pathTo(s: Pick<Studio, 'store'>, ref: BlockRef): Array<Block> {
  const found = findBlock(s, ref);

  if (!found) {
    return [];
  }

  return [
    ...(found.parent ? pathTo(s, { page: ref.page, id: found.parent.id }) : []),
    found.block,
  ];
}

export const isGrid = (
  block: Block | undefined,
  styles: Studio['presentation']['theme']['styles'],
) => !!block && isColumns(block, styles);

export const asksQuestion = (block: Block) =>
  flattenBlocks([block]).some((b) => b.field);

export function run(
  s: Studio,
  plan: (structure: Structure) => EditPlan,
  /** What is selected afterwards: the changed blocks, unless told otherwise. */
  edit: (plan: EditPlan & { ok: true }) => DocumentEdit = selecting,
) {
  s.store.flush();
  const result = plan(structureOf(s));

  if (!result.ok) {
    if (!result.unchanged) {
      s.report(result.reason);
    }

    return false;
  }

  return s.commit(edit(result)) && tellLoss(s, result);
}

/** Pasting and converting can drop settings. Never do that silently. */
export function tellLoss(s: Studio, plan: EditPlan) {
  if (plan.ok && plan.loses?.length) {
    s.report('Left out: ' + plan.loses.join(', ') + '. Undo to bring it back.');
  }

  return true;
}

/** What a command on one row applies to: the whole selection when the row, or
 * a block it sits in, is part of it. */
export function targets(s: Studio, ref: BlockRef): ReadonlyArray<BlockRef> {
  const { selection } = s.store.get();

  if (selection.type !== 'blocks') {
    return [ref];
  }

  const above = new Set(pathTo(s, ref).map((b) => b.id));

  return selection.blocks.some((b) => b.page === ref.page && above.has(b.id))
    ? selection.blocks
    : [ref];
}

export type BlockAction =
  | 'duplicate'
  | 'remove'
  | 'section'
  | 'columns'
  | 'unwrap'
  | 'earlier'
  | 'later'
  | 'out'
  | 'lock'
  | 'link'
  | 'detach'
  | 'column-before'
  | 'column-after'
  | 'remove-column';

export function act(
  s: Studio,
  action: BlockAction,
  chosen: ReadonlyArray<BlockRef>,
) {
  const refs = outermost(s.store.get(), chosen);
  const first = refs[0];
  const last = refs.at(-1);
  const found = findBlock(s, first);

  if (!first || !last || !found) {
    return false;
  }

  const { page } = first;
  const parent = found.parent && { page, id: found.parent.id };
  const { styles } = s.store.get().presentation.theme;

  switch (action) {
    case 'duplicate':
    case 'remove':
      return run(s, (x) => x[action](refs));

    case 'section':
    case 'columns':
      return run(s, (x) => x.wrap(refs, action));

    case 'link':
    case 'detach':
      return run(s, (x) => x[action](first));

    case 'unwrap':
      return run(s, (x) => x.unwrap(first));

    case 'remove-column':
      return run(s, (x) => x.removeColumn(first));

    case 'column-before':
    case 'column-after': {
      const grid = isGrid(found.block, styles) ? first : parent;

      if (!grid) {
        return false;
      }

      const before =
        action === 'column-before'
          ? first.id
          : found.siblings[found.index + 1]?.id;

      return run(s, (x) =>
        isGrid(found.block, styles) || !before
          ? x.addColumn(grid)
          : x.addColumn(grid, before),
      );
    }

    case 'lock':
      return s.commit(
        editBlocks(s.store.get(), refs, (block) => {
          const { locked, ...rest } = block;
          return locked ? rest : { ...rest, locked: true };
        }),
      );

    case 'earlier': {
      const before = found.siblings[found.index - 1];

      if (!before) {
        return false;
      }

      return run(s, (x) =>
        x.move(refs, { page, parent: parent?.id ?? null, before: before.id }),
      );
    }

    case 'later': {
      const end = findBlock(s, last)!;

      if (!end.siblings[end.index + 1]) {
        return false;
      }

      const before = end.siblings[end.index + 2]?.id;

      return run(s, (x) =>
        x.move(refs, {
          page,
          parent: end.parent?.id ?? null,
          ...(before && { before }),
        }),
      );
    }

    case 'out': {
      // A column is a place, not a layer. Leaving it means leaving its grid.
      let outer = parent && findBlock(s, parent);

      if (outer && isGrid(outer.parent, styles)) {
        outer = findBlock(s, { page, id: outer.parent!.id });
      }

      if (!outer) {
        return false;
      }

      const before = outer.siblings[outer.index + 1]?.id;

      return run(s, (x) =>
        x.move(refs, {
          page,
          parent: outer.parent?.id ?? null,
          ...(before && { before }),
        }),
      );
    }
  }
}

/** To the end of another page, for authors who do not drag. */
export function toPage(
  s: Studio,
  chosen: ReadonlyArray<BlockRef>,
  page: string,
) {
  const refs = outermost(s.store.get(), chosen);
  return run(s, (x) => x.move(refs, { page, parent: null }));
}

export function insertPiece(s: Studio, piece: FragmentSource, to: Destination) {
  const content = fragmentOf(piece, s.draft.getSnapshot().editable.id);

  return run(
    s,
    (x) => x.insert(content, to),
    (plan) => opening(plan, content),
  );
}

/** The place right after a block, in the same container. */
export function afterBlock(s: Studio, ref: BlockRef): Destination {
  const found = findBlock(s, ref);
  const before = found?.siblings[found.index + 1]?.id;

  return {
    page: ref.page,
    parent: found?.parent?.id ?? null,
    ...(before && { before }),
  };
}

/** Where a palette click lands: inside or after what is selected. */
export function insertionPoint(s: Studio): Destination {
  const { selection } = s.store.get();
  const page = s.step.id;

  const ref =
    selection.type === 'blocks' ? selection.blocks.at(-1) : focusOf(selection);

  const found = findBlock(s, ref);
  const { styles } = s.store.get().presentation.theme;

  if (!ref || !found) {
    return { page, parent: null };
  }

  if (found.block.kind === 'group' && !found.block.locked) {
    return isGrid(found.block, styles)
      ? {
          page: ref.page,
          parent: found.block.children?.[0]?.id ?? found.block.id,
        }
      : { page: ref.page, parent: found.block.id };
  }

  return afterBlock(s, ref);
}

/** Cmd-click adds or removes one block, Shift-click takes everything between. */
export function pick(s: Studio, ref: BlockRef, mode: 'toggle' | 'extend') {
  const state = s.store.get();
  const { selection, definition, presentation } = state;

  const focus = focusOf(selection);
  let current: ReadonlyArray<BlockRef> = focus ? [focus] : [];

  if (selection.type === 'blocks') {
    current = selection.blocks;
  }

  current = current.filter((b) => b.page === ref.page);

  const step = definition.steps.find((x) => x.id === ref.page);

  if (!step) {
    return;
  }

  const page = documentPage(step, presentation);
  const all = page.all.map((b) => b.id);

  const anchor =
    (selection.type === 'blocks' && selection.anchor) || current[0] || ref;

  let ids = current.map((b) => b.id);

  if (mode === 'extend') {
    const [from, to] = [all.indexOf(anchor.id), all.indexOf(ref.id)].sort(
      (a, b) => a - b,
    );

    const range = new Set(all.slice(from, to! + 1));

    // A range that ends inside a section takes the blocks it reached, not the
    // section with everything after them. A clicked section counts whole.
    ids = page.all.flatMap((b) => {
      if (!range.has(b.id)) {
        return [];
      }

      if (b.id === ref.id || b.id === anchor.id) {
        return [b.id];
      }

      const below = flattenBlocks(b.children ?? []);
      return below.every((x) => range.has(x.id)) ? [b.id] : [];
    });
  } else {
    ids = ids.includes(ref.id)
      ? ids.filter((id) => id !== ref.id)
      : [...ids, ref.id];
  }

  const order = outermost(
    state,
    ids.map((id) => ({ page: ref.page, id })),
  ).map(({ id }) => {
    // The outline does not show a column around a single block, so what an
    // author sees and counts is that block.
    const [child, more] = page.byId.get(id)?.children ?? [];
    const parent = findBlock(s, { page: ref.page, id })?.parent;

    return mode === 'extend' &&
      id !== ref.id &&
      child &&
      !more &&
      isGrid(parent, presentation.theme.styles) &&
      !page.byId.get(id)!.name
      ? child.id
      : id;
  });

  const next = selectBlocks(ref.page, order);

  s.store.select(
    next.type === 'blocks'
      ? { ...next, anchor: mode === 'extend' ? anchor : ref }
      : next,
  );
}

export function turnText(
  s: Studio,
  ref: BlockRef,
  into: 'heading' | 'paragraph',
) {
  return run(s, (x) => x.turnInto(ref, into));
}
