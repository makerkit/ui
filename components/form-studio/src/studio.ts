// The render-time view of the store that inspectors and canvases receive.
// `selection`, `layer` and `block` are projections: write through `select`,
// `focusBlock` or the store, never by keeping another copy.
import type { FieldOptions } from '@kit/forms/model';

import {
  focusOf,
  pageOf,
  blocks as selectBlocks,
  type DocumentSelection,
  type FieldPath,
  type Part,
} from './contracts';
import type { Presentation, Selection, Studio, Tool } from './model';
import type { StudioState, StudioStore } from './store';
import { documentPage, type StudioDocument } from './studio-document';

export function projectSelection(state: StudioState): {
  selection: Selection;
  layer: Exclude<Studio['layer'], undefined>;
  block: string | undefined;
} {
  const s = state.selection;

  const page =
    pageOf(s) ??
    // Journey screens live outside the pages. Keep the first page current.
    state.definition.steps[0]!.id;

  const step = state.definition.steps.find((x) => x.id === page)!;
  const selection: Selection = { stepId: page };
  const target = focusOf(s);

  if (!target) {
    return {
      selection,
      layer: s.type === 'page' ? (s.part ?? null) : null,
      block: undefined,
    };
  }

  const doc = documentPage(step, state.presentation);
  const block = doc.byId.get(target.id);

  const { part, field } = inspected(s);

  if (!block?.field) {
    const index = doc.index.get(target.id);

    return s.type === 'text' && index !== undefined
      ? { selection, layer: index, block: undefined }
      : { selection, layer: null, block: target.id };
  }

  const path = field ?? [block.field];

  const groups = path.slice(0, -1);

  return {
    selection: {
      ...selection,
      fieldId: path.at(-1)!,
      ...(groups.length && { groups }),
    },
    layer: layerOf(part),
    block: undefined,
  };
}

/** The part and nested question the selection points at, if any. */
function inspected(s: DocumentSelection): { part?: Part; field?: FieldPath } {
  if (s.type === 'text') {
    return s.focus;
  }

  return s.type === 'blocks' ? s : {};
}

function layerOf(part: Part | undefined): NonNullable<Studio['layer']> | null {
  if (part === undefined || part === 'text') {
    return null;
  }

  return part === 'placeholder' ? 'input' : part;
}

/** Resolve a field address, including one inside a repeat, to its block. */
export function selectAddress(
  doc: StudioDocument,
  next: Selection,
  layer?: Studio['layer'],
): DocumentSelection {
  const page = next.stepId;
  const step = doc.definition.steps.find((s) => s.id === page);

  if (!step) {
    return { type: 'page', page };
  }

  if (layer === 'action') {
    return { type: 'page', page, part: 'action' };
  }

  const { all, at } = documentPage(step, doc.presentation);

  if (typeof layer === 'number') {
    const id = at.get(layer)?.id;

    if (!id) {
      return { type: 'page', page };
    }

    return { type: 'blocks', blocks: [{ page, id }], part: 'text' };
  }

  if (!next.fieldId) {
    return { type: 'page', page };
  }

  const path = [...(next.groups ?? []), next.fieldId];
  const block = all.find((b) => b.field === path[0]);

  if (!block) {
    return { type: 'page', page };
  }

  return {
    type: 'blocks',
    blocks: [{ page, id: block.id }],
    ...(layer && { part: layer }),
    ...(path.length > 1 && { field: [path[0]!, ...path.slice(1)] }),
  };
}

export function createStudio(
  store: StudioStore,
  state: StudioState,
  env: Pick<Studio, 'draft' | 'extensions' | 'report' | 'edit' | 'logic'> & {
    tools: Array<Tool>;
    samples: FieldOptions;
    renderNode?: Studio['renderNode'];
    media?: Studio['media'];
    go?: Studio['go'];
  },
): Studio {
  const { selection, layer, block } = projectSelection(state);
  const { renderNode, media, go, ...rest } = env;

  const document = () => {
    const { definition, presentation } = store.get();
    return { definition, presentation };
  };

  function commit(
    edit: Parameters<StudioStore['commit']>[0],
    options?: Parameters<StudioStore['commit']>[1],
  ) {
    const result = store.commit(edit, options);
    env.report(result.ok ? (result.notice ?? '') : result.reason);
    return result.ok;
  }

  return {
    ...rest,
    ...(renderNode && { renderNode }),
    ...(media && { media }),
    ...(go && { go }),
    store,
    commit,
    definition: state.definition,
    presentation: state.presentation,
    step: state.definition.steps.find((s) => s.id === selection.stepId)!,
    selection,
    layer,
    block,
    select(next, part) {
      store.select(selectAddress(document(), next, part));
    },
    focusBlock(id) {
      store.select(selectBlocks(selection.stepId, [id]));
    },
    action() {
      store.select({ type: 'page', page: selection.stepId, part: 'action' });
    },
    style(presentation: Presentation) {
      commit({ commands: [], presentation });
    },
    apply(...[commands, next, version, presentation, typing]) {
      return commit(
        {
          commands,
          // Omitted presentation follows the commands: page copies and renames
          // derive their design, instead of checking a supplied one.
          ...(presentation && { presentation }),
          ...(next && {
            selection: (after: StudioDocument) => selectAddress(after, next),
          }),
          ...(typing && typing !== 'restore' && { typing }),
        },
        {
          ...(version !== undefined && { version }),
          ...(typing === 'restore' && { linked: false }),
        },
      );
    },
  };
}
