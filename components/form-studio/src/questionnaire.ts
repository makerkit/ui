// Pasted text read as a questionnaire: numbered questions, answer options,
// required marks and `Type: label` lines become questions, the rest is text.
import { importHtml } from '@kit/editor/html';
import { importMarkdown } from '@kit/editor/markdown';
import {
  element,
  fromBlocks,
  inspectDocument,
  type EditorDocument,
  type NodeData,
} from '@kit/editor/model';
import type { Appearance, FlowField } from '@kit/forms/model';

import { uid, type Tool } from './model';
import { toolEntries, type ToolEntry } from './tools';

export type DraftLine =
  | { kind: 'heading' | 'paragraph'; text: string; rich?: EditorDocument }
  | { kind: 'field'; field: FlowField; look?: Appearance };

type Line = { text: string; rich?: EditorDocument; item?: Item };

/** A list item on a line of its own, until it is known not to be an option. */
type Item = {
  /** Items of one pasted list share this. */
  list: unknown;
  depth: number;
  type: string;
  start: number;
  checked?: boolean;
  children: Array<NodeData>;
};

const TITLE = /^#{1,3}\s+/;
const NUMBER = /^(?:Q\s*)?\(?(\d{1,3})[.):]\s+(?=\S)/i;
const REQUIRED = /\s*(?:\(required\)|\[required\]|(?<!\*)\*)$/i;
/** A question can end with a remark, such as "(optional)". */
const ASKS = /\?\s*(?:\([^()]*\))?$/;
const BLANK = /[\s:]*_{3,}$/;
const BULLET = /^[-*•◦▪‣]\s+(?=\S)/;
/** Between the cells of a pasted table row, which is never a question. */
const CELLS = ' · ';
/** Deeper lists do not fit in a stored document. */
const LEVELS = 5;
const YES_NO = /^\(?yes\s*(?:\/|\||,|or)\s*no\)?$/i;

const RANGE = String.raw`([01])\s*(?:-|–|—|\.\.|to)\s*(\d{1,2})`;

/** "(0-10)" after a question, or "on a scale from 1 to 5" within it. */
const SCALE = new RegExp(String.raw`\s*[([]\s*${RANGE}\s*[)\]]`, 'i');

const SCALE_WORDS = new RegExp(
  String.raw`\b(?:scale|rate|rating|from)\b.*?\b${RANGE}\b`,
  'i',
);

const SCALE_LINE = new RegExp(String.raw`^[([]?\s*${RANGE}\s*[)\]]?$`, 'i');

/** The numbers a question offers, or a line of nothing else below it. */
function scaleOf(text: string, below: string) {
  const line = SCALE_LINE.exec(below);
  const found = SCALE.exec(text) ?? SCALE_WORDS.exec(text) ?? line;

  if (!found || /^how many\b/i.test(text)) {
    return;
  }

  const [min, max] = [Number(found[1]), Number(found[2])];

  if (max < min + 2 || max > 10) {
    return;
  }

  return { min, max, line: found === line };
}

const OPTION =
  /^(?:[-*•◦▪‣–]\s+)?(?:(\[[ xX]?\]|☐|☑|☒)|\([ xX]?\)|○|◯|◉|●)\s*(.+)$|^[-*•◦▪‣–]\s+(.+)$|^\(?([a-z])[.)]\s+(.+)$/i;

type Option = { label: string; box: boolean; many: boolean };

/** Lettered options only count in order, so "A. Smith" stays a name. */
function optionOf(text: string, index: number): Option | undefined {
  const match = OPTION.exec(text);

  if (!match) {
    return;
  }

  const [, many, boxed, bullet, letter, lettered] = match;

  if (letter && letter.toLowerCase().charCodeAt(0) !== 97 + index) {
    return;
  }

  return {
    label: (boxed ?? bullet ?? lettered)!.trim(),
    box: !!boxed || !!letter,
    many: !!many,
  };
}

/** The options below a line, skipping empty lines between them. */
function optionsAfter(lines: ReadonlyArray<Line>, from: number) {
  const options: Array<Option> = [];
  let next = from;

  for (let i = from; i < lines.length; i++) {
    const { text } = lines[i]!;

    if (!text) {
      continue;
    }

    const option = optionOf(text, options.length);

    if (!option) {
      break;
    }

    options.push(option);
    next = i + 1;
  }

  return { options, next };
}

