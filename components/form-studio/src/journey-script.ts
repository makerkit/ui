import type {
  BlockRef,
  Destination,
  DocumentEdit,
  DocumentSelection,
  EditPlan,
} from './contracts';
import { fragmentOf } from './fragments';
import {
  designOf,
  journeyScreens,
  type JourneyScreen,
  type QuestionScreen,
} from './journey-model';
import { blockSpot } from './journey-text';
import {
  newPage,
  uid,
  type Branch,
  type Studio,
  type StudioCommand,
} from './model';
import { isSampleTitle } from './naming';
import { explain } from './refusal';
import { createStructure, type Structure } from './structure';
import {
  documentPage,
  planDocumentEdit,
  type StudioDocument,
} from './studio-document';
import { locate } from './tree';

export class Refused extends Error {}

/** Several structural edits planned on each other's results. */
function script(s: Studio) {
  const { definition, presentation } = s.store.get();
  let doc: StudioDocument = { definition, presentation };
  const commands: Array<StudioCommand> = [];
  let redesigned = false;

  function apply(edit: DocumentEdit) {
    const plan = planDocumentEdit(
      doc,
      edit.commands,
      s.extensions,
      edit.presentation,
    );

    if (!plan.ok) {
      throw new Refused(
        explain(doc, edit.commands, {
          issues: plan.issues,
          extensions: s.extensions,
        }),
      );
    }

    commands.push(...plan.commands);
    redesigned ||= plan.value.presentation !== doc.presentation;
    doc = plan.value;
  }

  return {
    doc: () => doc,
    apply,
    run(plan: (structure: Structure) => EditPlan) {
      const result = plan(
        createStructure(doc, s.extensions, s.draft.getSnapshot().editable.id),
      );

      if (result.ok) {
        apply(result.edit);
        return result.placed ?? [];
      }

      if (!result.unchanged) {
        throw new Refused(result.reason);
      }

      return [];
    },
    screens: () => journeyScreens(doc),
    find(key: string) {
      const found = journeyScreens(doc).find((x) => x.key === key);

      if (found?.kind !== 'question') {
        throw new Refused('This is no longer there.');
      }

      return found;
    },
    edit: (selection?: DocumentEdit['selection']): DocumentEdit => ({
      commands,
      ...(redesigned && { presentation: doc.presentation }),
      ...(selection && { selection }),
    }),
  };
}

export type Script = ReturnType<typeof script>;

export function perform(
  s: Studio,
  work: (x: Script) => DocumentSelection | undefined,
): boolean {
  s.store.flush();
  const x = script(s);

  try {
    const selection = work(x);
    const edit = x.edit(selection);

    if (!edit.commands.length && !edit.presentation) {
      if (selection) {
        s.store.select(selection, true);
      }

      return true;
    }

    return s.commit(edit);
  } catch (error) {
    if (!(error instanceof Refused)) {
      throw error;
    }

    s.report(error.message);
    return false;
  }
}

export const same = (a: QuestionScreen, b: QuestionScreen) =>
  a.step.id === b.step.id;

export const siblings = (x: Script, screen: QuestionScreen) =>
  x
    .screens()
    .filter(
      (o): o is QuestionScreen => o.kind === 'question' && same(o, screen),
    );

/** A page's opening text introduces the page, so it stays when its first
 * question leaves. A screen with a page to itself keeps everything. */
export function parts(x: Script, screen: QuestionScreen): Array<BlockRef> {
  const page = screen.step.id;
  const { group, blocks } = screen.plan;

  if (group) {
    return [{ page, id: group.id }];
  }

  const local = siblings(x, screen);

  const own =
    local.length > 1 && local[0]!.key === screen.key
      ? blocks.filter((b) => b.field)
      : blocks;

  return own.map((b) => ({ page, id: b.id }));
}

export function beside(
  x: Script,
  target: QuestionScreen,
  side: 'before' | 'after',
): Destination {
  const page = target.step.id;
  const { roots } = documentPage(target.step, x.doc().presentation);
  const own = parts(x, target);
  const at = locate(roots, (side === 'before' ? own[0]! : own.at(-1)!).id)!;
  const before = at.siblings[at.index + (side === 'before' ? 0 : 1)]?.id;

  return { page, parent: at.parent, ...(before && { before }) };
}

