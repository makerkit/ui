'use client';
import type {
  FormBlockStyle as Style,
  FormLayoutBlock as Block,
} from '@kit/forms/model';

import { isGrid, pathTo, run } from './block-actions';
import { property } from './block-controls';
import type { BlockRef } from './contracts';
import { useDesign } from './design-context';
import type { Studio } from './model';
import { structureOf } from './plan';
import { editStyle, sourceOf, valueAt, type StyleKey } from './responsive';
import type { Sharing } from './structure';

export type Edit = {
  studio: Studio;
  refs: ReadonlyArray<BlockRef>;
  block: Block;
  /** Effective values at the size being edited. */
  values: Style;
  source: (key: StyleKey) => ReturnType<typeof sourceOf>;
  update: (delta: { [K in StyleKey]?: Style[K] | undefined }) => void;
  reset: (keys: ReadonlyArray<StyleKey>) => void;
  /** Set inside a linked section. */
  copies?: Copies | undefined;
};

type Copies = {
  sharing: (keys: ReadonlyArray<StyleKey>) => Sharing;
  /** Keep these here, or go back to what the other copies show. */
  only: (keys: ReadonlyArray<StyleKey>, here: boolean) => void;
};

export const scope = {
  desktop: 'Applies to every size, unless a smaller one differs.',
  tablet: 'Applies to tablet and mobile. Desktop stays as it is.',
  mobile: 'Applies to mobile only.',
};

export type Target = {
  studio: Studio;
  refs: ReadonlyArray<BlockRef>;
  block: Block;
};

export function useEdit({ studio: s, refs, block }: Target) {
  const { size } = useDesign();
  const { styles } = s.presentation.theme;
  const values = valueAt(block, size, styles);
  const path = pathTo(s, refs[0]!);
  const parent = path.at(-2);
  const outer = parent && valueAt(parent, size, styles);
  const row = path.at(-3);
  const linked = path.findLast((b) => b.component);
  const columns = outer && isGrid(parent, styles) ? (outer.columns ?? 1) : 1;

  const structure = linked && structureOf(s);

  const copiesOf = (refs: ReadonlyArray<BlockRef>): Copies | undefined =>
    structure && {
      sharing(keys) {
        const found = refs.flatMap((r) =>
          keys.map((key) => structure.sharing(r, property(size, key))),
        );

        if (found.includes('overridden')) {
          return 'overridden';
        }

        return found.includes('shared') ? 'shared' : 'local';
      },
      only(keys, here) {
        const list = keys.map((key) => property(size, key));

        for (const ref of refs) {
          run(s, (x) => (here ? x.override(ref, list) : x.reset(ref, list)));
        }
      },
    };

  function editOf(refs: ReadonlyArray<BlockRef>, block: Block): Edit {
    const update: Edit['update'] = (delta) => {
      s.store.flush();
      s.commit(editStyle(s.store.get(), refs, { size, delta }));
    };

    return {
      studio: s,
      copies: copiesOf(refs),
      refs,
      block,
      values: valueAt(block, size, styles),
      update,
      source: (key) => sourceOf(block, size, { key, styles }),
      reset: (keys) =>
        update(Object.fromEntries(keys.map((key) => [key, undefined]))),
    };
  }

  const e = editOf(refs, block);

  // Alone in its column, a block stands for that column: the outline hides the
  // column, so the place in the row has to be editable from here.
  const cell =
    parent && isGrid(row, styles) && parent.children?.length === 1
      ? editOf([{ page: refs[0]!.page, id: parent.id }], parent)
      : e;

  const tracks =
    cell === e || !row ? columns : (valueAt(row, size, styles).columns ?? 1);

  return { e, cell, tracks, columns, parent, outer, size, values };
}
