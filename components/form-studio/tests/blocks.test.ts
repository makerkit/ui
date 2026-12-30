import { it, expect } from 'vite-plus/test';

import {
  bindBlocks,
  blockStyle,
  projectedBlocks,
  flattenBlocks,
  imageSource,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import {
  convertQuestion,
  tools,
  workshopDesign,
  workshop,
  studioLayoutOf,
} from '../src/model';
import { parseLines } from '../src/questionnaire';

const original = workshopDesign.layouts!.session!;
const [intro, attendee, time] = original as [Block, Block, Block];

it('pairs fields, resolves projected visibility and never duplicates controls', () => {
  const next = [
    intro,
    { ...attendee, children: [...attendee.children!, time] },
  ];

  const layout = studioLayoutOf(workshop.steps[0]!);

  const reduced = layout.filter(
    (n) => n.type !== 'field' || n.field !== 'email',
  );

  const { roots, index } = bindBlocks(reduced, [
    ...next,
    { ...time, id: 'repeat' },
  ]);

  expect(
    flattenBlocks(roots)
      .filter((n) => n.field)
      .map((n) => n.field),
  ).toEqual(['name', 'sessionTime']);

  expect([...index.values()]).toEqual([0, 1, 2, 3]);
});

it('recovers new fields, ignores obsolete references and preserves semantic order', () => {
  const layout = studioLayoutOf(workshop.steps[0]!);

  const changed = [
    ...layout.slice(0, 2),
    { type: 'field' as const, field: 'extra' },
    ...layout.slice(2).reverse(),
  ];

  const { roots } = bindBlocks(changed, original);

  expect(
    flattenBlocks(roots).flatMap((n) => (n.field ? [n.field] : [])),
  ).toEqual(['extra', 'sessionTime', 'email', 'name']);
});

it('restricts authored media URLs to local paths and HTTPS', () => {
  expect(imageSource('/images/a.webp')).toBe('/images/a.webp');

  expect(imageSource('https://example.com/a.png')).toBe(
    'https://example.com/a.png',
  );

  for (const value of [
    '//example.org/test',
    'javascript:void(0)',
    'data:text/plain,test',
    'https://user@example.com/a',
    '/\\other.test',
    'http://insecure.test',
  ])
    expect(imageSource(value)).toBeUndefined();
});

it('pastes headings, copy and typed questions in semantic order', () => {
  const lines = parseLines(
    '# Apply now\nAbout the job\nEmail: Work address\nWhy here?\n[ ] Portfolio\n/rating Score',
    tools(),
  );

  expect(
    lines.map((x) =>
      x.kind === 'field' ? [x.field.type, x.field.label] : [x.kind, x.text],
    ),
  ).toEqual([
    ['heading', 'Apply now'],
    ['paragraph', 'About the job'],
    ['email', 'Work address'],
    ['text', 'Why here?'],
    ['text', 'Portfolio'],
    ['rating', 'Score'],
  ]);

  expect(
    new Set(lines.flatMap((x) => (x.kind === 'field' ? [x.field.id] : [])))
      .size,
  ).toBe(4);
});

it('inherits linked design settings through tablet and stacks mobile columns unless overridden', () => {
  const shared = {
    hero: { style: { columns: 3, gap: 16 }, tablet: { columns: 2, gap: 10 } },
  };

  const node: Block = {
    id: 'intro',
    kind: 'group',
    token: 'hero',
    style: { gap: 24 },
    tablet: { radius: 4 },
  };

  expect(blockStyle(node, 'desktop', shared)).toEqual({ columns: 3, gap: 24 });

  expect(blockStyle(node, 'tablet', shared)).toEqual({
    columns: 2,
    gap: 10,
    radius: 4,
  });

  expect(blockStyle(node, 'mobile', shared)).toMatchObject({
    columns: 1,
    gap: 10,
    radius: 4,
  });

  expect(
    blockStyle({ ...node, mobile: { columns: 2 } }, 'mobile', shared).columns,
  ).toBe(2);
});

it('projects just the visible conversation screen without moving a text style to the wrong slot', () => {
  const layout = studioLayoutOf(workshop.steps[0]!);

  const active = projectedBlocks(
    layout,
    original,
    [{ type: 'field', field: { id: 'email' } }],
    true,
  );

  expect(active.roots).toHaveLength(1);
  expect(active.roots[0]?.style?.columns).toBe(1);

  expect(flattenBlocks(active.roots).map((n) => n.id)).toEqual([
    attendee.id,
    'column:email',
    'email',
  ]);

  expect(active.index.get('email')).toBe(0);
});

it('keeps rich formatting and checkbox groups in a pasted questionnaire', () => {
  const lines = parseLines(
    '## Intro\n**Materials** for you\n1. Which colors? *\n- [ ] Blue\n- [ ] Green\nEmail: Contact',
    tools(),
  );

  expect(lines).toHaveLength(4);
  expect(lines[0]).toMatchObject({ kind: 'heading', text: 'Intro' });

  expect(lines[1]).toMatchObject({
    kind: 'paragraph',
    text: 'Materials for you',
    rich: { version: 1 },
  });

  expect(lines[2]).toMatchObject({
    kind: 'field',
    field: {
      type: 'multi_choice',
      label: 'Which colors?',
      required: true,
      options: [{ label: 'Blue' }, { label: 'Green' }],
    },
  });

  expect(lines[3]).toMatchObject({
    kind: 'field',
    field: { type: 'email', label: 'Contact' },
  });
});

it('keeps choice identities, validation and visibility on compatible changes', () => {
  const field = {
    type: 'choice',
    label: 'Travel',
    id: 'transport',
    required: true,
    visibleWhen: { field: 'travel', op: 'present' },
    options: [
      { id: 'rail', label: 'Train' },
      { id: 'road', label: 'Bus' },
    ],
  } as const;

  const find = (name: string) => tools().find((t) => t.command === name)!;

  expect(convertQuestion(field, find('multiple'))).toEqual({
    ...field,
    type: 'multi_choice',
  });

  expect(convertQuestion(field, find('email'))).toBeUndefined();
});