export function destinationOf(x: Script, to: JourneyScreen): Branch['to'] {
  if (to.kind === 'question') {
    return x.find(to.key).step.id;
  }

  return to.kind === 'ending' && to.outcome ? { outcome: to.outcome } : null;
}

/** Put a page boundary in front of a screen. */
export function openPage(x: Script, screen: QuestionScreen) {
  const first = screen.plan.group ?? screen.plan.blocks[0];

  if (siblings(x, screen)[0]!.key === screen.key || !first) {
    return;
  }

  x.run((structure) =>
    structure.splitPage({ page: screen.step.id, id: first.id }),
  );
}

export function pageAfter(x: Script, screen: QuestionScreen | undefined) {
  const { steps } = x.doc().definition;

  if (!screen) {
    return steps[0]?.id;
  }

  return steps[steps.findIndex((s) => s.id === screen.step.id) + 1]?.id;
}

/** A new page that holds these blocks and nothing else. */
export function ownPage(
  x: Script,
  blocks: Array<BlockRef>,
  before: string | undefined,
) {
  const page = newPage(uid('page'), 'Untitled page');

  x.apply({
    commands: [{ type: 'step.insert', step: page, ...(before && { before }) }],
  });

  const step = x.doc().definition.steps.find((s) => s.id === page.id)!;
  const stand = documentPage(step, x.doc().presentation).roots[0]!;

  const placed = x.run((structure) =>
    structure.move(blocks, { page: page.id, parent: null }),
  );

  x.run((structure) => structure.remove([{ page: page.id, id: stand.id }]));
  return placed;
}

/** The same for blocks that do not exist yet. */
export function fill(
  x: Script,
  content: ReturnType<typeof fragmentOf>,
  before: string | undefined,
) {
  const step = newPage(uid('page'), 'Untitled page');

  x.apply({
    commands: [{ type: 'step.insert', step, ...(before && { before }) }],
  });

  const page = x.doc().definition.steps.find((o) => o.id === step.id)!;
  const stand = documentPage(page, x.doc().presentation).roots[0]!;

  const placed = x.run((structure) =>
    structure.insert(content, { page: step.id, parent: null }),
  );

  x.run((structure) => structure.remove([{ page: step.id, id: stand.id }]));
  return placed[0];
}

/** The new screen's text, selected so that typing replaces it. */
export function startOf(x: Script, screen: QuestionScreen): DocumentSelection {
  const page = screen.step.id;

  const block =
    screen.plan.blocks.find((b) => b.field) ?? screen.plan.blocks[0];

  if (!block) {
    return { type: 'page', page };
  }

  const field = screen.fields.find((f) => f.id === block.field);
  const node = documentPage(screen.step, x.doc().presentation);
  const copy = node.layout[node.index.get(block.id) ?? -1];
  const text = field?.label ?? (copy && 'text' in copy ? copy.text : '');

  return blockSpot(page, block.id, field ? 'label' : 'text').select(
    0,
    text.length,
  );
}

export const holding = (x: Script, ref: BlockRef | undefined) =>
  x
    .screens()
    .find(
      (o): o is QuestionScreen =>
        o.kind === 'question' &&
        o.step.id === ref?.page &&
        (o.plan.group?.id === ref.id ||
          o.plan.blocks.some((b) => b.id === ref.id)),
    );

/** The question a new screen follows, wherever the author is now. */
export function anchor(x: Script, current: JourneyScreen) {
  const all = x.screens();

  if (current.kind === 'question') {
    return x.find(current.key);
  }

  if (current.kind === 'welcome') {
    return;
  }

  return all.filter((o): o is QuestionScreen => o.kind === 'question').at(-1);
}

/** A new form starts with a title nobody has written. The first real screen
 * takes its place, so it never reaches respondents. */
export function untouched(x: Script, screen: QuestionScreen) {
  const [only, more] = screen.step.layout ?? [];

  return (
    !screen.fields.length &&
    !more &&
    only?.type === 'heading' &&
    isSampleTitle(only.text) &&
    !Object.keys(designOf(x.doc(), screen) ?? {}).length
  );
}
