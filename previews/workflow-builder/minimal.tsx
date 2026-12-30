'use client';
import { useState } from 'react';

import { Button } from '@kit/ui/button';
import {
  defineStep,
  WorkflowBuilder,
  type Draft,
  type Registry,
} from '@kit/workflow-builder';
const registry: Registry = [
  {
    name: 'Record created',
    type: 'created',
    version: 1,
    kind: 'trigger',
    defaults: {},
  },
  {
    name: 'Legacy task',
    type: 'task',
    version: 1,
    kind: 'action',
    defaults: {},
  },
  // Old drafts keep v1. Only v2 appears when creating a new task.
  defineStep({
    name: 'Create task',
    type: 'task',
    version: 2,
    kind: 'action',
    defaults: { priority: 'normal' },
    accepts: (config) => typeof config.priority === 'string',
    summary: (config) => config.priority + ' priority',
    migrate: (step) => ({ ...step.config, priority: 'normal' }),
  }),
  { name: 'Finish', type: 'finish', version: 1, kind: 'end', defaults: {} },
];
export default function Minimal() {
  const [limited, limit] = useState(false);

  const [value, onChange] = useState<Draft>({
    definition: {
      schema: 1,
      revision: '0',
      name: 'New automation',
      mode: 'automation',
      id: 'new',
      nodes: [],
      edges: [],
    },
    layout: { direction: 'down', positions: {} },
  });

  return (
    <WorkflowBuilder
      scopeKey="north/ada/access-1"
      registry={registry}
      value={value}
      onChange={onChange}
      initialPanel="palette"
      creationPolicy={({ steps }, current) => {
        if (!limited) return;

        const tasks = [...current.nodes, ...steps].filter(
          (s) => s.type === 'task',
        );

        if (steps.some((s) => s.type === 'task') && tasks.length > 1)
          return 'One task per automation';
      }}
      renderPaletteItem={(step, defaults) => {
        if (step.type !== 'task') return undefined;

        return (
          <>
            {defaults}
            <span className="ms-auto text-xs">v{step.version}</span>
          </>
        );
      }}
      renderToolbar={(tools, defaults) => {
        const rule = (
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={limited}
            onClick={() => limit(!limited)}
          >
            Limit to one task
          </Button>
        );

        if (tools.compact)
          return (
            <>
              {defaults}
              {rule}
            </>
          );

        return (
          <>
            {tools.heading}
            {tools.validation}
            {tools.history}
            {tools.outline}
            {rule}
            {tools.add}
          </>
        );
      }}
    />
  );
}
