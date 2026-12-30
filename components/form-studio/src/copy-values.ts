import type { EditorDocument } from '@kit/editor/model';
import {
  flattenBlocks,
  type CustomFields,
  type FlowField,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import type { TextNode } from './fragments';
import { uid } from './model';
import { readText, retype } from './rich-text';
import {
  answerText,
  cloneField,
  fieldLinks,
  remapAnswers,
} from './studio-document';
import { same } from './tree';
import type { Workspace } from './workspace';

/** One setting a copy can keep to itself. Text and question wording are
 * `content`, the rest of a question is `settings`. */
export type Property =
  | 'content'
  | 'settings'
  | 'appearance'
  | 'image'
  | 'name'
  | 'token'
  | `${'style' | 'tablet' | 'mobile'}.${string}`;

export const sizes = ['style', 'tablet', 'mobile'] as const;

export const pictures = ['src', 'alt', 'fit'] as const;

export type Copy = { page: string; root: Block };

/** What a line says. An empty page needs a title, so one of its empty lines
 * stands in for it. To an author that is still an empty line. */
export function wordsOf(work: Workspace, page: string, block: Block) {
  const blank =
    block.kind === 'slot' && !!block.rich && readText(block.rich).empty;

  return {
    kind: blank ? 'spacer' : block.kind,
    rich: block.rich,
    text: blank ? undefined : work.text(page, block.id),
  };
}

type Part = { block: Block; root: boolean };

/** Blocks by the part they play. A repeated part is a new block. */
export function partsOf(root: Block, known?: ReadonlyMap<string, string>) {
  const parts = new Map<string, Part>();
  const names = new Map<string, string>();

  for (const block of flattenBlocks([root])) {
    let part =
      block === root
        ? 'root'
        : (block.part ?? known?.get(block.id) ?? block.id);

    while (parts.has(part)) {
      part = uid('part');
    }

    parts.set(part, { block, root: block === root });
    names.set(block.id, part);
  }

  return { parts, names };
}

export function valueOf(block: Block, property: Property): unknown {
  const [at, name] = property.split('.') as [keyof Block, string?];

  if (name) {
    return (block[at] as Record<string, unknown> | undefined)?.[name];
  }

  return block[at];
}

export function assign(
  block: Block,
  property: Property,
  value: unknown,
): Block {
  const [at, name] = property.split('.') as [keyof Block, string?];
  const next = { ...block } as Record<string, unknown>;

  if (!name) {
    if (value === undefined) {
      delete next[at];
    } else {
      next[at] = value;
    }

    return next as Block;
  }

  const style = { ...(block[at] as Record<string, unknown> | undefined) };

  if (value === undefined) {
    delete style[name];
  } else {
    style[name] = value;
  }

  if (Object.keys(style).length) {
    next[at] = style;
  } else {
    delete next[at];
  }

  return next as Block;
}

export type Values = Record<string, unknown>;

/** The same value in the edited copy and in this one when typing began. */
export type Start = readonly [theirs: unknown, mine: unknown];

const idsOf = (value: unknown) =>
  Array.isArray(value) && value.every((x) => typeof x?.id === 'string')
    ? value.map((x: { id: string }) => x.id)
    : undefined;

const itemOf = (list: unknown, id: string) =>
  idsOf(list) && (list as Array<Values>).find((x) => x.id === id);

const isValues = (value: unknown): value is Values =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** What this copy shows after the other one went from `was` to `now`. */
export function settle(
  was: unknown,
  now: unknown,
  { mine, start }: { mine: unknown; start?: Start | undefined },
): unknown {
  if (same(was, now) || same(now, mine)) {
    return mine;
  }

  const [old, next, own] = [idsOf(was), idsOf(now), idsOf(mine)];

  // Options and repeated questions change one by one.
  if (old && next && own) {
    return (same(old, own) ? next : own).map((id) => {
      const [a, b, c] = [itemOf(was, id), itemOf(now, id), itemOf(mine, id)];

      if (!c) {
        return b;
      }

      if (!a || !b) {
        return c;
      }

      return merge(a, b, {
        mine: c,
        keep: undefined,
        start: start && [itemOf(start[0], id), itemOf(start[1], id)],
      });
    });
  }

  return same(mine, was) && (!start || same(start[0], start[1])) ? now : mine;
}

/** `settle` for each key. Without `was` everything new is taken. */
export function merge(
  was: Values | undefined,
  now: Values,
  {
    mine,
    keep = () => false,
    start,
  }: {
    mine: Values;
    keep?: ((key: string) => boolean) | undefined;
    start?: Start | undefined;
  },
): Values {
  const next: Values = {};
  const [theirs, own] = (start ?? []) as Array<Values | undefined>;

  for (const key of new Set([...Object.keys(mine), ...Object.keys(now)])) {
    const [a, b, c] = [was?.[key], now[key], mine[key]];
    const first: Start | undefined = start && [theirs?.[key], own?.[key]];
    let value: unknown;

    if (keep(key)) {
      value = c;
    } else if (!was) {
      value = b;
    } else if (key === 'config' && isValues(a) && isValues(b) && isValues(c)) {
      value = merge(a, b, { mine: c, keep: undefined, start: first });
    } else {
      value = settle(a, b, { mine: c, start: first });
    }

    if (value !== undefined) {
      next[key] = value;
    }
  }

  return next;
}

/** One copy at one moment. */
export type Side = {
  work: Workspace;
  page: string;
  root: Block;
  parts: ReadonlyMap<string, Part>;
  /** The part each block plays. */
  names: ReadonlyMap<string, string>;
};

export const sideOf = (
  work: Workspace,
  { page, root }: Copy,
  known?: ReadonlyMap<string, string>,
): Side => ({ work, page, root, ...partsOf(root, known) });

const plainNodes = new Set([
  'root',
  'paragraph',
  'heading',
  'text',
  'linebreak',
  'mention',
]);

type TextTree = {
  type: string;
  tag?: string;
  format?: unknown;
  style?: unknown;
  indent?: unknown;
  children?: Array<TextTree>;
};

const linesOf = (doc: EditorDocument) =>
  (doc.state.root as TextTree).children ?? [];

/** What kind of line it is: a paragraph, or a heading of some level. */
function levelOf(doc: EditorDocument, type: TextNode['type']) {
  return type === 'heading' ? (linesOf(doc)[0]?.tag ?? 'h2') : type;
}

export function withLevel(doc: EditorDocument, level: string): EditorDocument {
  if (level === 'paragraph') {
    return retype(doc, level);
  }

  const next = structuredClone(retype(doc, 'heading'));
  const [first] = linesOf(next);

  if (first?.type === 'heading') {
    first.tag = level;
  }

  return next;
}

const isFormatted = (n: TextTree): boolean =>
  !plainNodes.has(n.type) ||
  !!(n.format || n.style || n.indent) ||
  !!n.children?.some(isFormatted);

type Option = { id: string; label?: string };

/**
 * Which option of a question is which in another copy. Copies made by linking
 * share the IDs. In others, saved answers use IDs of their own, which stay.
 */
export function pairOptions(from: Side, to: Side) {
  const known = new Map<string, ReadonlyMap<string, string> | undefined>();

  const optionsOf = ({ work, parts }: Side, part: string) => {
    const field = work.field(parts.get(part)?.block.field ?? '');

    return field && 'options' in field
      ? (field.options as ReadonlyArray<Option>)
      : [];
  };

  return (part: string) => {
    if (known.has(part)) {
      return known.get(part);
    }

    const [all, own] = [optionsOf(from, part), optionsOf(to, part)];
    const a = all.filter((x) => !own.some((y) => y.id === x.id));
    const b = own.filter((x) => !all.some((y) => y.id === x.id));

    const alike =
      a.length === b.length && a.some((x, i) => x.label === b[i]!.label);

    const pairs = alike
      ? new Map(a.map((x, i) => [x.id, b[i]!.id]))
      : undefined;

    known.set(part, pairs);
    return pairs;
  };
}

/**
 * A copy in the terms of another one. Where its rules and texts use an answer
 * from the section itself, they name the question `fieldOf` gives for the part,
 * so the values of two copies can be compared and exchanged. `optionOf` does
 * the same for the options of a question.
 */
export function reading(
  { work, page, parts }: Side,
  extensions: CustomFields,
  {
    fieldOf,
    optionOf = () => undefined,
  }: {
    fieldOf: (part: string) => string | undefined;
    optionOf?:
      | ((part: string) => ReadonlyMap<string, string> | undefined)
      | undefined;
  },
) {
  const ids = new Map<string, string>();
  const partOf = new Map<string, string>();

  for (const [part, { block }] of parts) {
    if (!block.field) {
      continue;
    }

    partOf.set(block.field, part);
    const to = fieldOf(part);

    if (to) {
      ids.set(block.field, to);
    }
  }

  const renamed =
    [...ids].some(([from, to]) => from !== to) ||
    [...partOf.values()].some((part) => optionOf(part));

  const links = renamed
    ? fieldLinks(work.doc.definition, extensions, new Set(ids.keys()))
    : [];

  const block = (part: string) => parts.get(part)?.block;

  const words = (value: EditorDocument) => {
    if (!renamed) {
      return value;
    }

    const next = structuredClone(value);
    remapAnswers(next, ids);
    return next;
  };

  /** Rules compare an answer with the ID of an option. */
  function renameOptions(field: FlowField, part: string, original: string) {
    const next = field as unknown as Values;

    for (const { owner, target, path, context } of links) {
      const pairs =
        owner === original && !context && optionOf(partOf.get(target) ?? '');

      if (!pairs) {
        continue;
      }

      let rule: unknown = next;

      for (const key of path.slice(0, -1)) {
        rule = (rule as Values)[key];
      }

      const to = (x: unknown) => pairs.get(x as string) ?? x;

      for (const [key, value] of Object.entries(rule as Values)) {
        if (key !== path.at(-1)) {
          (rule as Values)[key] = Array.isArray(value)
            ? value.map(to)
            : to(value);
        }
      }
    }

    const own = optionOf(part);

    if (own) {
      next.options = (next.options as Array<Option>).map((x) => ({
        ...x,
        id: own.get(x.id) ?? x.id,
      }));
    }

    return field;
  }

  return {
    ids,
    links,
    block,
    words,
    field(part: string): FlowField | undefined {
      const field = work.field(block(part)?.field ?? '');

      return field && renamed && ids.has(field.id)
        ? renameOptions(cloneField(field, ids, links), part, field.id)
        : field;
    },
    /** The look of a question and of what is inside it, by path. */
    looks(part: string): Record<string, Values> {
      const id = block(part)?.field;
      const found: Record<string, Values> = {};

      if (!id) {
        return found;
      }

      const start = JSON.stringify([id]).slice(0, -1);

      for (const [key, look] of Object.entries(work.appearance())) {
        if (!key.startsWith(start)) {
          continue;
        }

        const [, ...rest] = JSON.parse(key) as Array<string>;
        const pairs = look.choices && !rest.length && optionOf(part);

        found[JSON.stringify(rest)] = {
          ...look,
          ...(look.description && {
            description: answerText(look.description, ids),
          }),
          ...(pairs && {
            choices: Object.fromEntries(
              Object.entries(look.choices!).map(([option, value]) => [
                pairs.get(option) ?? option,
                value,
              ]),
            ),
          }),
        };
      }

      return found;
    },
    screen: (part: string) => work.screen(block(part)?.field ?? ''),
    /** A line of text, with its formatting only if it has any. */
    line(part: string) {
      const own = block(part);

      if (!own || own.field) {
        return;
      }

      const rich = work.rich(page, own);

      return {
        level: levelOf(rich, work.typeOf(page, own)),
        words: {
          text: answerText(readText(rich).text, ids),
          ...((isFormatted(rich.state.root as TextTree) ||
            linesOf(rich).some((n, i) => i > 0 && n.type === 'heading')) && {
            rich: words(retype(rich, 'paragraph')),
          }),
        },
      };
    },
  };
}
