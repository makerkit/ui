// Which questions need which. Structural edits read this once per definition,
// so a drag can explain a refusal without validating every candidate.
import {
  applyStudioCommands,
  inspectDefinitionDependencies,
  type CustomFields,
  type FlowDefinition,
  type FlowField,
} from '@kit/forms/model';

import { plainLabel, title } from './labels';
import type { StudioCommand } from './model';
import type { StudioDocument } from './studio-document';

export type Use = {
  /** The question, page or form setting that holds the reference. */
  owner:
    | { kind: 'field'; id: string }
    | { kind: 'page'; id: string }
    | { kind: 'form' };
  /** The top-level question it needs, or a value supplied by the host. */
  target: string;
  source: 'answer' | 'context';
  /** The reference below the owner. Only set when it names the target itself. */
  path?: ReadonlyArray<string>;
};

const known = new WeakMap<
  FlowDefinition,
  { extensions: CustomFields; uses: Array<Use> }
>();

export function usesOf(
  definition: FlowDefinition,
  extensions: CustomFields,
): ReadonlyArray<Use> {
  const cached = known.get(definition);

  if (cached?.extensions === extensions) {
    return cached.uses;
  }

  const uses: Array<Use> = [];
  const found = inspectDefinitionDependencies(definition, extensions);

  for (const { source, target } of found.ok ? found.value : []) {
    const context = target[0] === 'context';

    if (!context && (target[0] !== 'steps' || target[2] !== 'fields')) {
      continue;
    }

    // The display order lists every question. It is not a rule.
    if (source[0] === 'steps' && source[2] === 'layout') {
      continue;
    }

    const id = context
      ? definition.context?.[Number(target[1])]?.id
      : definition.steps[Number(target[1])]?.fields[Number(target[3])]?.id;

    if (!id) {
      continue;
    }

    const step = definition.steps[Number(source[1])];
    let owner: Use['owner'] = { kind: 'form' };

    if (source[0] === 'steps' && step) {
      const field =
        source[2] === 'fields' ? step.fields[Number(source[3])] : undefined;

      owner = field
        ? { kind: 'field', id: field.id }
        : { kind: 'page', id: step.id };
    }

    if (owner.kind === 'field' && owner.id === id) {
      continue;
    }

    const exact = target.length === (context ? 2 : 4);

    uses.push({
      owner,
      target: id,
      source: context ? 'context' : 'answer',
      ...(exact && owner.kind === 'field' && { path: source.slice(4) }),
    });
  }

  known.set(definition, { extensions, uses });
  return uses;
}

/** A label as an author reads it, short enough for a message. */
export function quote(text: string, fallback = 'this question') {
  const plain = text
    .replace(
      /\{\{[^{}|]+(?:\|([^{}]*))?\}\}/g,
      (_, label?: string) => label ?? '…',
    )
    .trim();

  if (!plain) {
    return fallback;
  }

  return '“' + (plain.length > 40 ? plain.slice(0, 39) + '…' : plain) + '”';
}

/**
 * The first rule a new question order would break. `pages` lists the questions
 * of every page in the order they are evaluated.
 */
export function brokenRule(
  before: StudioDocument,
  pages: ReadonlyArray<{ id: string; fields: ReadonlyArray<string> }>,
  {
    fields,
    extensions,
    added = [],
    rehomed = new Map(),
  }: {
    fields: ReadonlyMap<string, FlowField>;
    extensions: CustomFields;
    added?: ReadonlyArray<{ owner: string; target: string }> | undefined;
    rehomed?: ReadonlyMap<string, string> | undefined;
  },
): string | undefined {
  const at = new Map<string, number>();
  const ends = new Map<string, number>();

  for (const page of pages) {
    for (const id of page.fields) {
      at.set(id, at.size);
    }

    ends.set(page.id, at.size);
  }

  // A removed question is only known to the form before the edit.
  const name = (id: string) =>
    quote(
      plainLabel(
        before.definition,
        fields.get(id)?.label ??
          before.definition.steps
            .flatMap((s) => s.fields)
            .find((f) => f.id === id)?.label ??
          '',
      ),
    );

  const uses = [
    ...usesOf(before.definition, extensions),
    ...added.map(({ owner, target }): Use => ({
      owner: { kind: 'field', id: owner },
      target,
      source: 'answer',
    })),
  ];

  for (const { owner, target, source } of uses) {
    if (source === 'context') {
      continue;
    }

    const position = at.get(target);

    let limit: number | undefined = at.size;
    let who = 'The scoring';

    if (owner.kind === 'field') {
      limit = at.get(owner.id);
      who = name(owner.id);
    } else if (owner.kind === 'page') {
      limit = ends.get(rehomed.get(owner.id) ?? owner.id);
      const page = before.definition.steps.find((s) => s.id === owner.id);

      who =
        'A branch on ' +
        (page ? quote(title(page, before.definition)) : 'this form');
    }

    if (limit === undefined || (position ?? Infinity) < limit) {
      continue;
    }

    return position === undefined
      ? who +
          ' depends on ' +
          name(target) +
          (owner.kind === 'page'
            ? '. Change or remove that branch in Logic first.'
            : '. Change that rule first.')
      : name(target) + ' has to come before ' + lower(who) + ', which uses it.';
  }

  return;
}

/**
 * What keeps these commands from changing the answers a question gives. `use`
 * is a rule that needs the current answers, when one can be named.
 */
export function lostAnswers(
  definition: FlowDefinition,
  commands: ReadonlyArray<StudioCommand>,
  extensions: CustomFields,
): { use?: Use; target?: FlowField } | undefined {
  const old = new Map(
    definition.steps.flatMap((s) => s.fields.map((f) => [f.id, f] as const)),
  );

  const changed = new Map<string, FlowField>();

  for (const c of commands) {
    if (c.type === 'field.insert' || c.type === 'field.replace') {
      if (old.has(c.field.id)) {
        changed.set(c.field.id, c.field);
      }
    }
  }

  if (!changed.size) {
    return;
  }

  const uses = usesOf(definition, extensions).filter(
    (u) => u.source === 'answer' && changed.has(u.target),
  );

  // A rule that compares with an option would quietly stop matching.
  const silent = uses.find(
    (u) =>
      'options' in old.get(u.target)! && !('options' in changed.get(u.target)!),
  );

  if (!silent && applyStudioCommands(definition, commands, extensions).ok) {
    return;
  }

  const use =
    silent ??
    uses.find((u) => old.get(u.target)!.type !== changed.get(u.target)!.type) ??
    uses[0];

  return use ? { use, target: old.get(use.target)! } : {};
}

function lower(text: string) {
  return text.startsWith('“') ? text : text[0]!.toLowerCase() + text.slice(1);
}
