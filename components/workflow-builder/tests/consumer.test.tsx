import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { Input } from '@kit/ui/input';
import {
  WorkflowBuilder,
  StateMachineBuilder,
  WorkflowRunViewer,
  WorkflowInspector,
  WorkflowValidator,
  indexSteps,
  createStep,
  toFlow,
  defineStep,
  executionOverlay,
  type Draft,
  type WorkflowRun,
  type Step,
} from '@kit/workflow-builder';
const owner = defineStep({
  type: 'owner',
  version: 1,
  kind: 'human',
  name: 'Owner',
  defaults: { id: 'user' },
  summary: (config) => config.id.toUpperCase(),
  Inspector: ({ value, onChange }) => (
    <Input
      value={value.id}
      onChange={(e) => onChange({ id: e.target.value })}
    />
  ),
});

const state = defineStep({
  type: 'state',
  version: 1,
  kind: 'state',
  name: 'Review',
  defaults: { limit: 4 },
  summary: (c) => c.limit.toFixed(),
});

it('keeps diagnostics localizable alongside unambiguous creation choices', () => {
  const next = { ...owner, version: 2 };
  const catalog = indexSteps([owner, next, state, state]);
  expect(catalog.defaults).toEqual([next]);

  const markup = renderToStaticMarkup(
    <WorkflowValidator
      issues={catalog.issues}
      translate={(label) => 'Translated ' + label}
      onSelect={() => {}}
    />,
  );

  expect(markup).toContain('data-slot="workflow-validation"');

  expect(markup).toContain(
    'aria-label="Translated Duplicate registration for state version 1"',
  );

  expect(catalog.issues[0]?.message).toBe(
    'Duplicate registration for state version 1',
  );
});

it('keeps recovery outside a replaced toolbar and omits unavailable actions', () => {
  const value: Draft = {
    definition: {
      id: 'empty',
      schema: 1,
      revision: '1',
      mode: 'automation',
      name: 'Intake',
      nodes: [],
      edges: [],
    },
    layout: { direction: 'down', positions: {} },
  };

  const props = {
    value,
    registry: [owner],
    scopeKey: 'org/planner',
    onChange: () => {},
  };

  const markup = renderToStaticMarkup(
    <WorkflowBuilder
      {...props}
      initialWrite={{
        operation: 'save',
        draft: value,
        expectedRevision: '1',
        scopeKey: props.scopeKey,
        requestId: 'r1',
      }}
      onReconcile={async () => ({ status: 'not-saved' })}
      renderToolbar={() => null}
    />,
  );

  expect(markup).not.toContain('data-slot="workflow-toolbar"');
  expect(markup).toContain('Check save');

  const readonly = renderToStaticMarkup(
    <WorkflowBuilder
      {...props}
      readOnly
      onSave={async () => ({ status: 'saved', revision: '2' })}
      renderToolbar={(tools) => (
        <>
          {tools.name} {tools.add} {tools.save} {tools.history} {tools.outline}
        </>
      )}
    />,
  );

  expect(readonly).toContain('Intake');
  expect(readonly).toContain('Outline');
  expect(readonly).not.toMatch(/Save draft|Add trigger|Undo/);

  const fallback = renderToStaticMarkup(
    <WorkflowBuilder {...props} renderToolbar={() => undefined} />,
  );

  expect(fallback).toContain('data-slot="workflow-toolbar"');
  expect(fallback).toContain('Add trigger');
});

it('uses the saved version for both canvas ports and inspector regardless of registration order', () => {
  const next = {
    ...owner,
    version: 2,
    Inspector: () => <span>New editor</span>,
    ports: () => ({ inputs: [], outputs: [{ id: 'new' }] }),
  };

  const value: Draft = {
    definition: {
      id: 'review',
      schema: 1,
      mode: 'automation',
      revision: '1',
      name: 'Review',
      nodes: [createStep(owner, 'first'), createStep(next, 'second')],
      edges: [],
    },
    layout: { positions: {}, direction: 'down' },
  };

  for (const registry of [
    [owner, next],
    [next, owner],
  ]) {
    const { nodes } = toFlow({ value, registry });

    expect(nodes.map((n) => n.data.ports.outputs[0]?.id)).toEqual([
      'out',
      'new',
    ]);

    const inspect = (id: string) =>
      renderToStaticMarkup(
        <WorkflowInspector
          id={id}
          translate={(label) => 'Local ' + label}
          registry={registry}
          draft={value}
          issues={[]}
          context={[]}
          permissions={[]}
          dispatch={() => {}}
          add={() => {}}
          remove={() => {}}
          readOnly={false}
          details={undefined}
        />,
      );

    const markup = inspect('first');
    expect(markup).toContain('data-slot="workflow-inspector"');
    expect(markup).toContain('data-slot="workflow-step-name"');
    expect(markup).toContain('aria-label="Local Step name"');
    expect(markup).toContain('aria-label="Local Step actions"');
    expect(inspect('first')).toContain('value="user"');
    expect(inspect('second')).toContain('New editor');
  }
});

