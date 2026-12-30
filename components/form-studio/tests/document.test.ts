import { expect, it } from 'vite-plus/test';

import { fromText } from '@kit/editor/model';
import {
  blockStyle,
  columnWeights,
  devicePaint,
  flattenBlocks,
  normalizeColumns,
  surveyExtensions,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import { run } from '../src/block-actions';
import { synchronizeSections } from '../src/linked';
import {
  createStudioDocument,
  workshop,
  workshopDesign,
  vendor,
  createAuthoringDraft,
  instantiate,
  tools,
  type StudioDocument,
  type Studio,
  type Presentation,
} from '../src/model';
import { structureOf } from '../src/plan';
import { createStudioStore } from '../src/store';
import { createStudio } from '../src/studio';
import { documentPage, impossibleVisibility } from '../src/studio-document';
import { studio } from './harness';

function session(
  doc: StudioDocument,
  report: (message: string) => void = () => {},
): Studio {
  const draft = createAuthoringDraft(instantiate(doc.definition));

  const store = createStudioStore({
    draft,
    presentation: doc.presentation,
    extensions: surveyExtensions,
  });

  // Every read projects the store, as a fresh render would.
  return new Proxy({} as Studio, {
    get: (_, key) =>
      createStudio(store, store.get(), {
        draft,
        extensions: surveyExtensions,
        tools: tools(),
        samples: {},
        edit() {},
        logic() {},
        report,
      })[key as keyof Studio],
  });
}

it('copies every workshop layer and responsive style while isolating question identities', () => {
  const presentation = structuredClone(workshopDesign);

  presentation.theme.conversation = {
    questions: { name: { title: 'Your name' } },
  };

  const source = presentation.layouts!.session!;
  const title = flattenBlocks(source).find((n) => n.id === 'title')!;
  title.rich = fromText('Landscape in watercolor');
  title.tablet = { padding: 3 };

  presentation.appearance['["name"]'] = {
    label: { size: 17 },
    skin: { focus: { line: 2 } },
  };

  const studio = session(createStudioDocument(workshop, presentation));

  expect(
    studio.apply([
      { type: 'step.copy', stepId: 'session', newStepId: 'second' },
    ]),
  ).toBe(true);

  const next = studio.presentation.layouts!.second!;

  expect(
    studio.presentation.theme.conversation?.questions?.name_copy?.title,
  ).toBe('Your name');

  expect(next).not.toBe(source);
  // The copy is written with the columns that saved bare questions sit in.
  const copied = normalizeColumns(source);
  expect(flattenBlocks(copied)).toHaveLength(12);
  expect(flattenBlocks(next)).toHaveLength(12);

  expect(flattenBlocks(next).filter((n) => !n.field)).toMatchObject(
    flattenBlocks(copied)
      .filter((n) => !n.field)
      .map(({ children, ...rest }) => rest),
  );

  expect(
    flattenBlocks(next).flatMap((n) => (n.field ? [n.field] : [])),
  ).toEqual(['name_copy', 'email_copy', 'sessionTime_copy']);

  expect(studio.presentation.appearance['["name_copy"]']).toEqual(
    presentation.appearance['["name"]'],
  );

  expect(studio.presentation.layouts!.session).toEqual(source);
});

it('renames nested appearance paths and option skins and follows semantic condition changes', () => {
  const presentation: Presentation = {
    theme: { conversation: { questions: { country: { title: 'Country' } } } },
    appearance: {
      '["country"]': { choices: { other: { selected: { fill: '#443322' } } } },
      '["contacts","name"]': { description: 'Notify me' },
    },
    layouts: {
      company: [
        {
          kind: 'slot',
          field: 'country',
          id: 'location',
          style: { padding: 12 },
        },
      ],
    },
  };

  const studio = session({ definition: vendor, presentation });
  const target = { fieldId: 'country', stepId: 'company' };

  expect(
    studio.apply([
      { type: 'option.rename', target, optionId: 'other', id: 'abroad' },
      { type: 'field.rename', target, id: 'region' },
      {
        type: 'field.rename',
        target: { stepId: 'people', fieldId: 'contacts' },
        id: 'members',
      },
    ]),
  ).toBe(true);

  expect(studio.presentation.theme.conversation?.questions).toEqual({
    region: { title: 'Country' },
  });

  expect(studio.presentation.appearance['["country"]']).toBeUndefined();

  expect(
    studio.presentation.appearance['["region"]']?.choices?.abroad?.selected
      ?.fill,
  ).toEqual('#443322');

  expect(
    studio.presentation.appearance['["members","name"]']?.description,
  ).toBe('Notify me');

  expect(
    documentPage(studio.step, studio.presentation).byId.get('location'),
  ).toMatchObject({
    field: 'region',
    style: { padding: 12 },
  });

  expect(studio.step.fields[2]).toMatchObject({
    visibleWhen: { field: 'region', equals: 'abroad' },
  });
});

it('rewrites references between copied questions and leaves the others alone', () => {
  const s = studio(vendor);
  const on = 'company';

  const refs = ['Location', 'Tax registration'].map((l) => ({
    page: on,
    id: s.id(l),
  }));

  const tax = refs[1]!;
  s.run(s.edit.duplicate(refs));
  const fields = s.page(on).step.fields;

  const copies = fields.filter(
    (f) => !['company', 'country', 'tax'].includes(f.id),
  );

  const country = copies.find((f) => f.label === 'Location')!;

  expect(copies.find((f) => f.label === 'Tax registration')).toMatchObject({
    visibleWhen: { field: country.id },
    requiredWhen: { field: country.id },
  });

  const known = new Set(fields.map((f) => f.id));
  s.run(s.edit.duplicate([tax]));

  expect(s.page(on).step.fields.find((f) => !known.has(f.id))).toMatchObject({
    visibleWhen: { field: 'country' },
  });
});

it('moves a whole section without changing IDs and rejects stale destinations and broken rules', () => {
  const section = {
    kind: 'group' as const,
    id: 'area',
    mobile: { gap: 9 },
    children: [
      { kind: 'slot' as const, id: 'country', field: 'country' },
      { kind: 'slot' as const, id: 'tax', field: 'tax' },
    ],
  };

  const s = studio(vendor, {
    theme: {},
    appearance: {},
    layouts: { company: [section] },
  });

  const original = structuredClone(s.doc());
  const area = [{ page: 'company', id: 'area' }];
  const people = { page: 'people', parent: null };

  const alone = s.edit.move([{ page: 'company', id: 'country' }], people);
  expect(alone.ok).toBe(false);
  expect(s.edit.move(area, { ...people, before: 'missing' }).ok).toBe(false);

  const plan = s.edit.move(area, people);
  if (!plan.ok) throw Error(plan.reason);
  const stale = { version: s.store.get().version + 1 };
  expect(s.store.commit(plan.edit, stale).ok).toBe(false);
  expect(s.doc()).toEqual(original);

  s.run(plan);
  expect(s.page('people').byId.get('area')).toEqual(section);
  expect(s.page('company').step.fields).toHaveLength(1);
  expect(s.store.undo()).toBe(true);
  expect(s.doc()).toEqual(original);
});

it('breaks a page through nested sections and keeps the design on both sides', () => {
  const s = studio(workshop, workshopDesign);
  const design = s.page().byId.get('opening')!.style!;
  s.run(s.edit.splitPage({ page: 'session', id: s.id('details') }));
  const [first, second] = s.store.get().definition.steps;
  const [title, rest] = [s.page(first!.id).roots, s.page(second!.id).roots];
  expect(s.show(first!.id)).toBe('{{Landscape in watercolor}}');

  expect(s.show(second!.id)).toMatch(
    /^\[A two-hour .* \| image\], \[\?Your name/,
  );

  expect(title[0]!.style?.fill).toBe(design.fill);
  expect(rest[0]!.style).toMatchObject({ fill: design.fill, columns: 2 });
  expect(rest[0]!.id).not.toBe(title[0]!.id);
  expect(first!.fields).toEqual([]);

  expect(second!.fields.map((f) => f.id)).toEqual([
    'name',
    'email',
    'sessionTime',
  ]);
});

it('dissolves a plain row cut by a page break, and undo restores it exactly', () => {
  const s = studio(workshop, workshopDesign);
  const before = structuredClone(s.doc());
  s.run(s.edit.splitPage({ page: 'session', id: 'email' }));
  const [first, second] = s.store.get().definition.steps;
  expect(first!.fields.map((f) => f.id)).toEqual(['name']);
  expect(second!.fields.map((f) => f.id)).toEqual(['email', 'sessionTime']);
  expect(s.page(first!.id).roots.at(-1)).toMatchObject({ field: 'name' });
  expect(s.page(second!.id).roots[0]).toMatchObject({ field: 'email' });

  // One undo brings back the row, its columns and both IDs.
  expect(s.store.undo()).toBe(true);
  expect(s.doc()).toEqual(before);
  expect(s.show()).toContain('[?Your name | ?Email address]');
});

it('cascades device styles and resets child spans when narrow columns stack', () => {
  const v = {
    kind: 'slot' as const,
    id: 'picture',
    style: { span: 3, start: 2, x: 8 },
    tablet: { x: 6 },
    mobile: { source: '/portrait.png', hidden: true },
  };

  expect(blockStyle(v, 'mobile')).toMatchObject({
    x: 6,
    span: 1,
    start: 0,
    source: '/portrait.png',
    hidden: true,
  });

  expect(columnWeights({ columns: 4, tracks: [1, 4, 2, 1] })).toEqual([
    1, 4, 2, 1,
  ]);

  expect(
    devicePaint(
      { color: '#000000', tablet: { size: 16 }, mobile: { size: 14 } },
      'mobile',
    ),
  ).toEqual({ color: '#000000', size: 14 });
});

it('keeps a blank nested line, then turns it into a paragraph with the same style and ID', () => {
  const s = studio(workshop, workshopDesign);
  const line = 'A two-hour studio class. All materials included.';
  s.run(s.edit.split(s.at(line, line.length)));
  const id = s.caret().id;
  const last = () => s.page().byId.get('copy')!.children!.at(-1);
  expect(last()).toMatchObject({ kind: 'spacer', id, style: { size: 14 } });

  const rich = fromText('Bring a sketchbook.');
  s.run(s.edit.write([{ page: 'session', id, type: 'paragraph', rich }]));

  expect(last()).toMatchObject({ kind: 'slot', id, style: { size: 14 } });
  expect(s.page().byId.get('art')?.mobile?.height).toBe(96);

  // Removing the line above leaves this one and its text alone.
  s.run(s.edit.remove([{ page: 'session', id: 'details' }]));
  expect(s.show()).toContain('Landscape in watercolor, Bring a sketchbook.');
  expect(last()).toMatchObject({ id, style: { size: 14 } });
});

it('synchronizes linked nested styles without sharing references or answer ids', () => {
  const s = studio(workshop, workshopDesign);
  s.run(s.edit.link({ page: 'session', id: 'attendee' }));
  const before = createStudioDocument(s.doc().definition, s.doc().presentation);
  const after = structuredClone(before);

  const questions = (tree: Block[]) =>
    tree
      .filter((n) => n.component)
      .map((n) => flattenBlocks([n]).filter((b) => b.field));

  const pair = questions(after.presentation.layouts!.session!);
  expect(pair.map((copy) => copy.length)).toEqual([2, 2]);
  pair[1]![0]!.mobile = { padding: 16 };

  const synced = synchronizeSections(before, after, {
    extensions: surveyExtensions,
  });

  if ('error' in synced) throw Error(synced.error);
  const [one, two] = questions(synced.presentation.layouts!.session!);
  expect(one![0]!.mobile).toEqual({ padding: 16 });
  expect(two![0]!.mobile).toEqual({ padding: 16 });
  expect(one![0]!.mobile).not.toBe(two![0]!.mobile);
  expect(one![0]!.field).toBeTruthy();
  expect(two![0]!.field).toBeTruthy();
  expect(one![0]!.field).not.toBe(two![0]!.field);
  expect(pair[0]![0]!.mobile).toBeUndefined();
});

it('allows insertions beside a locked section and blocks edits inside it', () => {
  const before = structuredClone(
    createStudioDocument(workshop, workshopDesign),
  );

  before.presentation.layouts!.session!.find(
    (n) => n.id === 'attendee',
  )!.locked = true;

  const after = structuredClone(before);

  after.presentation.layouts!.session!.unshift({
    kind: 'divider',
    id: 'divider',
  });

  expect(
    synchronizeSections(before, after, { extensions: surveyExtensions }),
  ).not.toHaveProperty('error');

  const edited = structuredClone(after);

  edited.presentation.layouts!.session!.find(
    (n) => n.id === 'attendee',
  )!.children![0]!.name = 'Oops';

  expect(
    synchronizeSections(before, edited, { extensions: surveyExtensions }),
  ).toHaveProperty('error');
});

it('flags impossible visibility rules without conflating alternatives or context', () => {
  const fields = new Map(workshop.steps[0]!.fields.map((f) => [f.id, f]));
  const a = { field: 'name', equals: 'Ana' };
  const b = { field: 'name', equals: 'Bea' };
  const conflict = { op: 'all' as const, conditions: [a, b] };
  expect(impossibleVisibility(conflict, fields)).toBe(true);

  expect(
    impossibleVisibility({ op: 'any', conditions: [conflict, b] }, fields),
  ).toBe(false);

  expect(
    impossibleVisibility(
      { op: 'all', conditions: [a, { ...b, source: 'context' }] },
      fields,
    ),
  ).toBe(false);

  expect(
    impossibleVisibility(
      { op: 'all', conditions: [a, { op: 'not', condition: a }] },
      fields,
    ),
  ).toBe(true);
});

it('says which rule a question pasted in Design had to leave behind', () => {
  const said: string[] = [];
  const presentation = { theme: {}, appearance: {} };
  const from = session({ definition: vendor, presentation });
  const page = vendor.steps[0]!.id;
  const tax = vendor.steps[0]!.fields.find((f) => f.label.startsWith('Tax'))!;

  const block = documentPage(vendor.steps[0]!, presentation).all.find(
    (b) => b.field === tax.id,
  )!;

  const copied = structureOf(from).copy({
    type: 'blocks',
    blocks: [{ page, id: block.id }],
  })!;

  const into = session({ definition: workshop, presentation }, (message) =>
    said.push(message),
  );

  // As if it came from another form.
  const foreign = { ...copied, origin: 'another-form' };

  const done = run(into, (x) =>
    x.insert(foreign, { page: into.step.id, parent: null }),
  );

  expect(done).toBe(true);
  expect(said.at(-1)).toMatch(/^Left out: .+\. Undo/);
});
