'use client';
import { useState } from 'react';

import {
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
    name: 'Create task',
    type: 'task',
    version: 1,
    kind: 'action',
    defaults: {},
  },
  { name: 'Finish', type: 'finish', version: 1, kind: 'end', defaults: {} },
];
export default function WorkflowExample() {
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
      className="h-[26rem]"
    />
  );
}
