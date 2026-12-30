// From the current document to a plan, and from a plan to the edit Design makes.
import type { FormLayoutBlock as Block } from '@kit/forms/model';

import type {
  BlockRef,
  DocumentEdit,
  DocumentSelection,
  EditPlan,
} from './contracts';
import type { FragmentData } from './fragments';
import type { Studio } from './model';
import { createStructure } from './structure';
import { documentPage, type StudioDocument } from './studio-document';

export function structureOf(s: Studio) {
  const { definition, presentation } = s.store.get();

  return createStructure(
    { definition, presentation },
    s.extensions,
    s.draft.getSnapshot().editable.id,
  );
}

/** Drop blocks that already travel inside another one, in document order. */
export function outermost(doc: StudioDocument, refs: ReadonlyArray<BlockRef>) {
  const wanted = new Set(refs.map((r) => r.page + '\n' + r.id));

  return doc.definition.steps.flatMap((step) => {
    if (!refs.some((r) => r.page === step.id)) {
      return [];
    }

    const list: Array<BlockRef> = [];

    const visit = (blocks: ReadonlyArray<Block>) => {
      for (const block of blocks) {
        if (wanted.has(step.id + '\n' + block.id)) {
          list.push({ page: step.id, id: block.id });
        } else {
          visit(block.children ?? []);
        }
      }
    };

    visit(documentPage(step, doc.presentation).roots);
    return list;
  });
}

/** Design continues with the whole block. Writing would continue in its text. */
export function selecting(plan: EditPlan & { ok: true }): DocumentEdit {
  const [first, ...rest] = plan.placed ?? [];

  return first
    ? { ...plan.edit, selection: { type: 'blocks', blocks: [first, ...rest] } }
    : plan.edit;
}

const opened = new WeakSet<DocumentSelection>();

/** Whether the caret goes into the text. Other edits, such as a deletion, also
 * end next to some text, but the keyboard then still belongs to the canvas. */
export const wantsCaret = (selection: DocumentSelection) =>
  opened.has(selection);

/** A new question or text opens for typing, with any sample words selected. A
 * picture, a line or a layout has no words, so it is selected as a block. */
export function opening(
  plan: EditPlan & { ok: true },
  content: FragmentData,
): DocumentEdit {
  const [block, more] = content.blocks;
  const { selection } = plan.edit;

  const words =
    block && !more && (block.kind === 'slot' || (block.rich && !block.src));

  if (!words || !selection) {
    return selecting(plan);
  }

  const whole = (now: DocumentSelection): DocumentSelection => {
    if (now.type !== 'text') {
      return now;
    }

    const next = { ...now, anchor: { ...now.focus, offset: 0 } };
    opened.add(next);
    return next;
  };

  return {
    ...plan.edit,
    selection:
      typeof selection === 'function'
        ? (after) => whole(selection(after))
        : whole(selection),
  };
}
