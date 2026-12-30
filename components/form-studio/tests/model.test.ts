import { it, expect } from 'vite-plus/test';

import {
  analyzeDefinition,
  evaluateProgress,
  surveyExtensions,
  type FlowDefinition,
} from '@kit/forms/model';

import {
  createAuthoringDraft,
  templates,
  lead,
  quote,
  vendor,
  instantiate,
  previewStudioFinalization,
  previewStudioDefinition,
  prepareStudioPublication,
  inspectStudioDefinition,
  inspectStudioFieldRemoval,
  planStudioPlacement,
  routeEdit,
  newPage,
  typeChange,
  field,
  reviewEdit,
  createStudioScenarios,
  inspectStudioRoutes,
  inspectStudioFieldDecisions,
  listStudioRuleOperands,
  createStudioRuleClause,
} from '../src/model';
const start = (definition = lead) =>
  createAuthoringDraft(instantiate(definition));

it('validates every portable template and gives copies new app identities', () => {
  expect(Object.keys(templates).length).toBeGreaterThanOrEqual(15);

  for (const d of Object.values(templates)) {
    const a = start(d),
      b = start(d);

    expect(a.capture().form.id).not.toBe(b.capture().form.id);
    expect(a.capture().definition).toEqual(b.capture().definition);
  }
});

it('round trips graph inspection without changing data or history', () => {
  const draft = start();
  const before = draft.capture();
  expect(inspectStudioRoutes(before.definition)[0]?.fallback).toBe('details');
  expect(inspectStudioDefinition(before.definition).steps).toHaveLength(2);
  expect(draft.capture()).toEqual(before);
  expect(draft.getSnapshot().canUndo).toBe(false);
});

it('rejects cycles, unknown outcomes and default route rewires', () => {
  expect(() => routeEdit(lead, 'details', 'brief')).toThrow();
  expect(() => routeEdit(lead, 'brief', 'brief')).toThrow();
  expect(() => routeEdit(lead, 'brief', { outcome: 'bad' })).toThrow();
  expect(() => routeEdit(lead, 'brief', 'details', -1)).toThrow();
});

it('edits branches and the same history as the document', () => {
  const draft = start();
  const before = draft.capture();

  expect(draft.apply(routeEdit(lead, 'brief', 'details', 0), 0).kind).toBe(
    'applied',
  );

  const next = draft.capture();

  expect(
    evaluateProgress(next.definition, { budget: '100.00' }).steps,
  ).toHaveLength(2);

  draft.undo();
  expect(draft.capture().definition).toEqual(before.definition);
  draft.redo();
  expect(draft.capture().definition).toEqual(next.definition);
});

it('preserves late edits during acknowledgement and pins publication', () => {
  const draft = start();
  const c = draft.capture();
  const publication = prepareStudioPublication(c, crypto.randomUUID());
  draft.apply([{ type: 'step.insert', step: newPage() }], 0);
  expect(draft.apply([], 0).kind).toBe('stale');
  expect(draft.acknowledge(c, { ...c.form, version: 2 })).toBe(true);
  expect(draft.getSnapshot().dirty).toBe(true);
  expect(publication.definition).toEqual(c.definition);
  expect(draft.capture().definition.steps).toHaveLength(3);
  expect(draft.acknowledge(c, { ...c.form, version: 2 })).toBe(false);
});

it('rejects stale remote and never adopts another form', () => {
  const draft = start();
  const c = draft.capture();

  expect(
    draft.reconcile(
      {
        definition: vendor,
        published: null,
        editable: { id: 'other', version: 9 },
      },
      'use-remote',
      0,
    ).kind,
  ).toBe('stale');

  expect(draft.capture()).toEqual(c);
});

it('compares implicit fallthrough before insertion', () => {
  const r = reviewEdit(
    lead,
    [{ type: 'step.insert', step: newPage('middle'), before: 'details' }],
    surveyExtensions,
  );

  expect(r.ok && r.changes).toEqual([
    { stepId: 'brief', before: 'details', after: 'middle' },
  ]);
});