function read(
  lines: ReadonlyArray<Line>,
  known: Array<Tool>,
): Array<DraftLine> {
  const tools: Array<ToolEntry> = toolEntries(known);
  const result: Array<{ line: DraftLine; item?: Item }> = [];
  const byCommand = (name: string) => tools.find((t) => t.command === name);

  const named = (text: string) => {
    const match = /^(?:\/([\w-]+)\s+|([\w -]+?)\s*[:\t]\s*)(.+)$/.exec(text);
    const name = (match?.[1] ?? match?.[2])?.trim().toLowerCase();

    const tool =
      name &&
      tools.find((t) => t.command === name || t.name.toLowerCase() === name);

    return tool ? { tool, label: match![3]! } : undefined;
  };

  // One sure question among numbered lines makes the others questions too.
  const numbered = lines.some(({ text }, i) => {
    if (!NUMBER.test(text)) {
      return false;
    }

    const plain = text.replace(NUMBER, '');

    return (
      plain.replace(REQUIRED, '').endsWith('?') ||
      REQUIRED.test(plain) ||
      BLANK.test(plain) ||
      optionsAfter(lines, i + 1).options.length > 1
    );
  });

  for (let i = 0; i < lines.length; i++) {
    const { text, rich, item } = lines[i]!;

    if (!text) {
      continue;
    }

    const title = TITLE.test(text);
    const counted = NUMBER.test(text);
    const clean = text.replace(NUMBER, '');
    const typed = named(clean);
    const alone = /^\[ \]\s+/.test(clean);
    const { options, next } = optionsAfter(lines, i + 1);
    // A box on its own line is a question, not an option of the one above it.
    const several = !alone && options.length > 1;
    const short = clean.length <= 120 && !/[.!]\s/.test(clean);
    const following = lines.findIndex((l, j) => j > i && !!l.text);
    const below = lines[following]?.text ?? '';
    const scale = several || typed ? undefined : scaleOf(clean, below);

    const asks =
      !!typed ||
      alone ||
      ASKS.test(clean.replace(REQUIRED, '')) ||
      (counted && numbered) ||
      (short && scale && !scale.line) ||
      (short &&
        (REQUIRED.test(clean) ||
          BLANK.test(clean) ||
          (several && options.every((o) => o.box))));

    if (!title && asks && !text.includes(CELLS)) {
      const label = (typed?.label ?? clean.replace(/^\[ \]\s+/, ''))
        .replace(BLANK, '')
        .replace(REQUIRED, '')
        .replace(BLANK, '')
        .replace(scale ? SCALE : '', '')
        .trim();

      const yes = YES_NO.test(below);
      const answer = /^_{3,}$/.test(below);
      let inferred = 'text';

      if (several) {
        inferred = options.some((o) => o.many) ? 'multiple' : 'choice';
      } else if (yes) {
        inferred = 'boolean';
      } else if (scale) {
        inferred = scale.min ? 'scale' : 'opinion';
      } else if (/\be-?mail\b/i.test(label)) {
        inferred = 'email';
      } else if (/^how many\b/i.test(label)) {
        inferred = 'number';
      }

      const tool = typed?.tool ?? byCommand(inferred) ?? tools[0];

      if (tool && label) {
        const field = { ...tool.create(uid()), label } as FlowField;

        if (scale && field.type === 'rating') {
          Object.assign(field, { max: scale.max });
        }

        if (scale && field.type === 'number') {
          Object.assign(field, {
            constraints: { min: scale.min, max: scale.max, integer: true },
          });
        }

        if (REQUIRED.test(clean) && !field.type.startsWith('calculated')) {
          Object.assign(field, { required: true });
        }

        if ('options' in field && several) {
          Object.assign(field, {
            options: options.map((o) => ({
              id: uid('option'),
              label: o.label,
            })),
          });

          i = next - 1;
        } else if (
          (yes && field.type === 'boolean') ||
          (scale?.line && inferred !== 'boolean') ||
          answer
        ) {
          i = following;
        }

        const { look } = tool;

        result.push({
          line: { kind: 'field', field, ...(look && { look }) },
        });

        continue;
      }
    }

    result.push({
      line: prose(text, title ? 'heading' : 'paragraph', rich),
      ...(item && { item }),
    });
  }

  return joinItems(result);
}

