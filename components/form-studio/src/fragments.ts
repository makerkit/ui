// Portable content: what travels through the clipboard, a duplicate, a slash
// command or a palette drop. Inserting it always creates new identities.
import {
  flattenBlocks,
  type Appearance,
  type ConversationScreen,
  type CustomFields,
  type FlowField,
  type FormLayoutBlock as Block,
  type FormStyles,
  type LayoutNode,
} from '@kit/forms/model';

import { quote, usesOf } from './dependencies';
import { uid, type Presentation, type Tool } from './model';
import type { DraftLine } from './questionnaire';
import { emptyHeading, emptyText, readText } from './rich-text';
import {
  answerText,
  cloneField,
  documentPage,
  mapAppearance,
  remapAnswers,
  type FieldLink,
  type StudioDocument,
} from './studio-document';

export type TextNode = Exclude<LayoutNode, { type: 'field' }>;

export type FragmentData = {
  version: 1;
  /** The form this came from. Its questions can be referenced only there. */
  origin: string;
  styles: FormStyles;
  /** References between questions, and to questions that stayed behind. */
  links: Array<FieldLink>;
  blocks: Array<Block>;
  fields: Array<FlowField>;
  copy: Record<string, LayoutNode>;
  appearance: Record<string, Appearance>;
  /** Conversation screens by question. */
  screens?: Record<string, ConversationScreen>;
  /** The first or last block is part of a line and joins the text around it. */
  open?: { start?: boolean; end?: boolean };
  /** Labels of referenced questions, to explain what cannot come along. */
  names?: Record<string, string>;
};

export type ElementKind =
  | 'feature'
  | 'callout'
  | 'section'
  | 'columns'
  | 'three'
  | 'image'
  | 'heading'
  | 'paragraph'
  | 'divider'
  | 'spacer';

export type FragmentSource =
  | { tool: Tool & { look?: Appearance } }
  | { element: ElementKind }
  | { lines: ReadonlyArray<DraftLine> };

export function emptyFragment(origin: string): FragmentData {
  return {
    version: 1,
    origin,
    styles: {},
    links: [],
    blocks: [],
    fields: [],
    copy: {},
    appearance: {},
  };
}

/** Build content for the slash menu, the palette or pasted lines. */
export function fragmentOf(
  source: FragmentSource,
  origin: string,
): FragmentData {
  const data = emptyFragment(origin);

  const text = (
    type: TextNode['type'],
    value: string,
    extra?: Partial<Block>,
  ) => {
    const block: Block = { kind: 'slot', id: uid('text'), ...extra };
    data.copy[block.id] = { type, text: value };
    return block;
  };

  // Waits for the author's words. Samples would reach respondents.
  const blank = (type: TextNode['type'], extra?: Partial<Block>): Block => ({
    kind: 'spacer',
    id: uid('text'),
    rich: type === 'heading' ? emptyHeading() : emptyText(),
    ...extra,
  });

  const question = (field: FlowField, look?: Appearance): Block => {
    const id = uid('question');

    if (look) {
      data.appearance[JSON.stringify([field.id])] = look;
    }

    data.fields.push(field);
    data.copy[id] = { type: 'field', field: field.id };
    return { kind: 'slot', id, field: field.id };
  };

  const column = (children: Array<Block> = []): Block => ({
    kind: 'group',
    id: uid('column'),
    children,
  });

  if ('tool' in source) {
    const { create, look } = source.tool;
    data.blocks = [question(create(uid()), look)];
  } else if ('lines' in source) {
    data.blocks = source.lines.map((line) => {
      if (line.kind === 'field') {
        return question(line.field, line.look);
      }

      if (!line.text) {
        return blank(line.kind);
      }

      return text(line.kind, line.text, line.rich && { rich: line.rich });
    });
  } else {
    data.blocks = [element(source.element)];
  }

  return data;

  function element(kind: ElementKind): Block {
    const id = uid('block');

    switch (kind) {
      case 'columns':
      case 'three': {
        const columns = kind === 'three' ? 3 : 2;

        return {
          kind: 'group',
          id,
          style: { columns, gap: 16 },
          children: Array.from({ length: columns }, () => column()),
        };
      }

      case 'section':
        return {
          kind: 'group',
          id,
          style: { padding: 16, radius: 12, fill: 'muted', gap: 12 },
          children: [],
        };
      case 'callout':
        return {
          kind: 'group',
          id,
          name: 'Callout',
          style: { gap: 4, padding: 16, radius: 12, fill: 'accent' },
          children: [
            blank('heading', { style: { size: 18 } }),
            blank('paragraph'),
          ],
        };
      case 'feature':
        return {
          kind: 'group',
          id,
          name: 'Image & text',
          style: { columns: 2, align: 'center', gap: 16 },
          children: [
            column([
              {
                kind: 'image',
                id: uid('image'),
                style: { radius: 14, height: 150 },
              },
            ]),
            {
              ...column([
                blank('heading', { style: { size: 26 } }),
                blank('paragraph'),
              ]),
              style: { gap: 6 },
            },
          ],
        };
      case 'heading':
        return text('heading', 'New heading');
      case 'paragraph':
        return blank('paragraph');
      case 'image':
        return { kind: 'image', id, style: { radius: 12 } };
      default:
        return { kind, id };
    }
  }
}

