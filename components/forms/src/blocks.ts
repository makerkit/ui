import type { LayoutNode } from '@makerkit/forms-core';

// Slots carry identity and visual settings only. Text and answers always come from Stack.
export type FormBlockStyle = {
  columns?: number;
  tracks?: Array<number>;
  span?: number;
  start?: number;
  rowSpan?: number;
  self?: 'auto' | 'start' | 'center' | 'end' | 'stretch';
  justifySelf?: 'auto' | 'start' | 'center' | 'end' | 'stretch';
  grow?: number;
  minHeight?: number;
  order?: number;
  hidden?: boolean;
  source?: string;
  fit?: 'contain' | 'cover';
  x?: number;
  y?: number;
  z?: number;
  columnGap?: number;
  rowGap?: number;
  flow?: 'grid' | 'row' | 'stack';
  wrap?: boolean;
  justify?: 'start' | 'center' | 'end' | 'space-between';
  width?: 'fill' | 'auto' | 'px' | '%';
  widthValue?: number;
  minWidth?: number;
  maxWidth?: number;
  margin?: number;
  sides?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
  margins?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
  edges?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
  line?: number;
  stroke?: string;
  dash?: 'solid' | 'dashed' | 'dotted';
  shadow?: 'none' | 'soft' | 'deep';
  family?: 'sans' | 'serif' | 'mono';
  weight?: number;
  leading?: number;
  tracking?: number;
  gradient?: string;
  angle?: number;
  background?: string;
  focalX?: number;
  focalY?: number;

  ratio?: number;
  align?: 'start' | 'center' | 'end' | 'stretch';
  gap?: number;
  padding?: number;
  radius?: number;
  border?: boolean;
  fill?: string;
  height?: number;
  color?: string;
  size?: number;
  textAlign?: 'left' | 'center' | 'right';
};
export type FormLayoutBlock = {
  id: string;
  kind: 'slot' | 'group' | 'divider' | 'spacer' | 'image';
  name?: string;
  field?: string;
  children?: Array<FormLayoutBlock>;
  src?: string;
  alt?: string;
  fit?: 'contain' | 'cover';
  style?: FormBlockStyle;
  tablet?: FormBlockStyle;
  mobile?: FormBlockStyle;
  rich?: import('@kit/editor/model').EditorDocument;
  token?: string;
  locked?: boolean;
  component?: string;
  /** Linked sections: the block this one matches in every copy. */
  part?: string;
  /** Linked sections: settings this copy keeps to itself. */
  overrides?: Array<string>;
  /** Groups only. A conversation shows the questions inside on one screen, with
   * this design. Every other renderer ignores it. */
  screen?: import('./model').ConversationScreen;
};
export type FormLayouts = Record<string, Array<FormLayoutBlock>>;
export function flattenBlocks(
  nodes: Array<FormLayoutBlock>,
): Array<FormLayoutBlock> {
  return nodes.flatMap((node) =>
    node.kind === 'group'
      ? [node, ...flattenBlocks(node.children ?? [])]
      : [node],
  );
}
/** How deep an editor may nest groups and columns. Saved content is always read
 * in full: a reader never drops what an older or newer editor wrote. */
export const FORM_LAYOUT_DEPTH = 32;

const SIZES = ['desktop', 'tablet', 'mobile'] as const;

/** Settings that place a block in its parent, not settings of the block. */
const PLACEMENT = ['span', 'start', 'rowSpan', 'self', 'order'] as const;

function columnsAt(style: FormBlockStyle) {
  return (style.flow ?? 'grid') === 'grid' ? columnWeights(style).length : 1;
}

/** True when the group shows columns at any size. */
export function isColumns(block: FormLayoutBlock, styles?: FormStyles) {
  if (block.kind !== 'group') {
    return false;
  }

  const shared = block.token ? styles?.[block.token] : undefined;

  return (
    [block, shared].some(
      (s) => s?.style?.columns || s?.tablet?.columns || s?.mobile?.columns,
    ) && SIZES.some((size) => columnsAt(blockStyle(block, size, styles)) > 1)
  );
}

/** A group that stacks its children, and can therefore be a column. */
export function isStack(block: FormLayoutBlock, styles?: FormStyles) {
  return (
    block.kind === 'group' &&
    !isColumns(block, styles) &&
    blockStyle(block, 'desktop', styles).flow !== 'row'
  );
}

