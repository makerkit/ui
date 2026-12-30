import { createAuthoringDraft } from '@makerkit/forms-client/authoring';
import { expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';
import { screenWidth, surveyExtensions } from '@kit/forms/model';

import {
  addBranch,
  addQuestion,
  addStatement,
  addToScreen,
  duplicateScreen,
  groupScreens,
  moveScreen,
  removeScreen,
  ungroupScreen,
} from '../src/journey-actions';
import {
  answersFor,
  designOf,
  everywhere,
  journeyScreens,
  lateMediaEdit,
  screenAt,
  type QuestionScreen,
} from '../src/journey-model';
import { difference, plainText, spliceDocument } from '../src/journey-text';
import {
  instantiate,
  type FlowDefinition,
  type Studio,
  type Tool,
} from '../src/model';
import { createStudioStore } from '../src/store';

const text = (id: string, extra = {}) =>
  ({ id, type: 'text', label: id.toUpperCase(), ...extra }) as const;

const pages: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'one',
      fields: [
        text('a', { required: true }),
        {
          id: 'b',
          type: 'choice',
          label: 'B',
          options: [
            { id: 'x', label: 'X' },
            { id: 'y', label: 'Y' },
          ],
        },
        text('c'),
      ],
      layout: [
        { type: 'heading', text: 'About you' },
        { type: 'field', field: 'a' },
        { type: 'field', field: 'b' },
        { type: 'field', field: 'c' },
      ],
      branches: [{ when: { field: 'b', equals: 'y' }, to: 'three' }],
    },
    {
      id: 'two',
      fields: [text('d'), text('e')],
    },
    { id: 'three', fields: [text('f'), text('g')] },
  ],
} as unknown as FlowDefinition;

const tool: Tool = {
  command: 'text',
  name: 'Short text',
  create: (id) => ({ id, type: 'text', label: 'New question' }),
} as Tool;

function open(definition = pages) {
  const draft = createAuthoringDraft(instantiate(definition));
  let message = '';

  const store = createStudioStore({
    draft,
    presentation: { theme: {}, appearance: {}, layouts: {} },
    extensions: surveyExtensions,
  });

  const s = {
    store,
    draft,
    extensions: surveyExtensions,
    report: (next: string) => (message = next),
    commit(edit: Parameters<typeof store.commit>[0]) {
      const result = store.commit(edit);
      if (!result.ok) message = result.reason;
      return result.ok;
    },
  } as unknown as Studio;

  const screens = () =>
    journeyScreens(store.get()).filter(
      (x): x is QuestionScreen => x.kind === 'question',
    );

  return {
    s,
    store,
    screens,
    message: () => message,
    at: (key: string) => screens().find((x) => x.key === key)!,
    order: () => screens().map((x) => x.fields.map((f) => f.label).join('+')),
    pageOf: (key: string) => screens().find((x) => x.key === key)!.step.id,
    current: () =>
      screenAt(journeyScreens(store.get()), store.get(), {
        selection: store.get().selection,
      }),
  };
}

