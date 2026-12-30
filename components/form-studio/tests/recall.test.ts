import { expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';

import { moveScreen, removeScreen } from '../src/journey-actions';
import { bodyEdit, fieldEdit, journeyScreens } from '../src/journey-model';
import {
  answerNode,
  difference,
  plainText,
  spliceDocument,
} from '../src/journey-text';
import type { FlowDefinition, Studio } from '../src/model';
import { tools } from '../src/model';
import { answersBefore, answerToken } from '../src/recall';
import { toolEntries } from '../src/tools';
import { studio } from './harness';

const text = (id: string, label: string) => ({ id, type: 'text', label });

const form = {
  formatVersion: 2,
  steps: [
    { id: 'p1', fields: [text('name', 'First name'), text('town', 'Town')] },
    {
      id: 'p2',
      fields: [
        {
          id: 'travel',
          type: 'choice',
          label: 'How did you travel?',
          options: [
            { id: 'train', label: 'Train' },
            { id: 'car', label: 'Car' },
          ],
        },
      ],
      branches: [{ when: { field: 'travel', equals: 'train' }, to: 'p4' }],
    },
    { id: 'p3', fields: [text('why', 'Why?')] },
    {
      id: 'p4',
      fields: [
        {
          ...text('seat', 'Your seat'),
          visibleWhen: {
            op: 'any',
            conditions: [
              { field: 'travel', op: 'in', values: ['train', 'car'] },
              {
                op: 'not',
                condition: { field: 'travel', equals: 'car' },
              },
            ],
          },
        },
      ],
    },
  ],
} as unknown as FlowDefinition;

function open() {
  const s = studio(form);
  let message = '';

  const author = {
    store: s.store,
    draft: s.draft,
    extensions: [],
    report: (next: string) => (message = next),
    commit(edit: Parameters<typeof s.store.commit>[0]) {
      const result = s.store.commit(edit);
      if (!result.ok) message = result.reason;
      return result.ok;
    },
  } as unknown as Studio;

  const screen = (key: string) => {
    const found = journeyScreens(s.doc()).find((x) => x.key === key);
    if (found?.kind !== 'question') throw Error(key);
    return found;
  };

  const field = (id: string) =>
    s
      .doc()
      .definition.steps.flatMap((step) => step.fields)
      .find((f) => f.id === id)!;

  const ask = (id: string, label: string) =>
    author.commit(
      fieldEdit(screen(id).step.id, { ...field(id), label } as never),
    );

  return Object.assign(s, {
    author,
    screen,
    field,
    ask,
    message: () => message,
  });
}

it('keeps a shown answer after its question, and follows a new name', () => {
  const f = open();
  const label = 'Nice to meet you, ' + answerToken('name') + '. Which town?';
  expect(f.ask('town', label)).toBe(true);

  expect(f.screen('town').title).toBe(
    'Nice to meet you, First name. Which town?',
  );

  expect(f.ask('name', 'Your name')).toBe(true);

  expect(f.screen('town').title).toBe(
    'Nice to meet you, Your name. Which town?',
  );

  // Neither order nor deletion may leave it without an answer to show.
  const to = { key: 'why', side: 'after' } as const;
  expect(moveScreen(f.author, f.screen('name'), to)).toBe(false);
  expect(f.message()).toContain('“Your name”, which has to stay before it');
  expect(f.message()).not.toContain('{{');
  expect(removeScreen(f.author, f.screen('name'))).toBe(false);
  expect(f.screen('name').title).toBe('Your name');

  // Both can move together, and undo restores the plain question.
  expect(f.ask('town', 'Town')).toBe(true);
  expect(removeScreen(f.author, f.screen('name'))).toBe(true);
  f.store.undo();
  f.store.undo();
  expect(f.field('town').label).toBe(label);
});

it('shows only earlier answers, and leaves other braces alone', () => {
  const f = open();
  expect(answersBefore(f.doc(), 'p2', { block: undefined }).length).toBe(3);

  expect(
    answersBefore(f.doc(), 'p1', { block: f.id('Town') }).map((a) => a.label),
  ).toEqual(['First name']);

  expect(f.ask('name', 'Not an answer: {{unknown}}')).toBe(true);
  expect(f.screen('name').title).toBe('Not an answer: {{unknown}}');
  expect(f.ask('name', answerToken('why'))).toBe(false);
});

it('puts an answer into formatted text without touching the rest', () => {
  const doc = fromText('Hello @fi, welcome');

  const next = spliceDocument(doc, 6, {
    to: 9,
    insert: answerNode('name', 'First name'),
  });

  expect(plainText(next)).toBe('Hello @First name, welcome');

  const typed = spliceDocument(next, 17, { to: 17, insert: ' and all' });
  expect(plainText(typed)).toBe('Hello @First name and all, welcome');

  expect(difference('a{{x}}', 'a{{x}}b')).toEqual({
    from: 6,
    to: 6,
    insert: 'b',
  });
});

it('gives a text-only screen a description that undo takes back whole', () => {
  const f = open();

  f.store.commit({
    commands: [
      {
        type: 'step.insert',
        step: {
          id: 'hello',
          fields: [],
          layout: [{ type: 'heading', text: 'Hello' }],
        },
      },
    ],
  });

  expect(f.author.commit(bodyEdit(f.doc(), 'hello', 'Body'))).toBe(true);

  expect(f.doc().definition.steps.at(-1)!.layout).toEqual([
    { type: 'heading', text: 'Hello' },
    { type: 'paragraph', text: 'Body' },
  ]);

  expect(f.screen('step:hello').plan.blocks).toHaveLength(2);
  f.store.undo();
  expect(f.screen('step:hello').plan.blocks).toHaveLength(1);
});

const type = (command: string) =>
  toolEntries(tools()).find((t) => t.command === command)!;

it('keeps the rules of a choice that starts to accept several, and back', () => {
  const f = open();
  const at = { page: 'p2', id: f.id('How did you travel?', 'p2') };
  const before = structuredClone(f.doc().definition);
  f.run(f.edit.turnInto(at, type('multiple')));
  expect(f.field('travel').type).toBe('multi_choice');

  expect(f.doc().definition.steps[1]!.branches![0]!.when).toEqual({
    field: 'travel',
    op: 'includes',
    value: 'train',
  });

  expect(f.field('seat').visibleWhen).toEqual({
    op: 'any',
    conditions: [
      { field: 'travel', op: 'includes_any', values: ['train', 'car'] },
      {
        op: 'not',
        condition: { field: 'travel', op: 'includes', value: 'car' },
      },
    ],
  });

  f.run(f.edit.turnInto(at, type('choice')));

  const rules = ({ steps }: FlowDefinition) =>
    steps.map(({ fields, branches }) => ({ fields, branches }));

  expect(rules(f.doc().definition)).toEqual(rules(before));
});

it('names the rule and its place when a type cannot keep it', () => {
  const f = open();
  const at = { page: 'p2', id: f.id('How did you travel?', 'p2') };
  const plan = f.edit.turnInto(at, type('text'));
  expect(plan.ok).toBe(false);
  if (plan.ok) return;
  expect(plan.reason).toContain('“How did you travel?”');
  expect(plan.reason).toMatch(/branch|rule/i);
});

it('turns a short text into a long one without losing anything', () => {
  const f = open();
  const at = { page: 'p1', id: f.id('Town') };
  const look = () => f.doc().presentation.appearance['["town"]'] ?? {};
  f.run(f.edit.turnInto(at, type('long')));
  expect(look().variant).toBe('long');
  expect(f.edit.turnInto(at, type('long')).ok).toBe(false);
  f.run(f.edit.turnInto(at, type('phone')));
  expect(look().variant).toBe('telephone');
  f.run(f.edit.turnInto(at, type('text')));
  expect(look().variant).toBeUndefined();
  expect(f.field('town').label).toBe('Town');
});
