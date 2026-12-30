// Reads and writes one size at a time. Values come from the same function the
// respondent form uses, so what the inspector reports is what people see.
import {
  blockStyle,
  type FormBlockStyle as Style,
  type FormLayoutBlock as Block,
  type FormSize,
  type FormStyles,
} from '@kit/forms/model';

import type { BlockRef, DocumentEdit } from './contracts';
import { documentPage, type StudioDocument } from './studio-document';

export type StyleKey = keyof Style;

export type Source =
  /** Nobody set it: the control shows the built-in value. */
  | 'default'
  /** A shared named style. */
  | 'named'
  | FormSize
  /** Small screens stack columns until told otherwise. */
  | 'stacked';

export const sizes: ReadonlyArray<FormSize> = ['desktop', 'tablet', 'mobile'];

export const sizeName = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  mobile: 'Mobile',
} as const satisfies Record<FormSize, string>;

const slot = { desktop: 'style', tablet: 'tablet', mobile: 'mobile' } as const;
const stacked = new Set<StyleKey>(['columns', 'span', 'start', 'rowSpan']);

/** What the author set on this block, at this size only. */
export function ownStyle(block: Block, size: FormSize): Style {
  return block[slot[size]] ?? {};
}

const has = (style: Style | undefined, key: StyleKey) =>
  !!style && style[key] !== undefined;

export function sourceOf(
  block: Block,
  size: FormSize,
  { key, styles }: { key: StyleKey; styles: FormStyles | undefined },
): Source {
  const named = block.token ? styles?.[block.token] : undefined;

  // Mirrors the order blockStyle merges in, nearest first.
  if (size === 'mobile') {
    if (has(block.mobile, key)) {
      return 'mobile';
    }

    if (has(named?.mobile, key)) {
      return 'named';
    }

    if (stacked.has(key)) {
      return 'stacked';
    }

    if (key === 'flow' && blockStyle(block, 'tablet', styles).flow === 'row') {
      return 'stacked';
    }
  }

  if (size !== 'desktop') {
    if (has(block.tablet, key)) {
      return 'tablet';
    }

    if (has(named?.tablet, key)) {
      return 'named';
    }
  }

  if (has(block.style, key)) {
    return 'desktop';
  }

  return has(named?.style, key) ? 'named' : 'default';
}

function replace(
  blocks: ReadonlyArray<Block>,
  ids: ReadonlySet<string>,
  change: (block: Block) => Block,
): Array<Block> {
  let touched = false;

  const next = blocks.map((block) => {
    let result = ids.has(block.id) ? change(block) : block;

    if (result.children) {
      const children = replace(result.children, ids, change);

      if (children !== result.children) {
        result = { ...result, children };
      }
    }

    touched ||= result !== block;
    return result;
  });

  return touched ? next : (blocks as Array<Block>);
}

/** Change blocks in place. Only the path to each one is copied. */
export function editBlocks(
  doc: StudioDocument,
  refs: ReadonlyArray<BlockRef>,
  change: (block: Block) => Block,
): DocumentEdit {
  const { presentation } = doc;
  const layouts = { ...presentation.layouts };

  for (const step of doc.definition.steps) {
    const ids = new Set(
      refs.flatMap((r) => (r.page === step.id ? [r.id] : [])),
    );

    if (ids.size) {
      layouts[step.id] = replace(
        documentPage(step, presentation).roots,
        ids,
        change,
      );
    }
  }

  return { commands: [], presentation: { ...presentation, layouts } };
}

/** `undefined` removes a value, which brings the inherited one back. */
export function editStyle(
  doc: StudioDocument,
  refs: ReadonlyArray<BlockRef>,
  {
    size,
    delta,
  }: { size: FormSize; delta: { [K in StyleKey]?: Style[K] | undefined } },
): DocumentEdit {
  const name = slot[size];

  const edit = editBlocks(doc, refs, (block) => {
    const style = { ...block[name], ...delta } as Style;

    for (const key of Object.keys(delta) as Array<StyleKey>) {
      if (delta[key] === undefined) {
        delete style[key];
      }
    }

    const { [name]: _, ...rest } = block;
    return Object.keys(style).length ? { ...rest, [name]: style } : rest;
  });

  // Sliders and arrow keys send many values for one intent.
  return {
    ...edit,
    typing: [
      'style',
      size,
      ...refs.map((r) => r.page + '/' + r.id),
      ...Object.keys(delta),
    ].join(' '),
  };
}

export function valueAt(
  block: Block,
  size: FormSize,
  styles: FormStyles | undefined,
) {
  return blockStyle(block, size, styles);
}
