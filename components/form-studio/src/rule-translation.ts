// Rules that compare with a choice, kept when the question starts or stops
// accepting several. Anything that has no equal meaning stays as it is, and
// the draft then refuses the change.
import type { Condition, FlowDefinition, FlowField } from '@kit/forms/model';

import type { StudioCommand } from './model';

type Rule = Record<string, unknown>;

const isRule = (value: unknown): value is Rule =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** Rows have questions of their own, with rules that never leave them. */
const rows = new Set(['some_row', 'every_row', 'no_row']);

function translate(rule: Rule, id: string, many: boolean): Rule {
  if (rule['field'] !== id || rule['source']) {
    return rule;
  }

  const { equals, ...rest } = rule;
  const values = Array.isArray(rule['values']) ? rule['values'] : [];

  if (many) {
    if (typeof equals === 'string') {
      return { ...rest, op: 'includes', value: equals };
    }

    return rule['op'] === 'in' ? { ...rule, op: 'includes_any' } : rule;
  }

  const { op, value, values: _, ...plain } = rule;

  if (op === 'includes') {
    return { ...plain, equals: value };
  }

  if (op === 'includes_any') {
    return { ...rule, op: 'in' };
  }
  // Only one answer is left, so it can match a single value at most.
  if (op === 'includes_all' && values.length === 1) {
    return { ...plain, equals: values[0] };
  }

  return rule;
}

function rewrite<T>(value: T, id: string, many: boolean): T {
  if (Array.isArray(value)) {
    const next = value.map((v) => rewrite(v, id, many));
    return next.some((v, i) => v !== value[i]) ? (next as T) : value;
  }

  if (!isRule(value) || rows.has(String(value['op']))) {
    return value;
  }

  let next: Rule = value;

  for (const [key, child] of Object.entries(value)) {
    const changed = rewrite(child, id, many);

    if (changed !== child) {
      if (next === value) {
        next = { ...value };
      }

      Object.assign(next, { [key]: changed });
    }
  }

  return translate(next, id, many) as T;
}

/** The commands that keep every rule working after `field` replaces the
 * question with the same ID. */
export function keepRules(
  definition: FlowDefinition,
  field: FlowField,
): Array<StudioCommand> {
  const old = definition.steps
    .flatMap((s) => s.fields)
    .find((f) => f.id === field.id);

  const choices = ['choice', 'multi_choice'];

  if (
    !old ||
    old.type === field.type ||
    ![old.type, field.type].every((type) => choices.includes(type))
  ) {
    return [];
  }

  const many = field.type === 'multi_choice';

  return definition.steps.flatMap((step): Array<StudioCommand> => {
    const branches = step.branches?.map((b) => {
      const when: Condition = rewrite(b.when, field.id, many);
      return when === b.when ? b : { ...b, when };
    });

    return [
      ...step.fields.flatMap((f): Array<StudioCommand> => {
        if (f.id === field.id) {
          return [];
        }

        const next = rewrite(f, field.id, many);

        return next === f
          ? []
          : [
              {
                type: 'field.replace',
                target: { stepId: step.id, fieldId: f.id },
                field: next,
              },
            ];
      }),
      ...(branches?.some((b, i) => b !== step.branches![i])
        ? [{ type: 'step.branches' as const, stepId: step.id, branches }]
        : []),
    ];
  });
}
