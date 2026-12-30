import { expect, it } from 'vite-plus/test';

import {
  analyzeDefinition,
  surveyExtensions,
  type Condition,
  type FlowDefinition,
} from '@kit/forms/model';

import {
  changeNames,
  endingName,
  sayMisplaced,
  sayWarning,
} from '../src/diagnostics';
import { describe, field, title } from '../src/model';
import type { StudioDocument } from '../src/studio-document';

const budget = field('budget', 'Your budget');
const plan = field('plan', 'Your plan');

const form = {
  formatVersion: 2,
  steps: [
    { id: 'page_1', fields: [budget] },
    {
      id: 'page_2',
      layout: [
        { type: 'heading', text: 'Details for {{budget}}' },
        { type: 'field', field: 'plan' },
      ],
      fields: [plan],
    },
    {
      id: 'page_3',
      layout: [{ type: 'paragraph', text: 'Nearly done' }],
      fields: [],
    },
  ],
  outcomes: [{ id: 'end_1', label: 'See you soon' }],
} as unknown as FlowDefinition;

const doc = (conversation?: object, label?: string) =>
  ({
    definition: label ? { ...form, outcomes: [{ id: 'end_1', label }] } : form,
    presentation: { theme: { conversation }, appearance: {}, layouts: {} },
  }) as StudioDocument;

it('names pages by their heading or first question, never an ID', () => {
  expect(form.steps.map((step) => title(step, form))).toEqual([
    'Your budget',
    'Details for Your budget',
    'Untitled page',
  ]);
});

it('says what is wrong without codes or paths', () => {
  const report = analyzeDefinition(form);
  expect(report.issues).toEqual([]);
  const said = report.warnings.map((w) => sayWarning(doc(), w));

  expect(said).toContain(
    'Nobody reaches the ending “See you soon” yet. Lead a branch to it.',
  );

  expect(said.join()).not.toMatch(/_|end_1|page_\d/);
});

it('reads a negated rule as an author would say it', () => {
  const not = (condition: object) =>
    describe(form, { op: 'not', condition } as unknown as Condition);

  expect(not({ field: 'budget', equals: 'High' })).toBe(
    'Your budget is not High',
  );

  expect(not({ field: 'budget', op: 'present' })).toBe(
    'Your budget is not answered',
  );

  expect(not({ field: 'budget', op: 'lt', value: '10' })).toBe(
    'Your budget ≥ 10',
  );
});

it('compares versions by name', () => {
  const name = changeNames(doc().presentation, form);
  expect(name('field', 'plan')).toBe('Question “Your plan”');
  expect(name('step', 'page_1')).toBe('Page “Your budget”');
  expect(name('outcome', 'end_1')).toBe('Ending “See you soon”');
  expect(name('definition', null)).toBe('Form');
});

it('calls the plain ending what respondents see', () => {
  expect(endingName(doc(), undefined)).toBe('Thank you');

  expect(endingName(doc({ ending: { title: 'All done' } }), undefined)).toBe(
    'All done',
  );

  expect(endingName(doc(), 'end_1')).toBe('See you soon');
});

it('calls a new ending by its title until it has a name of its own', () => {
  const titled = { outcomes: { end_1: { title: 'Bye for now' } } };
  const plain = { ending: { title: 'All done' } };
  expect(endingName(doc(titled, 'New ending'), 'end_1')).toBe('Bye for now');
  expect(endingName(doc(plain, 'New ending'), 'end_1')).toBe('New ending');
  expect(endingName(doc(titled), 'end_1')).toBe('See you soon');

  const { definition, presentation } = doc(titled, 'New ending');

  expect(changeNames(presentation, definition)('outcome', 'end_1')).toBe(
    'Ending “Bye for now”',
  );

  const [warning] = analyzeDefinition(definition).warnings;

  expect(sayWarning(doc(titled, 'New ending'), warning!)).toContain(
    '“Bye for now”',
  );
});

it('reports a saved form that shows a question before the one it depends on', () => {
  const doc = (order: string[]) =>
    ({
      definition: {
        formatVersion: 2,
        steps: [
          {
            id: 'p',
            layout: order.map((id) => ({ type: 'field', field: id })),
            fields: [
              field('a', 'A'),
              { ...field('b', 'B'), visibleWhen: { field: 'a', equals: 'x' } },
            ],
          },
        ],
      },
      presentation: { theme: {}, appearance: {} },
    }) as never;

  expect(sayMisplaced(doc(['a', 'b']), surveyExtensions)).toBeUndefined();

  expect(sayMisplaced(doc(['b', 'a']), surveyExtensions)?.text).toBe(
    '“A” has to come before “B”, which uses it.',
  );
});
