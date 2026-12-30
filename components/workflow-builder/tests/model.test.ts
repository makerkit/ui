import { it, expect } from 'vite-plus/test';

import {
  applyCommand,
  stepCreationProblem,
  StepCreationError,
  advance,
  history,
  arrange,
  compareDrafts,
  connectionProblem,
  createStep,
  indexSteps,
  dependencies,
  instantiate,
  mapFields,
  migrateWorkflow,
  parseWorkflow,
  reference,
  references,
  textTokens,
  validateWorkflow,
  variableResolver,
  type Mappings,
  type Step,
  type StepCreationPolicy,
  type TransitionPolicy,
  type Workflow,
} from '@kit/workflow-builder/model';

import {
  booking,
  catalog,
  crm,
  draft,
  evaluate,
  fromResource,
  large,
  operations,
  predicate,
  purchase,
  resource,
  sample,
  simulate,
  support,
  targets,
  templates,
  vendor,
} from '../../../previews/workflow-builder/domain';
import { approvalFixture } from './approval';

it('requires a final fallback even for an approval with one connected output', () => {
  const invalid = approvalFixture(false);
  const valid = approvalFixture(true);

  expect(validateWorkflow(invalid.workflow, invalid.steps)).toEqual([
    expect.objectContaining({
      node: 'review',
      message: expect.stringContaining('fallback'),
    }),
  ]);

  expect(validateWorkflow(valid.workflow, valid.steps)).toEqual([]);
});

const original = draft(crm);
const fresh = () => crypto.randomUUID();

const problems = (w: Workflow) =>
  validateWorkflow(w, catalog)
    .map((p) => p.message)
    .join(' ');

const spec = (id: string) => catalog.find((s) => s.type === id)!;

it('applies creation policy before allocating copies, preserving existing drafts and exact versions', () => {
  const [first, second] = original.definition.nodes;
  if (!first || !second) throw Error('Expected at least two steps');
  const edge = original.definition.edges[0]!;
  const ids = [first.id, second.id];
  const before = structuredClone(original);
  let allocated = 0;

  const copy = {
    kind: 'duplicate' as const,
    ids,
    fresh: () => String(++allocated),
  };

  const policy: StepCreationPolicy = ({ operation, steps }, definition) => {
    expect(definition).toBe(original.definition);

    expect(steps).toEqual(
      [first, second].map(({ type, version }) => ({ type, version })),
    );

    return 'Cannot ' + operation;
  };

  expect(() => applyCommand(original, catalog, copy, policy)).toThrow(
    'Cannot duplicate',
  );

  expect(() =>
    applyCommand(original, catalog, { ...copy, from: original }, policy),
  ).toThrow('Cannot paste');

  expect(allocated).toBe(0);
  const node = { ...second, id: 'new' };

  expect(() =>
    applyCommand(
      original,
      catalog,
      {
        kind: 'add',
        node,
        position: { x: 0, y: 0 },
        after: { ...edge, target: node.id },
      },
      ({ source, output }) => 'Blocked ' + source + '/' + output,
    ),
  ).toThrow('Blocked ' + edge.source + '/' + edge.output);

  expect(() =>
    applyCommand(
      original,
      catalog,
      {
        kind: 'insert',
        node,
        edge: edge.id,
        newId: 'path',
      },
      (request) => (request.edge === edge.id ? 'Route locked' : undefined),
    ),
  ).toThrow('Route locked');

  expect(() =>
    applyCommand(original, catalog, copy, () => {
      throw Error('private');
    }),
  ).toThrow(StepCreationError);

  expect(
    stepCreationProblem(
      original.definition,
      { operation: 'add', steps: [node] },
      () => '',
    ),
  ).toBe('Step creation unavailable');

  expect(original).toEqual(before);

  const edit = applyCommand(
    original,
    catalog,
    { kind: 'edit', node: { ...first, name: 'Rename' } },
    () => 'No new steps',
  );

  expect(edit.definition.nodes[0]?.name).toBe('Rename');
});