/** Neighbouring items of one list become one block again. */
function joinItems(
  lines: ReadonlyArray<{ line: DraftLine; item?: Item }>,
): Array<DraftLine> {
  const result: Array<DraftLine> = [];

  for (let i = 0; i < lines.length; i++) {
    const { line, item } = lines[i]!;

    if (!item) {
      result.push(line);
      continue;
    }

    const items = [item];

    for (let next; (next = lines[i + 1]?.item); i++) {
      if (next.list !== item.list) {
        break;
      }

      if (next.depth <= item.depth && next.type !== item.type) {
        break;
      }

      items.push(next);
    }

    const rich = fromBlocks([listOf(items)]);
    const { text } = inspectDocument(rich);
    result.push({ kind: 'paragraph', text, rich });
  }

  return result;
}

/** Lists as the editor keeps them: a deeper one has an item of its own. */
function listOf(items: ReadonlyArray<Item>): NodeData {
  const [first] = items as readonly [Item];

  const make = ({ type, start }: Item) =>
    element('list', [], {
      listType: type,
      tag: type === 'number' ? 'ol' : 'ul',
      start,
    });

  const counted = (list: NodeData) =>
    Number(list.start) +
    list.children!.filter((c) => c.children?.[0]?.type !== 'list').length;

  const root = make(first);
  const open = [root];

  for (const item of items) {
    const depth = Math.max(
      0,
      Math.min(item.depth - first.depth, open.length, LEVELS),
    );

    open.length = Math.min(open.length, depth + 1);

    if (depth && open[depth]?.listType !== item.type) {
      const parent = open[depth - 1]!;
      const list = make(item);
      open[depth] = list;

      parent.children!.push(
        element('listitem', [list], {
          value: counted(parent),
          indent: depth - 1,
        }),
      );
    }

    const list = open[depth]!;

    list.children!.push(
      element('listitem', item.children, {
        value: counted(list),
        indent: depth,
        ...(item.checked !== undefined && { checked: item.checked }),
      }),
    );
  }

  return root;
}

function prose(
  text: string,
  kind: 'heading' | 'paragraph',
  rich?: EditorDocument,
): DraftLine {
  const plain = text.replace(TITLE, '');

  if (rich) {
    return { kind, text: plain, rich };
  }

  if (/\*\*|__|~~|\]\(|^> /.test(plain)) {
    try {
      const rich = importMarkdown(plain);
      const { text } = inspectDocument(rich);

      if (text) {
        return { kind, text, rich };
      }
    } catch {
      /* Keep the line as it was when the editor rejects its Markdown. */
    }
  }

  return { kind, text: plain };
}

/** A bullet or a box typed as text, with the formatting inside it. */
function itemOf(text: string, depth: number): Item | undefined {
  if (!BULLET.test(text)) {
    return;
  }

  try {
    const { root } = importMarkdown(text.replace(BULLET, '- ')).state;
    const [list] = (root as unknown as NodeData).children ?? [];
    const [item] = list?.children ?? [];

    if (list?.type !== 'list' || !item) {
      return;
    }

    return {
      list: 'text',
      depth,
      type: String(list.listType),
      start: 1,
      children: item.children ?? [],
      ...(typeof item.checked === 'boolean' && { checked: item.checked }),
    };
  } catch {
    return;
  }
}

export function parseLines(text: string, tools: Array<Tool>): Array<DraftLine> {
  let levels: Array<number> = [];

  return read(
    text
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line): Line => {
        const text = line.trim();

        if (!text) {
          return { text };
        }

        const indent = line
          .slice(0, line.length - line.trimStart().length)
          .replaceAll('\t', '    ').length;

        levels = levels.filter((n) => n < indent);
        const item = itemOf(text, levels.length);
        levels = item ? [...levels, indent] : [];
        return { text, ...(item && { item }) };
      }),
    tools,
  );
}

const MARKER = /^(?:[^\p{L}\s]{1,4}|\(?(?:[a-z]|[ivx]{1,4}|\d{1,3})[.)])\s+/iu;

/** What two copies of the same text have in common, whatever marks the lists
 * and separates the cells. */
const letters = (lines: ReadonlyArray<Line>) =>
  lines
    .map((l) => l.text.replace(TITLE, '').replace(MARKER, ''))
    .join('')
    .replace(/[^\p{L}]+/gu, '');

