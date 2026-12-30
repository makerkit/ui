'use client';
import { useState } from 'react';

import { Input } from '@kit/ui/input';
import {
  Choice,
  WorkflowBuilder,
  arrange,
  createStep,
  defineStep,
  issue,
  validateWorkflow,
  type Draft,
  type Registry,
  type Workflow,
} from '@kit/workflow-builder';

const requester = 'alex';

const reviewers = [
  { id: requester, label: 'Alex (requester)' },
  { id: 'bea', label: 'Bea' },
  { id: 'cam', label: 'Cam' },
];

const registry: Registry = [
  {
    name: 'Refund requested',
    type: 'request',
    version: 1,
    kind: 'trigger',
    defaults: {},
  },
  defineStep({
    name: 'Manager approval',
    type: 'gate',
    version: 1,
    kind: 'approval',
    ports: () => ({
      inputs: [{ id: 'in' }],
      outputs: [
        { id: 'approved', label: 'Approve' },
        { id: 'changes', label: 'Request changes', fallback: true },
      ],
    }),
    defaults: { limit: '500', reviewer: 'bea' },
    accepts: (c) =>
      typeof c.limit === 'string' && typeof c.reviewer === 'string',
    validate: ({ limit, reviewer }) => [
      ...(/^[1-9]\d{0,3}$/.test(limit) && Number(limit) <= 1000
        ? []
        : [issue('Use whole dollars between 1 and 1000', 'limit')]),
      ...(reviewer !== requester && reviewers.some((r) => r.id === reviewer)
        ? []
        : [issue('Choose a reviewer other than the requester', 'reviewer')]),
    ],
    summary: ({ limit }) => 'Director above $' + limit,
    Inspector: ({ value, onChange }) => (
      <>
        <label className="grid gap-1" data-field="limit">
          Manager limit (USD)
          <Input
            inputMode="numeric"
            value={value.limit}
            onChange={(e) => onChange({ ...value, limit: e.target.value })}
          />
          <span className="text-muted-foreground text-xs">
            Whole dollars up to $1,000
          </span>
        </label>
        <div data-field="reviewer" className="grid gap-1">
          Reviewer
          <Choice
            label="Reviewer"
            options={reviewers}
            value={value.reviewer}
            onChange={(reviewer) => onChange({ ...value, reviewer })}
          />
        </div>
      </>
    ),
  }),
  {
    name: 'Record approval',
    type: 'record',
    version: 1,
    kind: 'end',
    defaults: {},
  },
  {
    name: 'Return to requester',
    type: 'revise',
    version: 1,
    kind: 'end',
    defaults: {},
  },
];

const definition: Workflow = {
  schema: 1,
  id: 'refunds',
  revision: '1',
  mode: 'automation',
  name: 'Refund approval',
  nodes: registry.map((s) => createStep(s, s.type)),
  edges: [
    {
      id: 'check',
      source: 'request',
      target: 'gate',
      output: 'out',
      input: 'in',
    },
    {
      id: 'reviewed',
      source: 'gate',
      target: 'record',
      output: 'approved',
      input: 'in',
    },
    {
      id: 'returned',
      source: 'gate',
      target: 'revise',
      output: 'changes',
      input: 'in',
    },
  ],
};

const original: Draft = { definition, layout: arrange(definition) };

function validate(w: Workflow) {
  return w.nodes.length === definition.nodes.length &&
    w.edges.length === definition.edges.length &&
    definition.nodes.every((n) =>
      w.nodes.some((node) => node.id === n.id && node.type === n.type),
    ) &&
    definition.edges.every((e) =>
      w.edges.some(
        (edge) =>
          edge.source === e.source &&
          edge.target === e.target &&
          edge.output === e.output &&
          edge.input === e.input,
      ),
    )
    ? []
    : [
        issue(
          'Route every refund through manager approval before recording the decision',
        ),
      ];
}

function decision({ definition }: Draft) {
  const config = definition.nodes.find((node) => node.id === 'gate')?.config;
  const person = reviewers.find((r) => r.id === config?.reviewer)?.label;
  if (!config || !person) return 'a valid reviewer';
  return person + (650 > Number(config.limit) ? ' and a director' : ' alone');
}

export default function Refunds() {
  const [draft, edit] = useState(original);
  const [live, publish] = useState(original);
  const [receipts] = useState(() => new Map<string, string>());

  return (
    <div className="grid min-w-0 gap-3 p-3">
      <p role="status" className="bg-muted rounded-lg p-3 text-sm">
        Alex requested $650. Live v{live.definition.revision} requires{' '}
        {decision(live)}.
      </p>
      <WorkflowBuilder
        scopeKey="shop/maya/access-4/refunds"
        registry={registry}
        value={draft}
        onChange={edit}
        liveVersion={live}
        initialSelection="gate"
        validate={validate}
        creationPolicy={() => 'Use one manager review per refund'}
        renderToolbar={(t) => (
          <>
            {t.heading}
            {t.history}
            {t.outline}
            {t.validation}
            {t.review}
          </>
        )}
        review={(before, after) => (
          <p>
            Approval for $650 changes from {decision(before)} to{' '}
            {decision(after)}.
          </p>
        )}
        onPublish={async ({ draft, requestId, expectedRevision }) => {
          const known = receipts.get(requestId);
          if (known) return { status: 'saved', revision: known };

          if (
            expectedRevision !== live.definition.revision ||
            validateWorkflow(draft.definition, registry, [], validate).some(
              (i) => i.severity === 'error',
            )
          )
            return {
              status: 'conflict',
              message: 'Check the current revision and approval policy.',
            };

          const revision = String(Number(expectedRevision) + 1);
          receipts.set(requestId, revision);
          publish({ ...draft, definition: { ...draft.definition, revision } });
          return { status: 'saved', revision };
        }}
      />
    </div>
  );
}