it('resolves saved steps by version and upgrades only on explicit migration', () => {
  const v1 = spec('form');

  const v2 = {
    ...v1,
    version: 2,
    ports: () => ({ inputs: [], outputs: [{ id: 'other' }] }),
    fields: () => [],
    migrate: (old: Step) => ({ ...old.config, upgraded: true }),
  };

  for (const entries of [
    [...catalog, v2],
    [v2, ...catalog],
  ]) {
    expect(indexSteps(entries).forNew('form')).toBe(v2);
    expect(validateWorkflow(crm, entries)).toEqual([]);

    expect(variableResolver(crm, entries)('map-1')).toEqual(
      variableResolver(crm, catalog)('map-1'),
    );

    const first = crm.edges[0]!;
    expect(connectionProblem(crm, entries, first, first.id)).toBeUndefined();
    const migrated = migrateWorkflow(crm, entries);

    expect(migrated.nodes[0]).toMatchObject({
      version: 2,
      config: { upgraded: true },
    });

    expect(crm.nodes[0]!.version).toBe(1);

    expect(validateWorkflow(migrated, entries)).toContainEqual(
      expect.objectContaining({
        edge: first.id,
        message: 'Reconnect unavailable port',
      }),
    );
  }
});

it('separates creation defaults from saved and unknown versions and rejects ambiguity', () => {
  const v1 = { ...spec('form'), defaultForNew: true };
  const v2 = { ...spec('form'), version: 2 };
  const index = indexSteps([v2, v1]);
  expect(index.defaults).toEqual([v1]);
  expect(index.latest('form')).toBe(v2);
  expect(index.resolve(v2)).toBe(v2);
  expect(index.resolve({ type: 'form', version: 3 })).toBeUndefined();

  for (const entries of [
    [v1, v2, { ...v2 }],
    [v1, { ...v2, defaultForNew: true }],
  ]) {
    expect(indexSteps(entries).defaults).toEqual([]);

    expect(validateWorkflow(crm, entries)[0]?.message).toMatch(
      /Duplicate registration|one default/,
    );

    expect(migrateWorkflow(crm, entries)).toEqual(crm);
  }

  expect(indexSteps([v2, { ...v2 }]).resolve(v2)).toBeUndefined();
});

it('round trips all templates without canvas fields or identifiers from the original', () => {
  for (const w of templates) {
    const parsed = parseWorkflow(JSON.stringify(w));
    expect(parsed).toEqual(w);
    const copy = instantiate(w, fresh);
    expect(copy.definition.id).not.toBe(w.id);

    expect(
      copy.definition.nodes.some((n) => w.nodes.some((old) => old.id === n.id)),
    ).toBe(false);

    expect(problems(copy.definition)).toBe('');
    expect(evaluate(copy.definition, sample).events.length).toBeGreaterThan(1);
  }
});

it('fails closed on malformed, unsafe or future payloads', () => {
  for (const value of [
    { ...crm, schema: 2 },
    { ...crm, nodes: [null] },
    { ...crm, edges: [{}] },
    { ...crm, meta: { constructor: 'danger' } },
    { ...crm, nodes: [{ ...crm.nodes[0], config: [] }] },
    null,
  ])
    expect(() => parseWorkflow(JSON.stringify(value))).toThrow();
});

it('preserves unavailable nodes, versions and metadata across migrations and layout changes', () => {
  const w = structuredClone(crm);
  const first = w.nodes[0]!;
  first.meta = { custom: [true, 'preserve'] };
  first.type = 'plugin';
  first.config = { deep: { data: 1 } };
  expect(problems(w)).toContain('registration');
  const saved = migrateWorkflow(w, catalog);
  expect(saved).toEqual(w);

  const changed = migrateWorkflow(w, [
    ...catalog,
    {
      ...spec('form'),
      type: 'plugin',
      version: 2,
      migrate: (n) => ({ ...n.config, added: true }),
    },
  ]);

  expect(changed.nodes[0]).toMatchObject({
    version: 2,
    config: { added: true, deep: { data: 1 } },
    meta: first.meta,
  });

  expect(w.nodes[0]!.version).toBe(1);
});

