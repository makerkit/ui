import { expect, it } from 'vite-plus/test';

import { Input } from '@kit/ui/input';
import {
  WorkflowBuilder,
  StateMachineBuilder,
  WorkflowRunViewer,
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
