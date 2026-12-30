import type {
  CustomFields,
  Condition,
  FlowDefinition,
  FlowField,
} from '@kit/forms/model';

import { usesOf } from './dependencies';

export function answerText(value: string, ids: ReadonlyMap<string, string>) {
  return value.replace(/\{\{([^{}|]+)(?=[|}])/g, (whole: string, id: string) =>
    ids.has(id) ? '{{' + ids.get(id)! : whole,
  );
}

// Capture only resolved field-reference paths. Never substitute strings in
// user-entered labels, option values, formulas or arbitrary extension payloads.
export type FieldLink = {
  owner: string;
  target: string;
  path: ReadonlyArray<string>;
  /** The target is a value the host supplies, not a question. */
  context?: boolean;
};

export function fieldLinks(
  definition: FlowDefinition,
  extensions: CustomFields,
  selected: ReadonlySet<string>,
): Array<FieldLink> {
  return usesOf(definition, extensions).flatMap(
    ({ owner, target, path, source }) =>
      owner.kind === 'field' && path && selected.has(owner.id)
        ? [
            {
              owner: owner.id,
              target,
              path,
              ...(source === 'context' && { context: true }),
            },
          ]
        : [],
  );
}

export function cloneField(
  field: FlowField,
  ids: Map<string, string>,
  links: Array<FieldLink>,
) {
  const result = structuredClone(field);

  for (const link of links) {
    const to = link.context ? undefined : ids.get(link.target);

    if (link.owner !== field.id || !to) {
      continue;
    }

    let node: unknown = result;

    for (const key of link.path.slice(0, -1)) {
      if (!node || typeof node !== 'object' || !Object.hasOwn(node, key)) {
        throw Error('Invalid field reference.');
      }

      node = (node as Record<string, unknown>)[key];
    }

    const key = link.path.at(-1);

    if (
      !key ||
      !node ||
      typeof node !== 'object' ||
      !Object.hasOwn(node, key) ||
      (node as Record<string, unknown>)[key] !== link.target
    ) {
      throw Error('The copied rule is no longer valid.');
    }

    (node as Record<string, unknown>)[key] = to;
  }

  return {
    ...result,
    id: ids.get(field.id)!,
    label: answerText(field.label, ids),
  };
}

// A link is local to a draft. Fields in each instance keep their own IDs.
// Patches propagate in the same SDK transaction, including internal references.
// Only flag contradictions we can prove locally. Stack evaluates contextual,
// decimal, row and custom values with the respondent's runtime information.
export function impossibleVisibility(
  rule: Condition,
  fields: ReadonlyMap<string, FlowField>,
): boolean {
  if (!('conditions' in rule)) {
    return false;
  }

  if (rule.op === 'any') {
    return rule.conditions.every((child) =>
      impossibleVisibility(child, fields),
    );
  }

  const positive = new Set<string>();
  const negative = new Set<string>();
  const equals = new Map<string, unknown>();

  function conflicts(child: Condition): boolean {
    if ('op' in child && child.op === 'all') {
      return child.conditions.some(conflicts);
    }

    if ('op' in child && child.op === 'not') {
      const key = JSON.stringify(child.condition);
      negative.add(key);
      return positive.has(key);
    }

    const key = JSON.stringify(child);

    if (negative.has(key)) {
      return true;
    }

    positive.add(key);

    if ('equals' in child && !child.source) {
      const field = fields.get(child.field);

      if (
        field &&
        ['choice', 'boolean', 'rating', 'text', 'email', 'number'].includes(
          field.type,
        )
      ) {
        if (
          equals.has(child.field) &&
          equals.get(child.field) !== child.equals
        ) {
          return true;
        }

        equals.set(child.field, child.equals);
      }
    }

    return impossibleVisibility(child, fields);
  }

  return rule.conditions.some(conflicts);
}