it('inserts a step atomically retaining outcome, metadata and input identity', () => {
  const w = structuredClone(crm);
  w.edges[2]!.meta = { guard: 'tier' };
  const before = draft(w);

  const cmd = {
    kind: 'insert',
    node: createStep(spec('task'), 'new'),
    edge: 'e2',
    newId: 'via',
  } as const;

  const next = applyCommand(before, catalog, cmd);

  expect(next.definition.edges[2]).toMatchObject({
    target: 'new',
    output: 'yes',
    meta: { guard: 'tier' },
  });

  expect(next.definition.edges.at(-1)).toMatchObject({
    source: 'new',
    target: 'deal-3',
    input: 'in',
  });

  expect(problems(next.definition)).toBe('');

  expect(() =>
    applyCommand(before, catalog, {
      ...cmd,
      node: createStep(spec('condition'), 'bad'),
    }),
  ).toThrow();

  const undo = advance(advance(history(before), next), 'undo');
  expect(undo.present).toBe(before);
  expect(advance(undo, 'redo').present).toBe(next);
});

it('groups rapid edits, truncates redo and keeps layout independent of meaning', () => {
  const move = applyCommand(original, catalog, {
    kind: 'move',
    positions: { 'form-0': { x: 10, y: 37 } },
  });

  expect(move.definition).toBe(crm);

  expect(compareDrafts(original, move)).toEqual({
    changes: [],
    layoutChanged: true,
  });

  const rename = (name: string) =>
    applyCommand(move, catalog, {
      kind: 'edit',
      node: { ...crm.nodes[0]!, name },
    });

  const h = advance(
    advance(history(move), rename('A'), 'name'),
    rename('AB'),
    'name',
  );

  expect(h.past).toEqual([move]);
  expect(advance(advance(h, 'undo'), original).future).toEqual([]);
  expect(compareDrafts(original, h.present).changes).toContain('AB · name');
});

it('adds, reconnects and deletes links without inventing routes', () => {
  const add = applyCommand(original, catalog, {
    kind: 'add',
    node: createStep(spec('end'), 'end'),
    position: { x: 100, y: 100 },
  });

  const edge = {
    source: 'task-6',
    target: 'end',
    id: 'extra',
    output: 'out',
    input: 'in',
  };

  const linked = applyCommand(add, catalog, { kind: 'connect', edge });
  expect(problems(linked.definition)).toBe('');

  const moved = applyCommand(linked, catalog, {
    kind: 'reconnect',
    edge: { ...edge, source: 'notify-8' },
  });

  expect(moved.definition.edges.at(-1)?.id).toBe('extra');

  expect(() =>
    applyCommand(moved, catalog, { kind: 'connect', edge }),
  ).toThrow();

  expect(
    applyCommand(moved, catalog, { kind: 'delete', ids: ['end'] }).definition,
  ).toEqual(crm);
});

it('offers only guaranteed inputs, keeps renamed references and rewires internal copies', () => {
  const fields = variableResolver(crm, catalog);
  expect(fields('task-6').some((v) => v.id === 'dealId')).toBe(true);
  expect(fields('review-7').some((v) => v.id === 'dealId')).toBe(false);
  expect(dependencies(crm, 'form-0').map((n) => n.id)).toEqual(['map-1']);

  const copy = applyCommand(original, catalog, {
    kind: 'duplicate',
    ids: ['form-0', 'map-1'],
    fresh,
  });

  const [trigger, mapping] = copy.definition.nodes.slice(-2);

  expect(
    references(mapping!.config).every((r) => r.source === trigger!.id),
  ).toBe(true);

  expect(copy.definition.edges.at(-1)).toMatchObject({
    source: trigger!.id,
    target: mapping!.id,
  });

  expect(
    problems(
      applyCommand(original, catalog, { kind: 'delete', ids: ['form-0'] })
        .definition,
    ),
  ).toContain('unavailable input');
});

it('rejects cycles, joins, ambiguous fanout, bad ports, missing fallback and duplicate identities', () => {
  const w = structuredClone(crm);

  const edge = {
    id: 'back',
    source: 'task-6',
    target: 'condition-2',
    input: 'in',
    output: 'out',
  };

  expect(connectionProblem(w, catalog, edge)).toContain('Joins');
  w.edges.splice(1, 1);
  expect(connectionProblem(w, catalog, edge)).toContain('cycle');
  w.edges.push(edge, { ...edge, id: 'other' });
  expect(problems(w)).toMatch(/cycle/);
  expect(problems(w)).toContain('one route');
  w.nodes.push({ ...w.nodes[0]! });
  w.edges[0]!.output = 'lost';
  expect(problems(w)).toMatch(/unique step/);
  expect(problems(w)).toMatch(/port/);

  expect(
    problems({ ...crm, edges: crm.edges.filter((e) => e.output !== 'no') }),
  ).toContain('Connect No');
});