/** Headings, lists and formatting from a web page or a word processor. */
function htmlLines(html: string): Array<Line> {
  // The description of a picture would read as if somebody had written it.
  const source = html.replace(/<img\b[^>]*>/gi, '');

  const { root } = importHtml(source).state;

  const itemsOf = (list: NodeData, depth: number, top: NodeData): Array<Line> =>
    (list.children ?? []).flatMap((item, n): Array<Line> => {
      const nested = (item.children ?? []).filter((c) => c.type === 'list');
      const own = (item.children ?? []).filter((c) => c.type !== 'list');
      const start = Number(list.start ?? 1);

      const text = inspectDocument(
        fromBlocks([element('paragraph', own)]),
      ).text.trim();

      const mark = list.listType === 'number' ? start + n + '. ' : '- ';

      return [
        ...(text
          ? [
              {
                text: mark + text,
                item: {
                  list: top,
                  depth,
                  type: String(list.listType),
                  start,
                  children: trimmed(element('paragraph', own)).children!,
                },
              },
            ]
          : []),
        ...nested.flatMap((child) => itemsOf(child, depth + 1, top)),
      ];
    });

  const visit = (node: NodeData): Array<Line> => {
    if (node.type === 'list') {
      return itemsOf(node, 0, node);
    }

    const children = node.children ?? [];
    const at = children.findIndex((c) => c.type === 'linebreak');

    // Each line of a paragraph can be a question of its own.
    if (at >= 0 && node.type === 'paragraph') {
      return [children.slice(0, at), children.slice(at + 1)].flatMap((part) =>
        visit({ ...node, children: part }),
      );
    }

    const own = trimmed(node);
    const text = inspectDocument(fromBlocks([own])).text.trim();

    if (!text) {
      return [];
    }

    const heading = node.type === 'heading';

    const formatted =
      ['quote', 'code'].includes(node.type) ||
      /"format":[1-9]|"type":"link"/.test(JSON.stringify(own));

    return [
      {
        text: (heading ? '# ' : '') + text,
        ...(formatted && { rich: fromBlocks([own]) }),
      },
    ];
  };

  return ((root as unknown as NodeData).children ?? []).flatMap((n) =>
    visit(n),
  );
}

/** Without the spaces that only separate a block from the code around it. */
function trimmed(node: NodeData): NodeData {
  const children = [...(node.children ?? [])];

  for (const [at, trim] of [
    [0, 'trimStart'],
    [-1, 'trimEnd'],
  ] as const) {
    for (
      let edge = children.at(at);
      typeof edge?.text === 'string';
      edge = children.at(at)
    ) {
      const text = edge.text[trim]();
      children.splice(at, 1, ...(text ? [{ ...edge, text }] : []));

      if (text) {
        break;
      }
    }
  }

  return { ...node, children };
}

const words = (text: string) =>
  text
    .replace(/https?:\S+/g, ' ')
    .toLowerCase()
    .match(/\p{L}{2,}/gu) ?? [];

/** Structure is worth more than the plain text, as long as no word is lost. */
function richer(lines: ReadonlyArray<Line>, plain: string) {
  if (
    !lines.some(
      (l) => l.rich || l.item || TITLE.test(l.text) || l.text.includes(CELLS),
    )
  ) {
    return false;
  }

  // One line of a table can arrive as a single long word.
  const known = letters(lines).toLowerCase();
  return words(plain).every((word) => known.includes(word));
}

/** Read a paste from another program. HTML adds headings, lists, tables and
 * formatting. Some programs only write part of the text into it, and code
 * editors write colors, so then the plain text counts. */
export function readLines(
  data: Pick<DataTransfer, 'getData'>,
  tools: Array<Tool>,
): Array<DraftLine> {
  const text = data.getData('text/plain').replace(/\r\n?/g, '\n');
  const html = data.getData('text/html');

  if (!html) {
    return parseLines(text, tools);
  }

  try {
    const lines = htmlLines(html);
    const plain = text.split('\n').map((line) => ({ text: line.trim() }));

    if (
      lines.length &&
      (!text.trim() || letters(lines) === letters(plain) || richer(lines, text))
    ) {
      return read(lines, tools);
    }
  } catch {
    /* Plain text is always there to fall back on. */
  }

  return parseLines(text, tools);
}
