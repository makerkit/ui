// Change what a block is while keeping its identity, design and place.
import type {
  Appearance,
  FlowField,
  FormLayoutBlock as Block,
} from '@kit/forms/model';

import { caretAt } from './carets';
import type { BlockRef, EditPlan } from './contracts';
import { lostAnswers, quote, usesOf } from './dependencies';
import { journeyScreens } from './journey-model';
import { convertQuestion, describe, title, uid } from './model';
import { plainLabel } from './recall';
import { labelText, retype } from './rich-text';
import { keepRules } from './rule-translation';
import { askedAs, type ToolEntry } from './tools';
import { findBlock, replaceBlock } from './tree';
import {
  isText,
  planned,
  refuse,
  STALE,
  UNCHANGED,
  unlock,
  type Workspace,
} from './workspace';

const settings: Record<string, string> = {
  options: 'Options',
  formula: 'Calculation',
  fields: 'Questions inside',
  source: 'Lookup',
  bindings: 'Lookup',
  checks: 'Checks',
  uniqueKeys: 'Checks',
  config: 'Settings',
  kind: 'Settings',
  precision: 'Number format',
  scale: 'Number format',
  required: 'Required',
  requiredWhen: 'Rule for when it is required',
  visibleWhen: 'Rule for when it shows',
};

/** What a change of type drops, in the words the inspector uses. */
export function lost(field: FlowField, next?: FlowField, look?: Appearance) {
  const names = new Set<string>();

  for (const [key, value] of Object.entries(field)) {
    if (
      value &&
      !['id', 'type', 'label'].includes(key) &&
      !(next && Object.hasOwn(next, key))
    ) {
      names.add(settings[key] ?? 'Limits');
    }
  }

  if (!next && look?.description) {
    names.add('Description');
  }

  return [...names];
}

const TYPES = refuse('Only text and questions can change type.');

export function convertBlock(
  work: Workspace,
  at: BlockRef,
  into: ToolEntry | 'paragraph' | 'heading',
): EditPlan {
  const { page } = at;
  const roots = work.roots(page);
  const block = findBlock(roots, at.id);

  if (!block) {
    return STALE;
  }

  const stop = work.locked(page, at.id);

  if (stop) {
    return unlock(stop);
  }

  const field = block.field ? work.field(block.field) : undefined;

  if (!field && !isText(block)) {
    return TYPES;
  }

  const put = (next: Block, loses?: Array<string>) => {
    work.write(
      page,
      replaceBlock(roots, block.id, () => [next]),
    );

    return planned(work, page, {
      ids: [next.id],
      selection: () => caretAt(work, page, { block: next, edge: 'end' }),
      loses,
    });
  };

  const uses = (id: string) =>
    usesOf(work.doc.definition, work.extensions).find(
      (u) => u.target === id && u.source === 'answer',
    );

  if (typeof into === 'string') {
    if (!field) {
      return put(
        work.withText(page, block, retype(work.rich(page, block), into), into),
      );
    }

    const used = uses(field.id);

    if (used) {
      return refuse(
        (used.owner.kind === 'field'
          ? quote(work.field(used.owner.id)?.label ?? '')
          : 'A route') + ' depends on this question. Change that first.',
      );
    }

    const { field: _, ...rest } = block;
    const plain: Block = { ...rest, kind: 'slot' };
    work.setText(page, block.id, { type: into, text: field.label });

    return put(
      work.withText(page, plain, work.rich(page, plain), into),
      lost(field, undefined, work.appearance()[JSON.stringify([field.id])]),
    );
  }

  if (!field) {
    const made = into.create(uid());
    const { label, formatted } = labelText(work.rich(page, block));
    const next: FlowField = { ...made, label: label || made.label };
    const { rich: _, ...rest } = block;
    work.setText(page, block.id, undefined);
    work.setField(next);

    return put(
      { ...rest, kind: 'slot', field: next.id },
      formatted ? ['Text formatting'] : [],
    );
  }

  const made = into.create(field.id);
  const key = JSON.stringify([field.id]);
  const look = work.appearance()[key];

  if (made.type === field.type) {
    // The same question asked another way, such as a longer answer.
    const next = askedAs(field, look, into);

    if (look?.variant === into.look?.variant && next === field) {
      return UNCHANGED;
    }

    const { variant: _, advance: __, ...keep } = look ?? {};

    if (next !== field) {
      work.setField(next);
    }

    work.setAppearance({
      ...work.appearance(),
      [key]: { ...keep, ...into.look },
    });

    return put(block);
  }

  const answers = !made.type.startsWith('calculated');

  const next =
    convertQuestion(field, into) ??
    ({
      ...made,
      label: field.label,
      ...(field.visibleWhen && { visibleWhen: field.visibleWhen }),
      ...(answers &&
        'required' in field &&
        field.required && { required: true }),
      ...(answers &&
        'requiredWhen' in field &&
        field.requiredWhen && { requiredWhen: field.requiredWhen }),
    } as FlowField);

  work.setField(next);

  if (look || into.look) {
    const { variant: _, advance: __, choices, ...keep } = look ?? {};

    work.setAppearance({
      ...work.appearance(),
      [key]: {
        ...keep,
        ...('options' in next && choices && { choices }),
        ...into.look,
      },
    });
  }

  const plan = put(block, lost(field, next));

  if (!plan.ok) {
    return plan;
  }

  const { definition } = work.doc;
  const commands = [...plan.edit.commands, ...keepRules(definition, next)];
  const lostTo = lostAnswers(definition, commands, work.extensions);

  if (!lostTo) {
    return { ...plan, edit: { ...plan.edit, commands } };
  }

  const owner = lostTo.use?.owner;

  if (owner?.kind === 'field') {
    return refuse(
      'A rule of ' +
        quote(plainLabel(definition, work.field(owner.id)?.label ?? '')) +
        ' depends on the answers to this question. Change that rule first.',
    );
  }

  const step =
    owner?.kind === 'page'
      ? definition.steps.find((s) => s.id === owner.id)
      : undefined;

  const branch = step?.branches?.find((b) =>
    JSON.stringify(b.when).includes(JSON.stringify(field.id)),
  );

  if (!step || !branch) {
    return refuse(
      'A rule depends on the answers to this question. Change it first.',
    );
  }

  return refuse(
    'A branch after ' +
      quote(
        // Journey shows a page as several screens. The branch follows the last.
        (work.doc.presentation.theme.conversation?.enabled &&
          journeyScreens(work.doc).findLast(
            (x) => x.kind === 'question' && x.step.id === step.id,
          )?.title) ||
          title(step, definition),
      ) +
      ' needs these answers: ' +
      describe(definition, branch.when) +
      '. Change that branch first.',
  );
}
