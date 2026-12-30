import {
  $getRoot,
  $isDecoratorNode,
  $isElementNode,
  type LexicalNode,
} from '@kit/editor/extensions';

import type { DocumentSelection, EditPlan } from './contracts';
import { structureOf } from './drag-provider';
import { uid } from './model';
import type { Structure } from './structure';
import { writeFields, type FieldChange } from './writing-fields';
import { $idOf, $isContainer, PageNode } from './writing-nodes';
import { createReading } from './writing-read';
import {
  createWritingState,
  stampOf,
  typingKey,
  LONGEST,
} from './writing-state';
import { $readText } from './writing-text';

export function createBatch(
  shared: ReturnType<typeof createWritingState>,
  { reading }: { reading: ReturnType<typeof createReading> },
) {
  const { draftState, studio, schedule } = shared;
  const { store, mirror, texts, fresh, fields } = draftState;
  const { $destination, readCaret } = reading;

  // --- Writing -----------------------------------------------------------

  function flush() {
    clearTimeout(draftState.timer);
    draftState.timer = undefined;
    draftState.limit = LONGEST;
    const typing = draftState.joined;
    draftState.joined = undefined;
    const now = readCaret() ?? draftState.caret;
    draftState.caret = undefined;
    // Recorded first, also when the lines below turn out not to have changed.
    // The caret has already moved, so the surface is not asked to place it.
    if (now) {
      store.select(now);
    }

    if (!texts.size && !fields.size) {
      return;
    }

    const waiting = draftState.held;
    const changes = [...fields.values()].filter((c) => c.ref.id !== waiting);
    const lines = [...texts.values()].filter((t) => t.ref.id !== waiting);
    const refs = lines.map((t) => t.ref);
    const before = draftState.from;

    for (const change of changes) {
      fields.delete(change.key);
    }

    for (const ref of refs) {
      texts.delete(ref.page + '\n' + ref.id);
    }

    if (!texts.size && !fields.size) {
      draftState.from = undefined;
    }

    const options = before ? { from: before } : {};

    if (refs.length && draftState.editor) {
      const rows = draftState.editor.getEditorState().read(() => {
        const known = new Map(
          lines.map((t) => [t.ref.page + '\n' + t.ref.id, t]),
        );

        return $getRoot()
          .getChildren()
          .flatMap((page) => {
            if (!(page instanceof PageNode)) {
              return [];
            }

            if (!refs.some((r) => r.page === page.__page)) {
              return [];
            }

            return $findLines(page, (id) =>
              known.has(page.__page + '\n' + id),
            ).flatMap((line) => {
              const id = $idOf(line);
              const { rich, type, plain } = $readText(line);
              const before = known.get(page.__page + '\n' + id)?.was;
              // Typed and taken back again is not an edit.
              if (!fresh.has(id) && before === stampOf(rich)) {
                return [];
              }

              return {
                page: page.__page,
                id,
                rich,
                type,
                plain,
                ...(fresh.has(id) && { to: $destination(line) }),
              };
            });
          });
      });

      for (const row of rows) {
        // Text that lost its formatting is drawn again as it is stored.
        if (!row.plain) {
          mirror.agree(row.page, row.id, row.rich);
        }

        fresh.delete(row.id);
      }

      const plan = rows.length
        ? structureOf(studio()).write(rows)
        : ({ ok: false, reason: '', unchanged: true } as const);

      if (plan.ok) {
        const [only] = refs;

        studio().commit({
          ...plan.edit,
          ...options,
          ...(refs.length === 1 &&
            only && { typing: typing ?? typingKey(only) }),
        });
      } else if (!plan.unchanged) {
        studio().report(plan.reason);
      }

      if (rows.some((row) => row.plain)) {
        studio().report('Some formatting cannot be stored. The text was kept.');
      }
    }

    if (changes.length) {
      const edit = writeFields(store.get(), changes);

      if (edit) {
        studio().commit({ ...edit, ...options });
      }

      for (const change of changes) {
        change.settled?.();
      }
    }
  }

  function $findLines(parent: LexicalNode, match: (id: string) => boolean) {
    const found: Array<LexicalNode> = [];

    if (!$isElementNode(parent)) {
      return found;
    }

    let last = '';

    for (const child of parent.getChildren()) {
      if ($isContainer(child)) {
        found.push(...$findLines(child, match));
      } else if (!$isDecoratorNode(child)) {
        const id = $idOf(child);

        if (id && id !== last && match(id)) {
          found.push(child);
        }

        last = id;
      }
    }

    return found;
  }

  function begin() {
    draftState.from ??= draftState.caret ?? store.get().selection;
    schedule();
  }

  /** Text typed in a question's own controls. */
  function type(change: FieldChange) {
    // Every control is an undo step of its own.
    if (fields.size && !fields.has(change.key)) {
      store.flush();
    }

    begin();
    fields.set(change.key, change);
  }

  /** Plan against the latest document. Plans given together undo together. */
  function act(
    ...plans: ReadonlyArray<(structure: Structure) => EditPlan>
  ): 'done' | 'same' | 'refused' {
    store.flush();
    const together = plans.length > 1 ? { typing: uid('edit') } : {};
    let result: 'done' | 'same' | 'refused' = 'same';

    for (const plan of plans) {
      const next = plan(structureOf(studio()));

      if (!next.ok) {
        if (next.unchanged || !next.reason) {
          continue;
        }

        studio().report(next.reason);
        return 'refused';
      }

      if (!studio().commit({ ...next.edit, ...together })) {
        return 'refused';
      }

      result = 'done';
    }

    return result;
  }

  /** Make room for what is typed over a range. Both undo in one step. */
  function clear(range: DocumentSelection) {
    const typing = uid('edit');

    const done = act((x) => {
      const plan = x.removeRange(range);
      return plan.ok ? { ...plan, edit: { ...plan.edit, typing } } : plan;
    });

    if (done !== 'done') {
      return;
    }

    draftState.joined = typing;
    draftState.limit = 400;
  }

  return { flush, $findLines, begin, type, act, clear };
}