export function textContent(
  doc: StudioDocument,
  page: string,
  id: string,
): LayoutNode | undefined {
  const step = doc.definition.steps.find((s) => s.id === page);

  if (!step) {
    return;
  }

  const { layout, index } = documentPage(step, doc.presentation);
  return layout[index.get(id) ?? -1];
}

/** Copy whole blocks of one page. */
export function captureBlocks(
  doc: StudioDocument,
  page: string,
  {
    blocks,
    extensions,
    origin,
  }: { blocks: ReadonlyArray<Block>; extensions: CustomFields; origin: string },
): FragmentData {
  const data = emptyFragment(origin);
  const step = doc.definition.steps.find((s) => s.id === page)!;
  const { layout, index, fields } = documentPage(step, doc.presentation);
  const { theme, appearance } = doc.presentation;
  const screens: Record<string, ConversationScreen> = {};
  data.blocks = [...blocks];

  for (const block of flattenBlocks(data.blocks)) {
    const content = layout[index.get(block.id) ?? -1];

    if (content) {
      data.copy[block.id] = content;
    }

    const style = block.token && theme.styles?.[block.token];

    if (block.token && style) {
      data.styles[block.token] = style;
    }

    const field = block.field && fields.get(block.field);

    if (!field) {
      continue;
    }

    data.fields.push(field);

    mapAppearance(appearance, data.appearance, {
      from: [field.id],
      to: [field.id],
      copy: true,
    });

    const screen = theme.conversation?.questions?.[field.id];

    if (screen) {
      screens[field.id] = screen;
    }
  }

  if (Object.keys(screens).length) {
    data.screens = screens;
  }

  if (data.fields.length || data.blocks.some((b) => b.rich || b.children)) {
    const own = new Set(data.fields.map((f) => f.id));
    const names: Record<string, string> = {};

    for (const use of data.fields.length
      ? usesOf(doc.definition, extensions)
      : []) {
      if (use.owner.kind !== 'field' || !own.has(use.owner.id) || !use.path) {
        continue;
      }

      data.links.push({
        owner: use.owner.id,
        target: use.target,
        path: use.path,
        ...(use.source === 'context' && { context: true }),
      });
    }

    const outside = new Set(
      data.links.flatMap((l) => (own.has(l.target) ? [] : [l.target])),
    );

    for (const s of outside.size ? doc.definition.steps : []) {
      for (const f of s.fields) {
        if (outside.has(f.id)) {
          names[f.id] = f.label;
        }
      }
    }

    if (Object.keys(names).length) {
      data.names = names;
    }
  }

  return structuredClone(data);
}