it('adapts multi-source transitions, supports cycles and flags permission changes', () => {
  const w = fromResource(resource);
  expect(w.edges).toHaveLength(7);
  expect(problems(w)).toBe('');

  expect(
    w.edges.find((e) => e.source === 'proposal' && e.target === 'qualified')
      ?.permission,
  ).toBe('update');

  const next = structuredClone(w);
  next.edges[0]!.permission = '';
  expect(problems(next)).toContain('permission');

  expect(compareDrafts(draft(w), draft(next)).changes.join()).toContain(
    'permission',
  );

  expect(problems({ ...next, mode: 'machine', initial: '' })).toContain(
    'initial',
  );

  expect(
    problems({ ...next, edges: next.edges.filter((e) => e.target !== 'won') }),
  ).toContain('reachable');
});

it('checks transition choices against the authorized route on the server', () => {
  const machine = fromResource(resource);
  const edge = machine.edges.find((link) => link.target === 'won')!;

  const policy: TransitionPolicy = ({ source, target }) =>
    source === 'proposal' && target === 'won'
      ? {
          permissions: [{ id: 'close', label: 'Close as manager' }],
          guards: [{ id: 'owner', label: 'Assigned to me' }],
          requireGuard: true,
        }
      : undefined;

  const check = (rules = policy) =>
    validateWorkflow(machine, catalog, [], undefined, rules)
      .filter((issue) => issue.edge === edge.id)
      .map((issue) => issue.message);

  expect(check()).toEqual(['Choose a transition guard']);
  edge.permission = 'Close as manager';
  edge.guard = 'deleted';

  expect(check()).toEqual([
    'Replace unavailable transition permission',
    'Replace unavailable transition guard',
  ]);

  edge.permission = 'close';
  edge.guard = 'owner';
  expect(check()).toEqual([]);

  expect(check(() => ({ permissions: [] }))).toContain(
    'Transition unavailable. Reconnect or disconnect it',
  );

  expect(
    check(() => {
      throw Error('No access');
    }),
  ).toContain('Transition unavailable. Reconnect or disconnect it');

  expect(validateWorkflow(machine, catalog)).toEqual([]);

  expect(
    connectionProblem(machine, catalog, edge, edge.id, policy, ['update']),
  ).toBe('Transition unavailable');

  expect(
    connectionProblem(machine, catalog, edge, edge.id, policy, ['close']),
  ).toBeUndefined();

  expect(
    validateWorkflow(machine, catalog, [], undefined, policy, ['update']),
  ).toContainEqual(
    expect.objectContaining({
      edge: edge.id,
      message: 'Transition unavailable. Reconnect or disconnect it',
    }),
  );
});

it('validates types, defaults, missing references, inline tokens and allowlisted operations', () => {
  const variables = variableResolver(crm, catalog)('map-1');
  const budget = variables.find((v) => v.id === 'budget')!;
  const mapping = structuredClone(crm.nodes[1]!.config.mapping) as Mappings;
  mapping.company = { value: reference(budget) };
  expect(mapFields(targets, variables, mapping).issues).toHaveLength(1);
  mapping.company = { value: 'north', transform: 'upper' };

  expect(
    mapFields(targets, variables, mapping, operations).result.company,
  ).toBe('NORTH');

  expect(mapFields(targets, variables, mapping).issues).toHaveLength(1);

  expect(
    mapFields([{ ...targets[0]!, fallback: 'New' }], variables, {}).result.name,
  ).toBe('New');

  expect(textTokens(['Budget ', reference(budget)], variables)).toBe(
    'Budget 7500',
  );

  expect(textTokens([reference(budget)], [])).toBe('[unavailable]');
});