function wrapColumn({
  block,
  parent,
  id,
  styles,
}: {
  block: FormLayoutBlock;
  parent: FormLayoutBlock;
  id: string;
  styles?: FormStyles | undefined;
}): FormLayoutBlock {
  const shared = block.token ? styles?.[block.token] : undefined;

  const column: FormLayoutBlock = {
    kind: 'group',
    id,
    ...(block.part && { part: 'column:' + block.part }),
  };

  const inner: FormLayoutBlock = { ...block };

  for (const key of ['style', 'tablet', 'mobile'] as const) {
    const own = block[key];
    const outer: Record<string, unknown> = {};
    const rest: FormBlockStyle = { ...own };

    for (const name of PLACEMENT) {
      const value = own?.[name] ?? shared?.[key]?.[name];

      if (value !== undefined) {
        outer[name] = value;
      }

      delete rest[name];
    }

    // A named style would otherwise still span rows inside the column.
    if (shared?.[key]?.rowSpan) {
      rest.rowSpan = 1;
    }

    if (Object.keys(outer).length) {
      column[key] = outer;
    }

    if (Object.keys(rest).length) {
      inner[key] = rest;
    } else {
      delete inner[key];
    }
  }

  // Equal heights used to stretch the block itself.
  if (
    SIZES.some(
      (size) =>
        (blockStyle(block, size, styles).self ??
          blockStyle(parent, size, styles).align) === 'stretch',
    )
  ) {
    column.style = { ...column.style, align: 'stretch' };
  }

  return { ...column, children: [inner] };
}

/**
 * Columns are the children of a group that shows more than one column at any
 * size, so each child has to be a container. Wraps the others without changing
 * how they render. Safe to run on every read: IDs are derived, untouched
 * branches keep their identity and a second run changes nothing. Hosts can run
 * it once over saved layouts to migrate them.
 */
export function normalizeColumns(
  roots: Array<FormLayoutBlock>,
  styles?: FormStyles,
): Array<FormLayoutBlock> {
  let ids: Set<string> | undefined;

  function visit(
    nodes: Array<FormLayoutBlock>,
    grid?: FormLayoutBlock,
  ): Array<FormLayoutBlock> {
    let changed = false;

    const next = nodes.map((block) => {
      let result = block;

      if (block.kind === 'group' && block.children) {
        const children = visit(
          block.children,
          isColumns(block, styles) ? block : undefined,
        );

        if (children !== block.children) {
          result = { ...block, children };
        }
      }

      if (grid && !isStack(block, styles)) {
        ids ??= new Set(flattenBlocks(roots).map((b) => b.id));
        let id = 'column:' + block.id;

        while (ids.has(id)) {
          id += '-';
        }

        ids.add(id);
        result = wrapColumn({ block: result, parent: grid, id, styles });
      }

      if (result !== block) {
        changed = true;
      }

      return result;
    });

    return changed ? next : nodes;
  }

  return visit(roots);
}