/** Merge parts copied from several pages, whose block IDs may repeat. */
export function combineFragments(
  parts: ReadonlyArray<FragmentData>,
): FragmentData {
  const [first, ...rest] = parts;

  if (!first) {
    throw Error('Nothing to combine.');
  }

  if (!rest.length) {
    return first;
  }

  const result = structuredClone(first);

  for (const part of rest) {
    const next = structuredClone(part);

    for (const block of flattenBlocks(next.blocks)) {
      const content = next.copy[block.id];
      block.id = uid('clip');

      if (content) {
        result.copy[block.id] = content;
      }
    }

    result.blocks.push(...next.blocks);
    result.fields.push(...next.fields);
    result.links.push(...next.links);
    Object.assign(result.appearance, next.appearance);
    Object.assign(result.styles, next.styles);

    if (next.screens) {
      result.screens = { ...result.screens, ...next.screens };
    }

    if (next.names) {
      result.names = { ...result.names, ...next.names };
    }
  }

  const start = first.open?.start;
  const end = rest.at(-1)!.open?.end;
  delete result.open;

  if (start || end) {
    result.open = { ...(start && { start }), ...(end && { end }) };
  }

  return result;
}

export type Instance = {
  blocks: Array<Block>;
  texts: Map<string, TextNode>;
  fields: Map<string, FlowField>;
  appearance: Record<string, Appearance>;
  screens: Record<string, ConversationScreen>;
  styles: FormStyles;
  /** Which question needs which, by their new IDs. */
  uses: Array<{ owner: string; target: string }>;
  loses: Array<string>;
};

const LIMITS = {
  visibleWhen: 'when it shows',
  requiredWhen: 'when it is required',
} as const;

/** Drop the smallest setting that holds a reference which cannot come along. */
function dropReference(
  field: FlowField,
  path: ReadonlyArray<string>,
): { field: FlowField; setting: string } {
  const result = structuredClone(field) as unknown as Record<string, unknown>;
  const [key, index, inner] = path;

  if (key === 'visibleWhen' || key === 'requiredWhen') {
    delete result[key];
    return { field: result as unknown as FlowField, setting: LIMITS[key] };
  }

  if (key === 'options' && inner === 'visibleWhen') {
    const option = (result.options as Array<Record<string, unknown>>)[
      Number(index)
    ];

    if (option) {
      delete option.visibleWhen;
    }

    return { field: result as unknown as FlowField, setting: 'option rules' };
  }

  if (key === 'bindings') {
    delete result.bindings;
    return { field: result as unknown as FlowField, setting: 'linked lookup' };
  }

  if (key === 'formula') {
    result.formula = {
      op: 'value',
      value:
        field.type === 'calculated_decimal'
          ? (0).toFixed('scale' in field ? field.scale : 2)
          : 0,
    };

    return { field: result as unknown as FlowField, setting: 'calculation' };
  }

  if (key === 'fields' && field.type === 'repeat') {
    const at = Number(index);
    const child = dropReference(field.fields[at]!, path.slice(2));
    const fields = field.fields.with(at, child.field as never);
    return { field: { ...field, fields }, setting: child.setting };
  }

  if (key) {
    delete result[key];
  }

  return { field: result as unknown as FlowField, setting: 'checks' };
}

/**
 * New identities for everything in a fragment: blocks, questions and the rules
 * between them. Option IDs stay, because they are scoped to their question.
 * References to anything the form does not have (`keeps`) are given up.
 */
