import { describe, expect, it } from 'vite-plus/test';

import type { FlowDefinition, FlowField } from '@kit/forms/model';

import { vendor } from '../src/model';
import { reuse } from '../src/reuse';

type Step = FlowDefinition['steps'][number];

/** Every object frozen, so writing to either side throws. */
function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null)
    Object.values(Object.freeze(value)).forEach(freeze);

  return value;
}

const before = freeze(structuredClone(vendor));
const [first, ...others] = before.steps as [Step, ...Step[]];

/** What an edit returns: all new objects, some of them changed. */
function edited(steps: readonly Step[]) {
  const next = freeze(structuredClone({ ...before, steps }));
  const result = reuse(before, next);
  expect(result).toStrictEqual(next);
  return result;
}

const withFields = (fields: readonly FlowField[]) =>
  edited([{ ...first, fields }, ...others]).steps[0]!.fields;

describe('reuse', () => {
  it('returns the form itself when nothing changed', () => {
    expect(edited(before.steps)).toBe(before);
  });

  it('replaces only the question whose label changed', () => {
    const [a, b, ...rest] = first.fields;
    const fields = [a!, { ...b!, label: 'Changed' }, ...rest];
    const result = edited([{ ...first, fields }, ...others]);
    const [step, ...pages] = result.steps;

    expect(step!.fields.map((f, i) => f === first.fields[i])).toEqual([
      true,
      false,
      ...rest.map(() => true),
    ]);

    expect(pages.map((p, i) => p === others[i])).toEqual(
      others.map(() => true),
    );
  });

  it('follows questions and pages that move', () => {
    const fields = first.fields.toReversed();
    const { steps } = edited([...others.toReversed(), { ...first, fields }]);
    expect(steps[0]).toBe(others.at(-1));
    const moved = steps.at(-1)!.fields;

    expect(moved.map((f, i) => f === first.fields.at(-1 - i))).toEqual(
      first.fields.map(() => true),
    );
  });

  it('keeps the others when one is added or removed', () => {
    const added = withFields([
      { id: 'new', type: 'text', label: 'New' },
      ...first.fields,
    ]);

    expect(added.slice(1).map((f, i) => f === first.fields[i])).toEqual(
      first.fields.map(() => true),
    );

    const removed = withFields(first.fields.slice(1));

    expect(removed.map((f, i) => f === first.fields[i + 1])).toEqual(
      first.fields.slice(1).map(() => true),
    );
  });

  it('reaches into repeated groups', () => {
    const nested = (steps: readonly Step[]) => {
      for (const field of steps.flatMap((step) => step.fields))
        if ('fields' in field && field.fields.length > 1) return field;

      throw Error('No repeated group');
    };

    const group = nested(before.steps);
    const [name, ...rest] = group.fields;

    const next = {
      ...group,
      fields: [{ ...name!, label: 'Changed' }, ...rest],
    };

    const result = edited(
      before.steps.map((step) => ({
        ...step,
        fields: step.fields.map((f) => (f === group ? next : f)),
      })),
    );

    const after = nested(result.steps);
    expect(after).not.toBe(group);

    expect(after.fields.map((f, i) => f === group.fields[i])).toEqual([
      false,
      ...rest.map(() => true),
    ]);
  });

  it('notices a setting that disappears or is replaced by another', () => {
    const [field, ...rest] = first.fields;
    const { required: _, ...plain } = { required: true, ...field! };
    const [without] = withFields([plain as FlowField, ...rest]);
    expect(without).not.toHaveProperty('required');
    const other = Object.assign({}, plain as FlowField, { custom: undefined });
    const [swapped] = withFields([other, ...rest]);
    expect(Object.keys(swapped!)).toContain('custom');
  });
});
