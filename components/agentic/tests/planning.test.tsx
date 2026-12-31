import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { AgentPlan } from '../src/plan';
import {
  changePlan,
  checkAgentChoices,
  inspectPlan,
  type AgentPlanStep,
} from '../src/planning';
import { AgentQuestion } from '../src/question';

const source = { id: 'evidence', title: 'Gather evidence' };
const review = { id: 'review', title: 'Check claims', dependsOn: [source.id] };
const notes = { id: 'notes', title: 'Review notes' };
const steps = [source, review, notes];

it('preserves dependencies and input order when moving independent tasks', () => {
  const plan = inspectPlan(steps);
  expect(plan.problem).toBeNull();
  expect(plan.find('evidence')).toBe(source);

  expect(plan.controls('review')).toEqual({
    up: false,
    down: true,
    edit: true,
    remove: true,
  });

  expect(plan.controls('evidence').down).toBe(false);

  expect(
    changePlan(steps, { type: 'move', id: 'review', direction: 'up' }),
  ).toBeNull();

  expect(
    changePlan(steps, { type: 'move', id: 'review', direction: 'down' }),
  ).toEqual([source, notes, review]);

  expect(
    changePlan(steps, { type: 'move', id: 'notes', direction: 'up' }),
  ).toEqual([source, notes, review]);

  expect(steps).toEqual([source, review, notes]);
  expect(changePlan(steps, { type: 'remove', id: 'evidence' })).toBeNull();

  expect(changePlan(steps, { type: 'remove', id: 'review' })).toEqual([
    source,
    notes,
  ]);
});

it('rejects ambiguous steps, dangling dependencies, cycles and empty names', () => {
  expect(inspectPlan([source, source]).problem).toBe('duplicate');
  expect(inspectPlan([review]).problem).toBe('missing');

  expect(
    inspectPlan([{ ...source, dependsOn: ['review'] }, review]).problem,
  ).toBe('order');

  expect(inspectPlan([{ ...source, dependsOn: [source.id] }]).problem).toBe(
    'order',
  );

  expect(
    inspectPlan([source, { ...review, dependsOn: [source.id, source.id] }])
      .problem,
  ).toBe('dependency');

  expect(inspectPlan([{ ...notes, title: '  ' }]).problem).toBe('empty');
  expect(inspectPlan([{ ...notes, id: '' }]).problem).toBe('empty');
  expect(changePlan([review], { type: 'add', step: source })).toBeNull();
  expect(changePlan(steps, { type: 'add', step: notes })).toBeNull();

  expect(changePlan([source], { type: 'add', step: review })).toEqual([
    source,
    review,
  ]);

  expect(
    changePlan([source], { type: 'add', step: { ...review, locked: true } }),
  ).toBeNull();
});

it('prevents moving across locked or executed steps', () => {
  const fixed: Array<AgentPlanStep> = [
    { ...notes, locked: true },
    { ...notes, status: 'running' },
    { ...notes, status: 'completed' },
    { ...notes, status: 'failed' },
    { ...notes, status: 'blocked' },
    { ...notes, status: 'skipped' },
  ];

  for (const row of fixed) {
    const frozen = [source, row, review];
    expect(changePlan(frozen, { type: 'remove', id: row.id })).toBeNull();

    expect(
      changePlan(frozen, { type: 'move', id: source.id, direction: 'down' }),
    ).toBeNull();

    expect(
      changePlan(frozen, { type: 'move', id: review.id, direction: 'up' }),
    ).toBeNull();
  }
});

it('rejects stale edits and invalid dependencies, retaining unrelated progress', () => {
  const edit = {
    type: 'edit',
    original: review,
    changes: { title: 'Check citations' },
  } as const;

  const complete = { ...source, status: 'completed' } as const;

  for (const change of [
    { title: 'Updated' },
    { dependsOn: [] },
    { locked: true },
    { description: 'New' },
  ]) {
    expect(changePlan([source, { ...review, ...change }], edit)).toBeNull();
  }

  expect(changePlan([source], edit)).toBeNull();

  expect(
    changePlan(steps, {
      ...edit,
      changes: { ...edit.changes, dependsOn: [notes.id] },
    }),
  ).toBeNull();

  expect(changePlan([complete, review], edit)).toEqual([
    complete,
    { ...review, ...edit.changes },
  ]);

  expect(
    changePlan(steps, {
      ...edit,
      changes: { ...edit.changes, dependsOn: [] },
    })?.[1]?.dependsOn,
  ).toEqual([]);
});

it('renders read-only steps, custom content and approval summaries', () => {
  const html = renderToStaticMarkup(
    <AgentPlan
      steps={[{ ...source, status: 'completed' }, review]}
      title="Prepare report"
      renderDetails={(step) => <strong>Details for {step.title}</strong>}
      actions={({ canApprove, completed, total }) =>
        canApprove && (
          <span>
            Approve {completed} of {total}
          </span>
        )
      }
    />,
  );

  expect(html).toContain('After Gather evidence');
  expect(html).toContain('Details for Check claims');
  expect(html).toContain('Approve 1 of 2');
  expect(html).not.toContain('Add step');
  expect(html).not.toContain('Move up');
});

it('disables approval of empty, invalid and pending plans', () => {
  for (const props of [
    { steps: [] },
    { steps: [review] },
    { steps, pending: true },
  ]) {
    const html = renderToStaticMarkup(
      <AgentPlan
        {...props}
        onChange={() => {}}
        actions={({ canApprove }) => (canApprove ? 'Ready' : 'Waiting')}
      />,
    );

    expect(html).toMatch(/<fieldset[^>]* disabled=""/);
    expect(html).toContain('Waiting');

    if (props.pending) {
      expect(html).toContain('aria-label="Edit Gather evidence"');
      expect(html).toContain('aria-busy="true"');
    }
  }
});