export function instantiate(
  data: FragmentData,
  design: Presentation,
  keeps: (id: string, context: boolean) => boolean,
): Instance {
  const blocks = structuredClone(data.blocks);
  const all = flattenBlocks(blocks);
  const placed = new Set(all.flatMap((b) => (b.field ? [b.field] : [])));
  const source = data.fields.filter((f) => placed.has(f.id));
  const ids = new Map(source.map((f) => [f.id, uid()]));
  const loses = new Set<string>();
  const appearance: Record<string, Appearance> = {};
  const screens: Record<string, ConversationScreen> = {};
  const fields = new Map<string, FlowField>();
  const texts = new Map<string, TextNode>();
  const styles: FormStyles = {};
  const tokens = new Map<string, string>();
  const uses: Instance['uses'] = [];

  const words = (text: string) =>
    answerText(text, ids).replace(
      /\{\{([^{}|]+)(?:\|([^{}]*))?\}\}/g,
      (whole, id: string, label?: string) =>
        fields.has(id) || [...ids.values()].includes(id) || keeps(id, false)
          ? whole
          : (label ?? data.names?.[id] ?? ''),
    );

  for (const [name, style] of Object.entries(data.styles)) {
    let key = name;

    for (
      let i = 2;
      Object.hasOwn(design.theme.styles ?? {}, key) &&
      JSON.stringify(design.theme.styles![key]) !== JSON.stringify(style);
      i++
    ) {
      key = name + ' ' + i;
    }

    if (!Object.hasOwn(design.theme.styles ?? {}, key)) {
      styles[key] = style;
    }

    tokens.set(name, key);
  }

  for (const original of source) {
    let field = original;
    const kept: Array<FieldLink> = [];
    const dropped = new Set<string>();

    for (const link of data.links) {
      if (link.owner !== original.id) {
        continue;
      }

      const own = !link.context && ids.has(link.target);

      if (own || keeps(link.target, !!link.context)) {
        kept.push(link);
        continue;
      }

      // Several references usually sit in one rule.
      const root = link.path
        .slice(0, link.path[0] === 'fields' ? 3 : 1)
        .join('/');

      if (dropped.has(root)) {
        continue;
      }

      dropped.add(root);
      const result = dropReference(field, link.path);
      field = result.field;
      const target = data.names?.[link.target];

      loses.add(
        quote(original.label) +
          ': ' +
          result.setting +
          (target ? ' (uses ' + quote(target) + ')' : ''),
      );
    }

    const links = kept.filter(
      (l) =>
        ![...dropped].some((root) =>
          (l.path.join('/') + '/').startsWith(root + '/'),
        ),
    );

    const id = ids.get(original.id)!;
    const copy = cloneField(field, ids, links);
    fields.set(id, { ...copy, label: words(copy.label) });

    for (const { target, context } of links) {
      if (!context) {
        uses.push({ owner: id, target: ids.get(target) ?? target });
      }
    }

    mapAppearance(data.appearance, appearance, {
      from: [original.id],
      to: [id],
      copy: true,
    });

    const look = appearance[JSON.stringify([id])];

    if (look?.description) {
      look.description = words(look.description);
    }

    const screen = data.screens?.[original.id];

    if (screen) {
      screens[id] = structuredClone(screen);
    }
  }

  for (const block of all) {
    const content = data.copy[block.id];
    block.id = uid('block');
    // A copy is its own section until the author links it.
    delete block.component;
    delete block.part;
    delete block.overrides;
    delete block.locked;

    if (block.token) {
      block.token = tokens.get(block.token) ?? block.token;
    }

    if (block.field) {
      block.field = ids.get(block.field) ?? block.field;
      continue;
    }

    if (block.rich) {
      remapAnswers(block.rich, ids);

      const own = new Set(ids.values());

      for (const label of releaseAnswers(
        block.rich,
        (id) => own.has(id) || keeps(id, false),
      )) {
        loses.add('The answer to ' + quote(label) + ' in the text');
      }
    }

    if (content && content.type !== 'field') {
      texts.set(block.id, {
        ...content,
        text:
          block.rich && !readText(block.rich).empty
            ? readText(block.rich).text
            : words(content.text),
      });
    }
  }

  return {
    blocks,
    texts,
    fields,
    appearance,
    screens,
    styles,
    uses,
    loses: [...loses],
  };
}

/** Turn answers this form does not collect into the words that stood for them. */
function releaseAnswers(
  value: unknown,
  keeps: (id: string) => boolean,
): Array<string> {
  if (!value || typeof value !== 'object') {
    return [];
  }

  const node = value as Record<string, unknown>;

  if (
    node.type === 'mention' &&
    node.entityType === 'answer' &&
    typeof node.id === 'string' &&
    !keeps(node.id)
  ) {
    const label = String(node.label);

    for (const key of ['id', 'label', 'trigger', 'entityType']) {
      delete node[key];
    }

    Object.assign(node, { type: 'text', text: label });
    return [label];
  }

  return Object.values(node).flatMap((child) => releaseAnswers(child, keeps));
}
