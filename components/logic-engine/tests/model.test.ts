import { expect, it } from 'vite-plus/test';

import { defineFilters } from '@kit/filters/model';

import {
  compileLogic,
  validateLogic,
  type LogicDefinition,
  type LogicRule,
} from '../src/model';

const catalog = {
  fields: defineFilters<{ seats: number; active: boolean }>([
    { id: 'seats', label: 'Seats', type: 'number', operators: ['gte'] },
    { id: 'active', label: 'Active', type: 'boolean' },
  ]),
  outcomes: ['review', 'accept', 'reject'].map((value) => ({
    value,
    label: value,
  })),
};

const clock = { now: new Date('2026-01-01T00:00:00Z') };

const rule: LogicRule = {
  id: 'first',
  name: 'Large or active',
  enabled: true,
  outcome: 'review',
  when: {
    match: 'any',
    rules: [
      { field: 'seats', operator: 'gte', values: ['100'] },
      {
        match: 'all',
        rules: [{ field: 'active', operator: 'true', values: [] }],
      },
    ],
  },
};

const second = { ...rule, id: 'second', outcome: 'accept' };

const definition: LogicDefinition = {
  version: 1,
  rules: [rule, second],
  fallback: 'reject',
};

const decide = (rules: LogicRule[]) =>
  compileLogic({ ...definition, rules }, catalog, clock);

it('explains priority, nested groups, overlap and fallback', () => {
  const run = decide(definition.rules);

  expect(run({ seats: 100, active: false })).toEqual({
    ruleId: 'first',
    outcome: 'review',
    trace: [
      { id: 'first', status: 'selected' },
      { id: 'second', status: 'overlap' },
    ],
  });

  expect(run({ seats: 1, active: true }).outcome).toBe('review');

  expect(run({ seats: 99, active: false })).toMatchObject({
    ruleId: null,
    outcome: 'reject',
    trace: [{ status: 'miss' }, { status: 'miss' }],
  });

  expect(decide([])({ seats: 100, active: true })).toEqual({
    ruleId: null,
    outcome: 'reject',
    trace: [],
  });
});

it('honors paused rules and reordering without mutating the original', () => {
  const lead = { seats: 1, active: true };

  expect(decide([{ ...rule, enabled: false }, second])(lead)).toMatchObject({
    ruleId: 'second',
    trace: [{ status: 'disabled' }, { status: 'selected' }],
  });

  expect(decide([second, rule])(lead).outcome).toBe('accept');
  expect(decide(definition.rules)(lead).outcome).toBe('review');
});

it('rejects malformed, incomplete, denied and ambiguous definitions before evaluation', () => {
  for (const patch of [
    { version: 2 },
    { action: 'send' },
    { fallback: 'unknown' },
    { rules: [rule, rule] },
    { rules: [{ ...rule, enabled: false, outcome: 'unknown' }] },
    { rules: [{ ...rule, when: { match: 'all', rules: [] } }] },
    {
      rules: Array.from({ length: 51 }, (_, i) => ({ ...rule, id: String(i) })),
    },
  ]) {
    expect(() => validateLogic({ ...definition, ...patch }, catalog)).toThrow();
  }

  expect(() => validateLogic(definition, { ...catalog, fields: [] })).toThrow();

  expect(() =>
    validateLogic(definition, {
      ...catalog,
      outcomes: catalog.outcomes.concat(catalog.outcomes),
    }),
  ).toThrow();
});
