// One structural edit in progress. Pages are read from the document, rewritten
// as immutable trees, then turned into the commands and design that produce
// them. Nothing here touches the draft.
import type { EditorDocument } from '@kit/editor/model';
import { fromText } from '@kit/editor/model';
import {
  flattenBlocks,
  type CustomFields,
  type ConversationScreen,
  type FlowField,
  type FormLayoutBlock as Block,
  type FormStyles,
  type LayoutNode,
  type Step,
} from '@kit/forms/model';

import type { DocumentSelection, EditPlan } from './contracts';
import { brokenRule, quote } from './dependencies';
import type { Instance, TextNode } from './fragments';
import { uid, type StudioCommand } from './model';
import {
  emptyHeading,
  emptyText,
  isHeading,
  readText,
  retype,
} from './rich-text';
import { documentPage, type StudioDocument } from './studio-document';
import { same, trail } from './tree';

export type Refusal = { ok: false; reason: string; unchanged?: boolean };

export const UNCHANGED: Refusal = { ok: false, reason: '', unchanged: true };
export const refuse = (reason: string): Refusal => ({ ok: false, reason });

export const STALE = refuse('This is no longer there.');

export const unlock = (block: Block) =>
  refuse(
    block.name ? 'Unlock ' + quote(block.name) + ' first.' : 'This is locked.',
  );

/** Finish an edit and say where its content ended up. */
export function planned(
  work: Workspace,
  page: string,
  {
    ids,
    selection,
    loses,
  }: {
    ids: ReadonlyArray<string>;
    selection: DocumentSelection | (() => DocumentSelection);
    loses?: ReadonlyArray<string> | undefined;
  },
): EditPlan {
  const plan = work.finish(selection);

  if (!plan.ok) {
    return plan;
  }

  return {
    ...plan,
    placed: ids.map((id) => ({ page, id })),
    ...(loses?.length && { loses }),
  };
}

/** Stack requires text on a page without questions. */
const UNTITLED = 'Untitled page';
const MAX_TEXT = { heading: 120, paragraph: 2000 };

/** A line of text, including an empty one. */
export function isText(block: Block) {
  return (
    (block.kind === 'slot' && !block.field) ||
    (block.kind === 'spacer' && !!block.rich)
  );
}

export function emptyLine(style?: Block): Block {
  return {
    ...(style?.style && { style: style.style }),
    ...(style?.tablet && { tablet: style.tablet }),
    ...(style?.mobile && { mobile: style.mobile }),
    ...(style?.token && { token: style.token }),
    kind: 'spacer',
    id: uid('text'),
    rich: emptyText(),
  };
}

const key = (page: string, id: string) => page + '\n' + id;

export type Workspace = ReturnType<typeof openWorkspace>;