it('drives outcomes from the serialized predicate and typed mapped data', () => {
  const w = structuredClone(crm);
  w.nodes[2]!.config = predicate('budget', '7501');
  expect(evaluate(w, sample).effects.at(-1)?.step.name).toBe('Notify reviewer');
  const m = w.nodes[1]!.config.mapping as Mappings;
  m.budget = { value: 8000 };
  expect(evaluate(w, sample).effects.at(-1)?.step.type).toBe('task');
  w.nodes[2]!.config = predicate('missing');
  expect(problems(w)).toContain('filter');
  expect(() => evaluate(w, sample)).toThrow();
});

it('models cancellation, reschedule, approval waits, failures and fallback routes', () => {
  expect(
    simulate(draft(booking), { ...sample, active: false }).events.at(-1)?.input,
  ).toBe('Cancelled');

  expect(
    simulate(draft(booking), { ...sample, rescheduled: true }).events.some(
      (e) => e.output?.includes('Rescheduled'),
    ),
  ).toBe(true);

  for (const w of [purchase, vendor])
    expect(simulate(draft(w), sample).status).toBe('waiting');

  expect(
    simulate(draft(support), { ...sample, category: 'Other' }).events.at(-1)
      ?.input,
  ).toBe('Notify general');

  expect(simulate(original, { ...sample, failure: true }).status).toBe(
    'failed',
  );
});

it.each([10, 50, 100, 250])(
  'validates and arranges %i measured steps deterministically',
  (n) => {
    const w = large(n);
    expect(problems(w)).toBe('');

    const layout = arrange(w, 'right', {
      'form-0': { width: 500, height: 100 },
    });

    expect(layout.positions['record-1']!.x).toBeGreaterThan(500);
    expect(arrange(w)).toEqual(arrange(w));
    expect(Object.keys(layout.positions)).toHaveLength(n);
  },
);

it('reorders linear steps atomically and refuses to move a branch', () => {
  const start = draft(large(4));

  const changed = applyCommand(start, catalog, {
    kind: 'earlier',
    id: 'record-2',
  });

  expect(
    changed.definition.edges.find((e) => e.source === 'form-0')?.target,
  ).toBe('record-2');

  expect(changed.layout.positions['record-2']).toEqual(
    start.layout.positions['record-1'],
  );

  expect(problems(changed.definition)).toBe('');

  expect(advance(advance(history(start), changed), 'undo').present).toEqual(
    start,
  );

  expect(() =>
    applyCommand(original, catalog, { kind: 'earlier', id: crm.nodes[2]!.id }),
  ).toThrow();
});

it('routes overlapping support filters by saved priority before the fallback', () => {
  const w = structuredClone(support);
  const config = w.nodes[1]!.config;
  config.technical = structuredClone(config.billing!);
  expect(evaluate(w, sample).events.at(-1)?.input).toBe('Notify billing');
  config.order = ['technical', 'billing'];
  expect(evaluate(w, sample).events.at(-1)?.input).toBe('Notify support');
  config.order = ['technical', 'technical'];
  expect(problems(w)).toContain('Unsupported configuration');
});

it('limits correction requests to amendment-enabled approvals', () => {
  expect(() =>
    simulate(draft(purchase), { ...sample, decision: 'changes' }),
  ).toThrow('Unsupported decision');

  expect(
    simulate(draft(vendor), { ...sample, decision: 'changes' }).events.at(-1)
      ?.input,
  ).toBe('Request amendment');
});

it('restores an isolated copy with the current identity and revision as one undoable change', () => {
  const current = {
    ...original,
    definition: { ...crm, name: 'Local edit', revision: '19' },
  };

  const restored = applyCommand(current, catalog, {
    kind: 'replace',
    draft: original,
  });

  expect(restored.definition).toMatchObject({
    id: crm.id,
    revision: '19',
    name: crm.name,
  });

  expect(restored.definition.nodes).not.toBe(original.definition.nodes);

  expect(advance(advance(history(current), restored), 'undo').present).toBe(
    current,
  );

  for (const definition of [{ ...crm, id: 'other' }, fromResource(resource)]) {
    expect(() =>
      applyCommand(current, catalog, {
        kind: 'replace',
        draft: draft(definition),
      }),
    ).toThrow();
  }
});