const options = [
  { value: 'north', label: 'North team', description: '2 available' },
  { value: 'east', label: 'East team' },
  { value: 'west', label: 'West team', disabled: true },
] as const;

it('validates cardinality, disabled or revoked IDs and ambiguous choices', () => {
  expect(checkAgentChoices([], { options, min: 0 })).toBeNull();
  expect(checkAgentChoices([], { options })).toBe('few');
  expect(checkAgentChoices(['north'], { options, min: 2 })).toBe('few');

  expect(checkAgentChoices(['north', 'east'], { options, max: 1 })).toBe(
    'many',
  );

  expect(checkAgentChoices(['north'], { options, min: -1 })).toBe('limits');

  expect(checkAgentChoices(['north'], { options, min: 3, max: 1 })).toBe(
    'limits',
  );

  expect(checkAgentChoices(['north'], { options, max: 1.5 })).toBe('limits');
  expect(checkAgentChoices(['west'], { options })).toBe('unavailable');
  expect(checkAgentChoices([], { options, min: 3 })).toBe('limits');
  expect(checkAgentChoices(['west'], { options: [] })).toBe('unavailable');
  expect(checkAgentChoices(['past'], { options })).toBe('unavailable');
  expect(checkAgentChoices(['north', 'north'], { options })).toBe('duplicate');

  expect(
    checkAgentChoices(['east'], { options: [...options, options[1]] }),
  ).toBe('duplicate');
});

const fields = {
  requestKey: 'scope:revision',
  title: 'Choose a team',
  onChange: () => {},
};

it('requires a valid typed single selection before submission', () => {
  const empty = renderToStaticMarkup(
    <AgentQuestion
      {...fields}
      value={null}
      options={options}
      onSubmit={() => {}}
    />,
  );

  expect(empty).toMatch(/<button[^>]* disabled=""/);
  expect(empty).toMatch(/<input[^>]*type="radio"[^>]*aria-describedby="/);

  const submissions: Array<[string, (typeof options)[number]['value']]> = [];

  const selected = renderToStaticMarkup(
    <AgentQuestion
      {...fields}
      value="north"
      options={options}
      onSubmit={(answer, key) => {
        submissions.push([key, answer]);
      }}
      renderActions={(submit, busy) => !busy && <div>{submit}</div>}
      submitLabel="Assign"
    />,
  );

  expect(submissions).toEqual([]);
  expect(selected).toContain('Assign');
  expect(selected).toMatch(/<input[^>]*checked=""/);
  expect(selected).not.toMatch(/<button[^>]* disabled=""/);
});

it('respects multiple selection caps, pending answers and outdated choices', () => {
  const props = {
    ...fields,
    multiple: true,
    options,
    onSubmit: () => {},
  } as const;

  const full = renderToStaticMarkup(
    <AgentQuestion {...props} value={['north']} max={1} />,
  );

  expect(full).toContain('1 / 1 selected');
  expect(full.match(/<input[^>]* disabled=""/g)).toHaveLength(2);

  const pending = renderToStaticMarkup(
    <AgentQuestion
      {...props}
      pending
      value={['north']}
      renderOption={({ label }, checked) =>
        checked ? <strong>{label}</strong> : label
      }
    />,
  );

  expect(pending).toContain('<strong>North team</strong>');
  expect(pending).toMatch(/<fieldset[^>]* disabled=""/);
  expect(pending).toMatch(/<button[^>]* disabled=""/);

  const revoked = renderToStaticMarkup(
    <AgentQuestion {...props} value={['hidden-record']} />,
  );

  expect(revoked).toContain('Remove unavailable choices');
  expect(revoked).not.toContain('hidden-record');
  expect(revoked).toContain('role="alert"');
});

it('passes structured answers, validation and busy state into custom controls', () => {
  const html = renderToStaticMarkup(
    <AgentQuestion
      {...fields}
      custom
      pending
      value={{ town: 'Dover', distance: -1 }}
      validate={(answer) =>
        answer.distance < 0 ? 'Choose a positive distance' : undefined
      }
      renderAnswer={({ value, disabled, error }) => (
        <span>
          {disabled && value.town} {error}
        </span>
      )}
      onSubmit={() => {}}
    />,
  );

  expect(html).toContain('Dover Choose a positive distance');
  expect(html).toMatch(/<button[^>]* disabled=""/);
  expect(html).toContain('role="alert"');
});

it('keeps skipping and free text separate from preset answer validation', () => {
  const render = (text: string, pending = false) =>
    renderToStaticMarkup(
      <AgentQuestion
        {...fields}
        pending={pending}
        multiple
        min={2}
        value={['west']}
        options={options}
        onSkip={() => {}}
        customText={{
          draft: { active: true, text },
          onChange: () => {},
          onSubmit: () => {},
          validate: (value) => (value === 'short' ? 'Add detail' : undefined),
        }}
        onSubmit={() => {}}
      />,
    );

  const empty = render('  ');
  expect(empty).toContain('Skip');
  expect(empty).toContain('Back to choices');
  expect(empty).not.toContain('unavailable');
  expect(empty.match(/<button[^>]* disabled=/g)).toHaveLength(1);
  expect(render(' short ')).toContain('Add detail');
  expect(render('Another team')).not.toContain('disabled=');
  expect(render('Another team', true)).toMatch(/<textarea[^>]* disabled=/);

  expect(
    render('Another team', true).match(/<button[^>]* disabled=/g),
  ).toHaveLength(3);
});