it('shows each question once, in order, whatever the page structure', () => {
  expect(open().order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
});

it('reorders inside a page and leaves the opening text at the top', () => {
  const f = open();
  expect(moveScreen(f.s, f.at('a'), { key: 'b', side: 'after' })).toBe(true);
  expect(f.order().slice(0, 3)).toEqual(['B', 'A', 'C']);
  expect(f.at('b').plan.blocks).toHaveLength(2);
  expect(f.current().key).toBe('a');
  f.store.undo();
  expect(f.order().slice(0, 3)).toEqual(['A', 'B', 'C']);
});

it('moves a question to another page without changing its ID or the routes', () => {
  const f = open();
  const { branches } = f.store.get().definition.steps[0]!;
  expect(moveScreen(f.s, f.at('e'), { key: 'a', side: 'before' })).toBe(true);
  expect(f.order()).toEqual(['E', 'A', 'B', 'C', 'D', 'F', 'G']);
  expect(f.store.get().definition.steps[0]!.branches).toEqual(branches);
});

it('gives a question placed after a branch its own page', () => {
  const f = open();
  expect(moveScreen(f.s, f.at('e'), { key: 'c', side: 'after' })).toBe(true);
  expect(f.order()).toEqual(['A', 'B', 'C', 'E', 'D', 'F', 'G']);
  expect(f.pageOf('e')).not.toBe('one');
  expect(f.pageOf('e')).not.toBe(f.pageOf('d'));
  expect(f.at('e').plan.blocks).toHaveLength(1);
});

it('explains a move that would ask a question after its own rule', () => {
  const f = open();
  expect(moveScreen(f.s, f.at('b'), { key: 'g', side: 'after' })).toBe(false);
  expect(f.message()).not.toBe('');
  expect(f.order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
});

it('asks questions in the order they are shown, or says which rule is in the way', () => {
  const [one, ...rest] = pages.steps;
  const [a, b, c] = one!.fields;
  const depends = { ...c, visibleWhen: { field: 'b', equals: 'x' } };

  const f = open({
    ...pages,
    steps: [{ ...one!, fields: [a!, b!, depends] }, ...rest],
  } as FlowDefinition);

  const asked = () =>
    f.store.get().definition.steps[0]!.fields.map(({ id }) => id);

  expect(moveScreen(f.s, f.at('b'), { key: 'c', side: 'after' })).toBe(false);

  expect(f.message()).toBe('“B” has to come before “C”, which uses it.');

  expect(asked()).toEqual(['a', 'b', 'c']);
  expect(moveScreen(f.s, f.at('a'), { key: 'c', side: 'after' })).toBe(true);
  expect(f.order().slice(0, 3)).toEqual(['B', 'C', 'A']);
  expect(asked()).toEqual(['b', 'c', 'a']);
  f.store.undo();
  expect(asked()).toEqual(['a', 'b', 'c']);
});

it('groups neighbors on one page and ungroups them again', () => {
  const f = open();
  expect(groupScreens(f.s, [f.at('d'), f.at('e')])).toBe(true);
  expect(f.order()).toEqual(['A', 'B', 'C', 'D+E', 'F', 'G']);
  expect(f.current().key).toBe('d');
  expect(ungroupScreen(f.s, f.at('d'))).toBe(true);
  expect(f.order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  f.store.undo();
  f.store.undo();
  expect(f.order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
});

it('refuses to group across a branch and says why', () => {
  const f = open();
  expect(groupScreens(f.s, [f.at('c'), f.at('d')])).toBe(false);
  expect(f.message()).toContain('branch');
});

it('extends an existing group with its neighbor', () => {
  const f = open();
  groupScreens(f.s, [f.at('a'), f.at('b')]);
  expect(groupScreens(f.s, [f.at('a'), f.at('c')])).toBe(true);
  expect(f.order()[0]).toBe('A+B+C');
});

it('adds a question to a screen and turns it into a group', () => {
  const f = open();
  expect(addToScreen(f.s, f.at('d'), tool)).toBe(true);
  expect(f.order().slice(3, 5)).toEqual(['D+New question', 'E']);
  expect(addToScreen(f.s, f.at('d'), tool)).toBe(true);
  expect(f.order()[3]).toBe('D+New question+New question');
});

it('adds after the current screen and past its branch', () => {
  const f = open();
  addQuestion(f.s, f.at('a'), tool);
  expect(f.order().slice(0, 3)).toEqual(['A', 'New question', 'B']);
  addQuestion(f.s, f.at('c'), tool);
  expect(f.order().slice(3, 6)).toEqual(['C', 'New question', 'D']);
  expect(f.store.get().definition.steps[0]!.fields).toHaveLength(4);
  expect(f.store.get().selection.type).toBe('text');
});

it('adds a text screen in the middle of a page', () => {
  const f = open();
  expect(addStatement(f.s, f.at('d'))).toBe(true);

  expect(f.screens().map((x) => x.title)).toEqual([
    'A',
    'B',
    'C',
    'D',
    'Add your message',
    'E',
    'F',
    'G',
  ]);

  expect(f.current().title).toBe('Add your message');
});

it('duplicates with new IDs and deletes back to a neighbor', () => {
  const f = open();
  expect(duplicateScreen(f.s, f.at('d'))).toBe(true);
  expect(f.order().slice(3, 6)).toEqual(['D', 'D', 'E']);
  const copy = f.current() as QuestionScreen;
  expect(copy.key).not.toBe('d');
  expect(removeScreen(f.s, copy)).toBe(true);
  expect(f.current().key).toBe('e');
});

it('keeps a question that a rule still needs', () => {
  const f = open();
  expect(removeScreen(f.s, f.at('b'))).toBe(false);
  expect(f.order()).toContain('B');
});

it('splits the page when a branch starts in the middle of it', () => {
  const f = open();
  const when = { field: 'd', op: 'present' } as const;
  expect(addBranch(f.s, f.at('d'), { when, to: f.at('g') })).toBe(true);
  expect(f.pageOf('d')).not.toBe(f.pageOf('e'));

  expect(
    f.store.get().definition.steps.find((x) => x.id === 'two')!.branches,
  ).toHaveLength(1);
});

it('finds answers that reach a screen behind a branch', () => {
  const f = open();
  const start = { answers: {}, context: {} };

  const direct = answersFor(f.store.get(), f.at('f'), {
    extensions: surveyExtensions,
    start,
  });

  expect(direct).toMatchObject({ a: 'Sample' });

  const skipped = answersFor(f.store.get(), f.at('d'), {
    extensions: surveyExtensions,
    start: {
      ...start,
      answers: { b: 'y' },
    },
  });

  expect(skipped?.['b']).not.toBe('y');
});

it('replaces only the edited range of a text', () => {
  expect(difference('Hello there', 'Hello you there')).toEqual({
    from: 6,
    to: 6,
    insert: 'you ',
  });

  const doc = fromText('First line\nSecond');

  expect(
    plainText(spliceDocument(doc, 6, { to: 10, insert: 'row' })),
  ).toContain('First row');

  expect(designOf(open().store.get(), open().screens()[0]!)).toBeUndefined();
});

it('reopens the last screen when another mode only knows the page', () => {
  const f = open();
  const screens = f.screens();
  const page = f.pageOf('b')!;

  const at = (last?: string, part?: 'action') =>
    screenAt(screens, f.store.get(), {
      selection: { type: 'page', page, ...(part && { part }) },
      last,
    }).key;

  expect(at()).toBe(screens[0]!.key);
  expect(at('b')).toBe('b');
  expect(at('b', 'action')).toBe('b');
  expect(at('f')).toBe(screens[0]!.key);
});

it('gives an uploaded picture to the screen it was chosen for', () => {
  const f = open();
  const image = { art: 'image', source: '/a.png' } as const;
  const edit = lateMediaEdit(f.store.get(), 'b', image)!;

  expect(edit.presentation?.theme.conversation?.questions).toMatchObject({
    b: image,
  });

  expect(removeScreen(f.s, f.at('e'))).toBe(true);
  expect(lateMediaEdit(f.store.get(), 'e', image)).toBeUndefined();

  expect(
    lateMediaEdit(f.store.get(), everywhere, image)?.presentation?.theme
      .conversation?.defaults,
  ).toMatchObject(image);
});

it('gives more room only to questions placed side by side', () => {
  const { plan } = open().at('a');
  const group = { id: 'g', kind: 'group', children: [] } as const;
  const nested = { id: 'h', kind: 'group', style: { columns: 2 } } as const;
  expect(screenWidth(plan)).toBe('reading');

  expect(screenWidth({ ...plan, group: { ...group, children: [] } })).toBe(
    'reading',
  );

  expect(
    screenWidth({ ...plan, group: { ...group, children: [nested] } }),
  ).toBe('wide');
});