export function bindBlocks(
  layout: ReadonlyArray<LayoutNode>,
  saved?: Array<FormLayoutBlock>,
  styles?: FormStyles,
) {
  const ids = new Set<string>();

  const fields = new Set(
    layout.flatMap((n) => (n.type === 'field' ? [n.field] : [])),
  );

  let textCount = layout.filter((n) => n.type !== 'field').length;
  const used = new Set<string>();

  function trim(nodes: Array<FormLayoutBlock>): Array<FormLayoutBlock> {
    if (!Array.isArray(nodes)) {
      return [];
    }

    let changed = false;

    const next = nodes.flatMap((block): Array<FormLayoutBlock> => {
      if (!block?.id || ids.has(block.id)) {
        return [];
      }

      ids.add(block.id);

      if (block.kind === 'group') {
        const children = trim(block.children ?? []);

        if (children === block.children) {
          return [block];
        }

        changed = true;
        return [{ ...block, children }];
      }

      if (block.kind === 'slot') {
        if (block.field) {
          if (!fields.has(block.field) || used.has(block.field)) {
            return [];
          }

          used.add(block.field);
        } else if (textCount-- <= 0) {
          return [];
        }
      }

      return [block];
    });

    return changed || next.length !== nodes.length ? next : nodes;
  }

  const roots = normalizeColumns(trim(saved ?? []), styles);
  const slots = flattenBlocks(roots).filter((n) => n.kind === 'slot');
  // New SDK fields are inserted beside their following sibling. Reordered slots
  // always follow semantic order, including after external edits and imports.
  const byField = new Map(slots.map((n) => [n.field, n]));
  const contents = slots.filter((n) => !n.field);
  const index = new Map<string, number>();
  let text = 0;

  const ordered = layout.map((n, i) => {
    const field = n.type === 'field' ? n.field : undefined;
    let block = field ? byField.get(field) : contents[text++];

    if (!block) {
      let id = field ? 'field:' + field : 'text:' + i;

      while (ids.has(id)) {
        id += '-';
      }

      ids.add(id);
      block = { kind: 'slot', id, ...(field && { field }) };
    }

    index.set(block.id, i);
    return block;
  });

  let cursor = 0;
  const present = new Set(slots.map((n) => n.id));
  const holding = new Set<string>();

  function survey(nodes: Array<FormLayoutBlock>): boolean {
    let found = false;

    for (const n of nodes) {
      const holds =
        n.kind === 'group' ? survey(n.children ?? []) : n.kind === 'slot';

      if (holds) {
        holding.add(n.id);
      }

      found ||= holds;
    }

    return found;
  }

  function place(
    nodes: Array<FormLayoutBlock>,
    grid: boolean,
  ): Array<FormLayoutBlock> {
    const next = nodes.flatMap((n): Array<FormLayoutBlock> => {
      if (!holding.has(n.id)) {
        return [n];
      }

      const result: Array<FormLayoutBlock> = [];

      // Unplaced slots preceding a section stay outside the section, but never
      // become a column of their own.
      while (
        !grid &&
        cursor < ordered.length &&
        !present.has(ordered[cursor]!.id)
      ) {
        result.push(ordered[cursor++]!);
      }

      if (n.kind === 'group') {
        const children = place(n.children ?? [], isColumns(n, styles));
        result.push(children === n.children ? n : { ...n, children });
      } else if (ordered[cursor]) {
        result.push(ordered[cursor++]!);
      }

      return result;
    });

    return next.length === nodes.length && next.every((n, i) => n === nodes[i])
      ? nodes
      : next;
  }

  survey(roots);
  const placed = place(roots, false);

  return {
    roots:
      cursor < ordered.length ? [...placed, ...ordered.slice(cursor)] : placed,
    index,
  };
}
export function imageSource(value: string | undefined) {
  if (!value || /[\\\s]/.test(value)) {
    return;
  }

  if (/^\/(?!\/)/.test(value)) {
    return value;
  }

  try {
    const url = new URL(value);

    if (url.protocol === 'https:' && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return;
  }
}

export type FormStyles = Record<
  string,
  Pick<FormLayoutBlock, 'style' | 'mobile' | 'tablet'>
>;
export type FormSize = 'desktop' | 'tablet' | 'mobile';
export function columnWeights(s: FormBlockStyle) {
  const count = Math.max(1, Math.min(12, Math.round(s.columns ?? 1)));
  const r = Math.max(1, Math.min(99, s.ratio ?? 50));

  if (count === 2) {
    return [r, 100 - r];
  }

  return Array.from({ length: count }, (_, i) =>
    Math.max(0.1, Math.min(1000, Number(s.tracks?.[i] ?? 1) || 1)),
  );
}
export function blockStyle(
  block: FormLayoutBlock,
  size: FormSize,
  tokens?: FormStyles,
): FormBlockStyle {
  const linked = block.token ? tokens?.[block.token] : undefined;
  const base = { ...linked?.style, ...block.style };

  if (size === 'desktop') {
    return base;
  }

  const mid = { ...base, ...linked?.tablet, ...block.tablet };

  if (size === 'tablet') {
    return mid;
  }

  return {
    ...mid,
    columns: 1,
    span: 1,
    start: 0,
    rowSpan: 1,
    flow: mid.flow === 'row' ? 'stack' : (mid.flow ?? 'grid'),
    ...linked?.mobile,
    ...block.mobile,
  };
}

/** Bind once against the authored page, then prune against the SDK projection.
 * A decoration belongs to its next slot or the last slot at the end of a step. */
export function projectedBlocks(
  layout: ReadonlyArray<LayoutNode>,
  saved: Array<FormLayoutBlock> | undefined,
  ...[page, screen = false, styles]: [
    page: ReadonlyArray<
      | { type: 'field'; field: { id: string } }
      | Exclude<LayoutNode, { type: 'field' }>
    >,
    screen?: boolean,
    styles?: FormStyles,
  ]
) {
  const { roots, index: source } = bindBlocks(layout, saved, styles);
  const index = new Map<string, number>();
  const owner = new Map<string, boolean>();
  const used = new Set<number>();
  const nodes = flattenBlocks(roots);

  for (const node of nodes) {
    const item = layout[source.get(node.id) ?? -1];

    if (!item) {
      continue;
    }

    let pos = page.indexOf(item as Exclude<LayoutNode, { type: 'field' }>);

    if (pos < 0) {
      pos = page.findIndex(
        (p, i) =>
          !used.has(i) &&
          (p.type === 'field'
            ? item.type === 'field' && p.field.id === item.field
            : item.type === p.type && p.text === item.text),
      );
    }

    if (pos >= 0) {
      index.set(node.id, pos);
      used.add(pos);
    }
  }

  let visible = false;
  const last = nodes.findLast((b) => b.kind === 'slot');

  if (last) {
    visible = index.has(last.id);
  }

  for (const n of nodes.reverse()) {
    if (n.kind === 'slot') {
      visible = index.has(n.id);
    }

    owner.set(n.id, visible);
  }

  function project(list: Array<FormLayoutBlock>): Array<FormLayoutBlock> {
    return list.flatMap((b): Array<FormLayoutBlock> => {
      if (b.kind === 'group') {
        const children = project(b.children ?? []);

        if (!children.length) {
          return [];
        }

        const group = { ...b, children };

        if (screen && children.length === 1 && (b.children?.length ?? 0) > 1) {
          return [
            {
              ...group,
              style: { ...b.style, columns: 1 },
              tablet: { ...b.tablet, columns: 1 },
              mobile: { ...b.mobile, columns: 1 },
            },
          ];
        }

        return [group];
      }

      if (b.kind === 'slot' ? !index.has(b.id) : screen && !owner.get(b.id)) {
        return [];
      }

      return [b];
    });
  }

  return { roots: project(roots), index };
}