it('renders scoped permission and guard controls as read-only', () => {
  const value: Draft = {
    definition: {
      id: 'approval',
      schema: 1,
      mode: 'machine',
      initial: 'first',
      revision: '1',
      name: 'Approval',
      nodes: [createStep(state, 'first'), createStep(state, 'last')],
      edges: [
        {
          id: 'approve',
          source: 'first',
          target: 'last',
          output: 'out',
          input: 'in',
          permission: 'approve',
          guard: 'manager',
        },
      ],
    },
    layout: { positions: {}, direction: 'down' },
  };

  const markup = renderToStaticMarkup(
    <WorkflowInspector
      id="approve"
      draft={value}
      registry={[state]}
      issues={[]}
      context={[]}
      transitionPolicy={() => ({
        permissions: [{ id: 'approve', label: 'Approve' }],
        guards: [{ id: 'manager', label: 'Manager approval' }],
      })}
      dispatch={() => {}}
      add={() => {}}
      remove={() => {}}
      readOnly
      details={undefined}
    />,
  );

  expect(markup.match(/<button[^>]*disabled[^>]*>/g)).toHaveLength(2);
  expect(markup).toContain('aria-label="Guard reference"');
  expect(markup).not.toContain('Reconnect to');
});

type Domain =
  | Step<typeof owner.defaults, typeof owner.type>
  | Step<typeof state.defaults, typeof state.type>;
export function Consumers({
  value,
  onChange,
  run,
  node,
}: {
  value: Draft;
  onChange: (d: Draft) => void;
  run: WorkflowRun;
  node: Domain;
}) {
  if (node.type === 'owner') node.config.id.toUpperCase();
  else node.config.limit.toFixed();

  const props = {
    registry: [owner, state],
    value,
    onChange,
    scopeKey: 'tenant/actor/access',
  };

  return (
    <>
      {value.definition.mode === 'automation' ? (
        <WorkflowBuilder {...props} />
      ) : (
        <StateMachineBuilder {...props} />
      )}
      <WorkflowRunViewer
        registry={props.registry}
        run={run}
        scopeKey={props.scopeKey}
      />
    </>
  );
}
it('projects the last attempt without losing failed events', () => {
  const event = {
    id: 'one',
    node: 'a',
    status: 'failed',
    duration: 23,
    time: '2027-01-01T00:00Z',
    attempt: 1,
    via: 'in',
  };

  const run: WorkflowRun = {
    id: 'r',
    status: 'completed',
    snapshot: {
      layout: { direction: 'down', positions: {} },
      definition: {
        id: '1',
        schema: 1,
        mode: 'automation',
        revision: '1',
        nodes: [],
        edges: [],
        name: 'Demo',
      },
    },
    events: [event, { ...event, id: 'two', attempt: 2, status: 'completed' }],
  };

  expect(executionOverlay(run)).toEqual({
    nodes: { a: 'completed' },
    edges: { in: 'completed' },
  });

  expect(run.events[0]?.status).toBe('failed');
});

it('only marks a step skipped when an event says so', () => {
  const step = {
    id: 'later',
    name: 'Later',
    type: 'task',
    version: 1,
    config: {},
  };

  const run: WorkflowRun = {
    id: '1',
    status: 'waiting',
    events: [],
    snapshot: {
      definition: {
        schema: 1,
        mode: 'automation',
        id: 'flow',
        revision: '2',
        name: 'Test',
        edges: [],
        nodes: [step],
      },
      layout: { positions: {}, direction: 'down' },
    },
  };

  expect(executionOverlay(run).nodes).not.toHaveProperty('later');

  run.events.push({
    id: '1',
    node: 'later',
    time: '2027-01-10',
    duration: 0,
    status: 'skipped',
    attempt: 1,
  });

  expect(executionOverlay(run).nodes.later).toBe('skipped');
});
