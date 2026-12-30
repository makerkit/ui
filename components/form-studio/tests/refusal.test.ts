import { expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';

import { field, type StudioCommand } from '../src/model';
import { documentPage } from '../src/studio-document';
import { studio } from './harness';

const ask = (id: string, label: string, more = {}) => ({
  ...field(id, label),
  ...more,
});

const page = (id: string, text: string, fields: object[], more = {}) => ({
  id,
  layout: [
    { type: 'heading' as const, text },
    ...fields.map((f) => ({
      type: 'field' as const,
      field: (f as { id: string }).id,
    })),
  ],
  fields,
  ...more,
});

const form = (...steps: object[]) =>
  studio(
    { formatVersion: 2, steps } as never,
    { theme: {}, appearance: {} } as never,
  );

const commit = (s: ReturnType<typeof studio>, ...commands: StudioCommand[]) =>
  s.store.commit({ commands });

const refusal = (...args: Parameters<typeof commit>) => {
  const result = commit(...args);
  if (result.ok) throw Error('Expected a refusal');
  return result.reason;
};

const rule = { field: 'budget', equals: 'high' };

it('names the questions behind a refusal, never an ID or a path', () => {
  const s = form(
    page('p1', 'Basics', [ask('budget', 'Your budget')]),
    page('p2', 'Details', [ask('plan', 'Your plan', { visibleWhen: rule })]),
  );

  expect(refusal(s, { type: 'step.move', stepId: 'p2', before: 'p1' })).toBe(
    '“Your budget” has to come before “Your plan”, which uses it.',
  );

  expect(refusal(s, { type: 'step.remove', stepId: 'p1' })).toBe(
    '“Your plan” depends on “Your budget”. Change that rule first.',
  );

  expect(
    refusal(s, {
      type: 'field.remove',
      target: { stepId: 'p1', fieldId: 'budget' },
    }),
  ).toBe('“Your plan” depends on “Your budget”. Change that rule first.');

  expect(
    refusal(form(page('p1', 'Only', [ask('a', 'A')])), {
      type: 'step.remove',
      stepId: 'p1',
    }),
  ).toBe('A form needs at least one page.');
});

it('explains a page that shows an answer given on a later one', () => {
  const s = form(
    page('p1', 'Basics', [ask('first', 'First name')]),
    page('p2', 'Thanks', [ask('more', 'Anything else?')]),
  );

  const greeting = fromText('Hello ');

  (
    greeting.state.root.children[0] as unknown as { children: unknown[] }
  ).children.push({
    type: 'mention',
    version: 1,
    text: 'First name',
    id: 'first',
    label: 'First name',
    trigger: '@',
    entityType: 'answer',
  });

  const { definition, presentation } = s.store.get();

  const tree = structuredClone(
    documentPage(definition.steps[1]!, presentation).roots,
  );

  tree[0]!.rich = greeting;

  expect(
    s.store.commit({
      commands: [],
      presentation: { ...presentation, layouts: { p2: tree } },
    }),
  ).toEqual({ ok: true });

  expect(refusal(s, { type: 'step.move', stepId: 'p2', before: 'p1' })).toBe(
    '“Thanks” shows the answer to “First name”, which has to stay before it.',
  );
});

it('says where a page with branches leads now, and stays quiet otherwise', () => {
  const s = form(
    page('p1', 'Basics', [ask('budget', 'Your budget')], {
      branches: [{ when: rule, to: 'p4' }],
    }),
    page('p2', 'Details', [ask('plan', 'Your plan')]),
    page('p3', 'Extras', [ask('extra', 'Anything else?')]),
    page('p4', 'Thanks', [ask('last', 'One more thing')]),
  );

  expect(
    commit(s, {
      type: 'step.insert',
      step: page('new', 'New page', [ask('n', 'New')]) as never,
      before: 'p2',
    }),
  ).toEqual({ ok: true });

  expect(commit(s, { type: 'step.remove', stepId: 'new' })).toEqual({
    ok: true,
  });

  // Neither page has branches, so their order says it all.
  expect(commit(s, { type: 'step.move', stepId: 'p4', before: 'p3' })).toEqual({
    ok: true,
  });

  expect(commit(s, { type: 'step.move', stepId: 'p2' })).toEqual({
    ok: true,
    notice: 'When no branch matches, “Basics” now leads to “Thanks”.',
  });

  expect(s.store.undo()).toBe(true);
});

it('names the question whose own settings contradict each other', () => {
  const number = (id: string, more: object) => ({
    ...field(id, 'How many guests?', 'number'),
    ...more,
  });

  const s = form(
    page('p1', 'Party', [ask('name', 'Your name'), number('guests', {})]),
  );

  // Each limit is fine by itself.
  for (const constraints of [{ min: 20 }, { max: 10 }])
    expect(
      commit(s, {
        type: 'field.replace',
        target: { stepId: 'p1', fieldId: 'guests' },
        field: number('guests', { constraints }) as never,
      }),
    ).toEqual({ ok: true });

  const result = refusal(s, {
    type: 'field.replace',
    target: { stepId: 'p1', fieldId: 'guests' },
    field: number('guests', { constraints: { min: 20, max: 10 } }) as never,
  });

  expect(result).toBe(
    'These settings of “How many guests?” don’t work together. Check its limits and rules.',
  );
});

it('names the branch and the question that keep a page from being emptied', () => {
  const s = form(
    page('p1', 'Basics', [ask('budget', 'Your budget')], {
      branches: [{ when: rule, to: 'p3' }],
    }),
    page('p2', 'Details', [ask('plan', 'Your plan')]),
    page('p3', 'Goodbye', [ask('note', 'A note')]),
  );

  expect(
    refusal(s, {
      type: 'field.remove',
      target: { stepId: 'p1', fieldId: 'budget' },
    }),
  ).toBe(
    'A branch on “Basics” depends on “Your budget”. Change or remove that branch in Logic first.',
  );
});