it('preserves branch references across renames and refuses incompatible type changes', () => {
  const draft = start();
  const target = { stepId: 'brief', fieldId: 'budget' };
  expect(inspectStudioFieldRemoval(lead, target)).toHaveLength(1);

  expect(
    draft.apply(typeChange(lead, target, field('budget', 'New', 'boolean')), 0)
      .kind,
  ).toBe('invalid');

  const scenarios = createStudioScenarios({ definition: lead });
  scenarios.setAnswer(['budget'], '1200.00');
  draft.apply([{ type: 'field.rename', target, id: 'price' }], 0);
  const state = draft.getSnapshot();
  scenarios.updateDefinition(state.definition, state.identityChanges);
  expect(scenarios.getSnapshot().scenarios[0]?.answers.price).toBe('1200.00');

  expect(state.definition.steps[0]?.branches?.[0]?.when).toMatchObject({
    field: 'price',
  });
});

it('plans safe layout changes and protects repeated scope', () => {
  const draft = start();
  const address = { stepId: 'brief', fieldId: 'email' };

  const plan = planStudioPlacement(
    lead,
    { kind: 'existing', address },
    { stepId: 'brief', before: 'name' },
  );

  expect(plan.kind).toBe('ready');
  if (plan.kind !== 'ready') return;
  draft.apply(plan.commands, 0);

  expect(draft.capture().definition.steps[0]?.layout?.[2]).toEqual({
    type: 'field',
    field: 'email',
  });

  expect(
    planStudioPlacement(
      vendor,
      {
        kind: 'existing',
        address: { stepId: 'people', fieldId: 'name', groups: ['contacts'] },
      },
      { stepId: 'company' },
    ).kind,
  ).toBe('unavailable');
});

it('restricts operands to preceding values, uses the typed SDK operator and field decisions', () => {
  const ref = listStudioRuleOperands(vendor, {
    stepId: 'company',
    fieldId: 'tax',
  }).find((x) => x.reference.field === 'country')!;

  expect(createStudioRuleClause(ref, 'equals', 'other')).toEqual({
    field: 'country',
    equals: 'other',
  });

  expect(createStudioRuleClause(ref, 'equals', 'unknown')).toBeUndefined();
  const step = evaluateProgress(vendor, { country: 'other' }).steps[0]!;

  expect(
    inspectStudioFieldDecisions(vendor, step).find(
      (f) => f.label === 'Tax registration',
    ),
  ).toMatchObject({ visible: true, required: true });
});

it('keeps decimal replies exact and rejects invalid final totals', () => {
  const result = previewStudioDefinition(quote, {
    answers: { budget: '0.10', days: '3' },
  });

  expect(result.ok && result.value.progress.decimalCalculations?.total).toBe(
    '0.30',
  );

  expect(
    previewStudioFinalization(quote, {
      answers: { budget: '1.999', days: '3' },
    }).ok,
  ).toBe(false);
});

it('handles the definition limit and a full option list', () => {
  const d: FlowDefinition = {
    formatVersion: 2,
    steps: [
      {
        id: 'start',
        fields: Array.from({ length: 100 }, (_, i) => ({
          id: 'q' + i,
          label: 'Question ' + i,
          type: 'choice',
          options: Array.from({ length: 50 }, (_, j) => ({
            id: 'option' + j,
            label: 'Option ' + j,
          })),
        })),
      },
    ],
  };

  expect(analyzeDefinition(d).valid).toBe(true);
  expect(evaluateProgress(d, {}).steps[0]?.fieldIds).toHaveLength(100);

  expect(
    start(d).apply(
      [
        {
          type: 'field.insert',
          into: { stepId: 'start' },
          field: field('extra', 'Too many'),
        },
      ],
      0,
    ).kind,
  ).toBe('invalid');
});
