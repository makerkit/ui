// A form as an author sees it, so a test reads like a page: `[a | b]` is a row
// of columns, `{a, b}` a section and `_` an empty line.
import {
  flattenBlocks,
  isColumns,
  surveyExtensions,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import type { TextPoint, EditPlan } from '../src/contracts';
import {
  createAuthoringDraft,
  instantiate,
  type FlowDefinition,
  type Presentation,
} from '../src/model';
import { readText } from '../src/rich-text';
import { createStudioStore } from '../src/store';
import { createStructure } from '../src/structure';
import { documentPage, type StudioDocument } from '../src/studio-document';

export const ORIGIN = 'this-form';

export function outline(doc: StudioDocument, page: string): string {
  const step = doc.definition.steps.find((s) => s.id === page)!;
  const { roots, layout, index, fields } = documentPage(step, doc.presentation);
  const styles = doc.presentation.theme.styles;

  function name(b: Block): string {
    if (b.kind === 'group') {
      if (isColumns(b, styles))
        return (
          '[' +
          b.children!.map((c) => c.children!.map(name).join(', ')).join(' | ') +
          ']'
        );

      return '{' + (b.children ?? []).map(name).join(', ') + '}';
    }

    if (b.field) return '?' + fields.get(b.field)!.label;
    if (b.rich) return readText(b.rich).text || '_';
    const node = layout[index.get(b.id) ?? -1];
    return node && node.type !== 'field' ? node.text : b.kind;
  }

  return roots.map(name).join(', ');
}

export function studio(
  definition: FlowDefinition,
  presentation: Presentation = { theme: {}, appearance: {} },
) {
  const draft = createAuthoringDraft({
    ...instantiate(definition),
    historyLimit: 0,
  });

  const store = createStudioStore({
    draft,
    presentation: structuredClone(presentation),
    extensions: surveyExtensions,
  });

  const doc = (): StudioDocument => {
    const { definition, presentation } = store.get();
    return { definition, presentation };
  };

  const page = (id = store.get().definition.steps[0]!.id) =>
    documentPage(
      store.get().definition.steps.find((s) => s.id === id)!,
      store.get().presentation,
    );

  return {
    store,
    draft,
    doc,
    page,
    /** Save endings the way the builder does, beside the draft's history. */
    endings(change: (definition: FlowDefinition) => FlowDefinition) {
      store.flush();
      const { editable, published } = draft.getSnapshot();
      const { workingVersion, definition } = draft.capture();

      const { kind } = draft.reconcile(
        {
          definition: change(definition),
          editable: { ...editable, version: editable.version + 1 },
          published,
        },
        'use-remote',
        workingVersion,
      );

      if (kind !== 'reconciled') throw Error(kind);
    },
    get edit() {
      return createStructure(doc(), surveyExtensions, ORIGIN);
    },
    /** Commit a plan the way every surface does. */
    run(plan: EditPlan) {
      if (!plan.ok) throw Error('Refused: ' + (plan.reason || 'no change'));
      const result = store.commit(plan.edit);
      if (!result.ok) throw Error('Rejected: ' + JSON.stringify(result));
      return plan;
    },
    show: (id?: string) =>
      outline(doc(), id ?? store.get().definition.steps[0]!.id),
    /** The ID of the block with this text, label or ID. */
    id(text: string, on?: string) {
      const p = page(on);

      const block = p.all.find((b) => {
        const node = p.layout[p.index.get(b.id) ?? -1];

        return (
          b.id === text ||
          (b.field && p.fields.get(b.field)?.label === text) ||
          (node && node.type !== 'field' && node.text === text)
        );
      });

      if (!block) throw Error('No block ' + text);
      return block.id;
    },
    at(text: string, offset = 0, on?: string): TextPoint {
      return {
        page: page(on).step.id,
        id: this.id(text, on),
        part: 'text',
        offset,
      };
    },
    caret(): TextPoint & { of: string } {
      const s = store.get().selection;
      if (s.type !== 'text') throw Error('No caret: ' + JSON.stringify(s));
      const p = page(s.focus.page);
      const block = p.byId.get(s.focus.id)!;
      const node = p.layout[p.index.get(block.id) ?? -1];
      let of: string = block.kind;

      if (block.field) of = p.fields.get(block.field)!.label;
      else if (block.rich) of = readText(block.rich).text;
      else if (node && node.type !== 'field') of = node.text;

      return { ...s.focus, of };
    },
    selected(): string[] {
      const s = store.get().selection;
      return s.type === 'blocks' ? s.blocks.map((b) => b.id) : [];
    },
  };
}

export type TestStudio = ReturnType<typeof studio>;

/** What must hold after any edit, whatever it was. */
export function problems(doc: StudioDocument): string[] {
  const found: string[] = [];
  const everywhere = new Set<string>();
  const styles = doc.presentation.theme.styles;

  for (const step of doc.definition.steps) {
    const saved = doc.presentation.layouts?.[step.id];
    const page = documentPage(step, doc.presentation);
    const ids = page.all.map((b) => b.id);

    if (new Set(ids).size !== ids.length)
      found.push(step.id + ': repeated block');

    const shown = page.all.flatMap((b) => (b.field ? [b.field] : []));
    const asked = step.fields.map((f) => f.id);

    if (shown.toSorted().join() !== asked.toSorted().join())
      found.push(step.id + ': questions and blocks differ');
    // Rules only see earlier questions, so what is shown first is asked first.
    else if (shown.join() !== asked.join())
      found.push(step.id + ': shown as ' + shown + ' but asked as ' + asked);

    for (const id of shown) {
      if (everywhere.has(id)) found.push(id + ': shown twice');
      everywhere.add(id);
    }

    const savedIds = new Set(flattenBlocks(saved ?? []).map((b) => b.id));

    if (
      saved &&
      flattenBlocks(saved)
        .map((b) => b.id)
        .join() !==
        // Bare blocks saved before columns were containers are wrapped on read.
        ids.filter((id) => !id.startsWith('column:') || savedIds.has(id)).join()
    )
      found.push(
        step.id +
          ': saved layout was repaired on read, ' +
          flattenBlocks(saved).map((b) => b.id) +
          ' became ' +
          ids,
      );

    for (const block of page.all) {
      if (!isColumns(block, styles)) continue;

      if (block.children!.length < 2)
        found.push(block.id + ': one column is not a row');

      for (const c of block.children!)
        if (c.kind !== 'group' || isColumns(c, styles))
          found.push(c.id + ': not a column');
    }
  }

  return found;
}