export function openWorkspace(doc: StudioDocument, extensions: CustomFields) {
  const { definition, presentation } = doc;
  const steps = new Map(definition.steps.map((s) => [s.id, s]));
  let order = definition.steps.map((s) => s.id);
  const trees = new Map<string, Array<Block>>();
  const texts = new Map<string, TextNode | undefined>();
  const fields = new Map<string, FlowField>();
  const created = new Map<string, Step>();
  const replaced = new Map<string, Step>();
  const rehomed = new Map<string, string>();
  const uses: Array<{ owner: string; target: string }> = [];
  let appearance = presentation.appearance;
  let theme = presentation.theme;

  const styles = (): FormStyles | undefined => theme.styles;

  const original = (page: string) => {
    const step = steps.get(page);
    return step && documentPage(step, presentation);
  };

  function roots(page: string): Array<Block> {
    return trees.get(page) ?? original(page)?.roots ?? [];
  }

  function write(page: string, next: Array<Block>) {
    trees.set(page, next);
  }

  function text(page: string, id: string): TextNode | undefined {
    const at = key(page, id);

    if (texts.has(at)) {
      return texts.get(at);
    }

    const source = original(page);
    const node = source?.layout[source.index.get(id) ?? -1];
    return node && node.type !== 'field' ? node : undefined;
  }

  function rich(page: string, block: Block): EditorDocument {
    if (block.rich) {
      return block.rich;
    }

    const node = text(page, block.id);
    const plain = fromText(node?.text ?? '');
    return node?.type === 'heading' ? retype(plain, 'heading') : plain;
  }

  function typeOf(page: string, block: Block): TextNode['type'] {
    return (
      text(page, block.id)?.type ??
      (block.rich && isHeading(block.rich) ? 'heading' : 'paragraph')
    );
  }

  /** The block with new text. An empty one keeps its ID as an empty line. */
  function withText(
    page: string,
    block: Block,
    ...[value, type = typeOf(page, block)]: [
      value: EditorDocument,
      type?: TextNode['type'],
    ]
  ): Block {
    const { text: content, empty } = readText(value);
    texts.set(key(page, block.id), empty ? undefined : { type, text: content });
    const kind = empty ? 'spacer' : 'slot';

    if (block.kind === kind && block.rich === value) {
      return block;
    }

    return { ...block, kind, rich: value };
  }

  function length(page: string, block: Block) {
    return readText(rich(page, block)).text.length;
  }

  function isEmpty(page: string, block: Block) {
    return isText(block) && readText(rich(page, block)).empty;
  }

  function field(id: string): FlowField | undefined {
    if (fields.has(id)) {
      return fields.get(id);
    }

    for (const step of definition.steps) {
      const found = documentPage(step, presentation).fields.get(id);

      if (found) {
        return found;
      }
    }

    return;
  }

  /** Carry text along with blocks that change page, avoiding ID collisions. */
  function transfer(
    from: string,
    to: string,
    blocks: Array<Block>,
  ): Array<Block> {
    if (from === to) {
      return blocks;
    }

    const taken = new Set(flattenBlocks(roots(to)).map((b) => b.id));

    const visit = (block: Block): Block => {
      const id = taken.has(block.id) ? uid('block') : block.id;
      taken.add(id);
      const node = text(from, block.id);

      if (node) {
        texts.set(key(to, id), node);
      }

      if (id === block.id && !block.children) {
        return block;
      }

      return {
        ...block,
        id,
        ...(block.children && { children: block.children.map(visit) }),
      };
    };

    return blocks.map(visit);
  }

  /** Register everything a fragment brings, before placing its blocks. */
  function adopt(page: string, content: Instance) {
    for (const [id, node] of content.texts) {
      texts.set(key(page, id), node);
    }

    for (const [id, value] of content.fields) {
      fields.set(id, value);
    }

    uses.push(...content.uses);

    if (Object.keys(content.appearance).length) {
      appearance = { ...appearance, ...content.appearance };
    }

    if (Object.keys(content.styles).length) {
      theme = { ...theme, styles: { ...theme.styles, ...content.styles } };
    }

    if (Object.keys(content.screens).length) {
      theme = {
        ...theme,
        conversation: {
          ...theme.conversation,
          questions: { ...theme.conversation?.questions, ...content.screens },
        },
      };
    }
  }

  function addPage(step: Step, before?: string) {
    created.set(step.id, step);
    const at = before ? order.indexOf(before) : order.length;
    order = order.toSpliced(at, 0, step.id);
  }

  function removePage(id: string) {
    order = order.filter((page) => page !== id);
  }

  /** Keep a page valid: text or a question, and no stand-in it can spare. */
  function seal(page: string) {
    let tree = roots(page);
    const leaves = flattenBlocks(tree).filter((b) => b.kind !== 'group');

    const stands = (b: Block) =>
      b.kind === 'slot' && !b.field && !!b.rich && readText(b.rich).empty;

    const real = leaves.some((b) => b.kind === 'slot' && !stands(b));
    const standing = leaves.filter(stands);

    if (real ? !standing.length : standing.length === 1) {
      return;
    }

    const keep = real ? undefined : (standing[0] ?? leaves.find(isText))?.id;

    const visit = (block: Block): Block => {
      if (block.children) {
        const children = block.children.map(visit);

        return children.some((c, i) => c !== block.children![i])
          ? { ...block, children }
          : block;
      }

      if (block.id === keep) {
        texts.set(key(page, block.id), {
          type: text(page, block.id)?.type ?? 'heading',
          text: UNTITLED,
        });

        return block.kind === 'slot' ? block : { ...block, kind: 'slot' };
      }

      if (!stands(block)) {
        return block;
      }

      texts.set(key(page, block.id), undefined);
      return { ...block, kind: 'spacer' };
    };

    tree = tree.map(visit);

    if (!real && !keep) {
      const id = uid('title');
      texts.set(key(page, id), { type: 'heading', text: UNTITLED });
      tree = [{ kind: 'slot', id, rich: emptyHeading() }, ...tree];
    }

    trees.set(page, tree);
  }

  function layoutOf(page: string): Array<LayoutNode> {
    return flattenBlocks(roots(page)).flatMap((b): Array<LayoutNode> => {
      if (b.kind !== 'slot') {
        return [];
      }

      if (b.field) {
        return [{ type: 'field', field: b.field }];
      }

      const node = text(page, b.id);
      return node ? [node] : [];
    });
  }

  /** Existing questions in the order they are evaluated, then new ones. */
  function seniority() {
    const ids = [
      ...definition.steps.flatMap((s) => s.fields.map((f) => f.id)),
      ...fields.keys(),
    ];

    return new Map([...new Set(ids)].map((id, i) => [id, i]));
  }

  /** Where a question shows decides where it is evaluated. Questions arriving
   * together keep their own order, so the rules between them still work. A
   * question moved within its page takes its evaluation along, or rules would
   * wait for an answer that is asked later. */
  function evaluated(page: string, layout: Array<LayoutNode>) {
    const shown = layout.flatMap((n) => (n.type === 'field' ? [n.field] : []));
    const wanted = new Set(shown);

    const kept = (steps.get(page)?.fields ?? []).flatMap((f) =>
      wanted.has(f.id) ? [f.id] : [],
    );

    const known = new Set(kept);
    const stay = shown.filter((id) => known.has(id));

    const was = (original(page)?.layout ?? []).flatMap((n) =>
      n.type === 'field' && known.has(n.field) ? [n.field] : [],
    );

    if (!same(stay, was)) {
      return reordered(kept, shown);
    }

    const groups: Array<{ before: string | undefined; ids: Array<string> }> =
      [];

    for (const [i, id] of shown.entries()) {
      if (known.has(id)) {
        continue;
      }

      const before = shown.slice(i + 1).find((next) => known.has(next));
      const last = groups.at(-1);

      if (last && last.before === before) {
        last.ids.push(id);
      } else {
        groups.push({ before, ids: [id] });
      }
    }

    if (!groups.length) {
      return { list: kept, added: [] };
    }

    const rank = seniority();
    const list = [...kept];

    const added = groups.flatMap(({ before, ids }) => {
      ids.sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
      list.splice(before ? list.indexOf(before) : list.length, 0, ...ids);
      return ids.map((id) => ({ id, ...(before && { before }) }));
    });

    return { list, added };
  }

  /** The fewest questions to take out and put back for a new order. */
  function reordered(kept: ReadonlyArray<string>, list: Array<string>) {
    const settled = new Set(longestRun(kept.map((id) => list.indexOf(id))));

    // From the end, so the question each one goes before is already there.
    const added = list
      .map((id, i) => ({ id, i, before: list[i + 1] }))
      .filter(({ i }) => !settled.has(i))
      .toReversed()
      .map(({ id, before }) => ({ id, ...(before && { before }) }));

    return { list, added };
  }

  function answersInOrder(): string | undefined {
    const seen = new Set<string>();

    for (const page of order) {
      for (const block of flattenBlocks(roots(page))) {
        for (const id of block.rich ? readText(block.rich).answers : []) {
          if (!seen.has(id)) {
            return (
              'The text ' +
              quote(readText(block.rich!).text, 'above') +
              ' shows the answer to ' +
              quote(field(id)?.label ?? '', 'a question') +
              ', which has to come first.'
            );
          }
        }

        if (block.field) {
          seen.add(block.field);
        }
      }
    }

    return;
  }

  function finish(
    selection?: DocumentSelection | (() => DocumentSelection),
  ): EditPlan {
    const commands: Array<StudioCommand> = [];
    const inserts: Array<StudioCommand> = [];
    const layouts = { ...presentation.layouts };
    const pages: Array<{ id: string; fields: ReadonlyArray<string> }> = [];
    const known = new Map<string, FlowField>();
    let moved = false;
    let redesigned = false;

    for (const page of order) {
      const step = steps.get(page);
      const source = original(page);

      if (trees.has(page) || created.has(page)) {
        seal(page);
      }

      if (step && !trees.has(page)) {
        pages.push({ id: page, fields: step.fields.map((f) => f.id) });

        for (const f of step.fields) {
          known.set(f.id, f);
        }

        continue;
      }

      const tree = roots(page);
      const layout = layoutOf(page);
      const { list, added } = evaluated(page, layout);
      let total = 0;

      for (const node of layout) {
        if (node.type === 'field') {
          continue;
        }

        total += node.text.length;

        if (node.text.length > MAX_TEXT[node.type]) {
          return refuse(
            node.type === 'heading'
              ? 'Headings can have up to 120 characters.'
              : 'A paragraph can have up to 2,000 characters.',
          );
        }
      }

      if (total > 8192 || layout.length > 120) {
        return refuse('This page is full. Continue on another page.');
      }

      pages.push({ id: page, fields: list });
      const definitions = list.map((id) => field(id)!);

      for (const f of definitions) {
        known.set(f.id, f);
      }

      if (!step) {
        inserts.push({
          type: 'step.insert',
          step: { ...created.get(page)!, fields: definitions, layout },
          ...nextPage(page),
        });

        layouts[page] = tree;
        moved = true;
        continue;
      }

      const next = replaced.get(page);
      const put = new Set(added.map(({ id }) => id));
      const wanted = new Set(list.filter((id) => !put.has(id)));

      if (next) {
        // Checks and checkpoints have no command of their own.
        commands.push({ type: 'step.remove', stepId: page });

        inserts.push({
          type: 'step.insert',
          step: { ...next, fields: definitions, layout },
          ...nextPage(page),
        });

        moved = true;
      } else {
        for (const f of step.fields) {
          const now = wanted.has(f.id) ? fields.get(f.id) : undefined;
          const target = { stepId: page, fieldId: f.id };

          if (!wanted.has(f.id)) {
            commands.push({ type: 'field.remove', target });
            moved = true;
          } else if (now && now.type !== f.type) {
            const at = step.fields.indexOf(f);

            const before = step.fields
              .slice(at + 1)
              .find((n) => wanted.has(n.id));

            commands.push(
              { type: 'field.remove', target },
              {
                type: 'field.insert',
                into: { stepId: page },
                field: now,
                ...(before && { before: before.id }),
              },
            );
          } else if (now && now !== f) {
            commands.push({ type: 'field.replace', target, field: now });
          }
        }

        for (const { id, before } of added) {
          inserts.push({
            type: 'field.insert',
            into: { stepId: page },
            field: field(id)!,
            ...(before && { before }),
          });

          moved = true;
        }

        if (!same(layout, source!.layout) || commands.length || added.length) {
          inserts.push({ type: 'layout.replace', stepId: page, layout });
        }
      }

      if (!same(tree, source!.roots)) {
        layouts[page] = tree;
        redesigned = true;
      }
    }

    const gone = definition.steps.filter((s) => !order.includes(s.id));

    for (const step of gone) {
      commands.unshift({ type: 'step.remove', stepId: step.id });
      delete layouts[step.id];
      moved = true;
    }

    const all = [...commands, ...inserts];

    if (
      !all.length &&
      !redesigned &&
      appearance === presentation.appearance &&
      theme === presentation.theme
    ) {
      if (!selection) {
        return UNCHANGED;
      }

      return { ok: true, edit: { commands: [], selection: read(selection) } };
    }

    if (moved && known.size > 100) {
      return refuse('A form can have up to 100 questions.');
    }

    const broken =
      (moved &&
        brokenRule(doc, pages, {
          fields: known,
          extensions,
          added: uses,
          rehomed,
        })) ||
      answersInOrder();

    if (broken) {
      return refuse(broken);
    }

    return {
      ok: true,
      edit: {
        commands: all,
        presentation: { ...presentation, layouts, appearance, theme },
        ...(selection && { selection: read(selection) }),
      },
    };
  }

  function nextPage(page: string) {
    const before = order
      .slice(order.indexOf(page) + 1)
      .find((id) => steps.has(id) && !replaced.has(id));

    return before ? { before } : {};
  }

  const read = (value: DocumentSelection | (() => DocumentSelection)) =>
    typeof value === 'function' ? value() : value;

  /** The locked block that keeps this one from changing, if any. */
  function locked(page: string, id: string | null, inside = false) {
    if (id === null) {
      return;
    }

    const path = trail(roots(page), id);
    const own = path.at(-1);
    const found = path.find((b) => b.locked);

    if (found) {
      return found;
    }

    if (!inside || !own) {
      return;
    }

    return flattenBlocks([own]).find((b) => b.locked);
  }

  return {
    doc,
    extensions,
    styles,
    pages: () => order,
    step: (id: string) => created.get(id) ?? replaced.get(id) ?? steps.get(id),
    roots,
    write,
    text,
    setText(page: string, id: string, node: TextNode | undefined) {
      texts.set(key(page, id), node);
    },
    rich,
    typeOf,
    withText,
    length,
    isEmpty,
    field,
    setField: (value: FlowField) => void fields.set(value.id, value),
    setAppearance(value: typeof appearance) {
      appearance = value;
    },
    appearance: () => appearance,
    /** The conversation screen of a question. */
    screen: (id: string): ConversationScreen | undefined =>
      theme.conversation?.questions?.[id],
    setScreen(id: string, value: ConversationScreen | undefined) {
      const questions = { ...theme.conversation?.questions };

      if (value) {
        questions[id] = value;
      } else {
        delete questions[id];
      }

      theme = { ...theme, conversation: { ...theme.conversation, questions } };
    },
    uses,
    transfer,
    adopt,
    addPage,
    removePage,
    /** Another page jumps to this one. */
    routed: (page: string) =>
      definition.steps.some((s) => s.branches?.some((b) => b.to === page)),
    replacePage: (step: Step) => void replaced.set(step.id, step),
    /** What runs at the end of one page runs at the end of another now. */
    rehome: (from: string, to: string) => void rehomed.set(from, to),
    locked,
    finish,
  };
}

/** The longest rising run in a list of different numbers, gaps allowed. */
function longestRun(values: ReadonlyArray<number>): Array<number> {
  const best: Array<Array<number>> = [];

  for (const [i, value] of values.entries()) {
    let run: Array<number> = [];

    for (const [j, earlier] of best.entries()) {
      if (values[j]! < value && earlier.length > run.length) {
        run = earlier;
      }
    }

    best[i] = [...run, value];
  }

  return best.reduce((a, b) => (b.length > a.length ? b : a), []);
}
