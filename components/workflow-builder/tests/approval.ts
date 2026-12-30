import type { Workflow } from '@kit/workflow-builder/model';

export function approvalFixture(withFallback: boolean) {
  const outputs = [
    { id: 'approved' },
    ...(withFallback ? [{ id: 'changes', fallback: true }] : []),
  ];

  const steps = (['trigger', 'approval', 'end'] as const).map((kind) => ({
    kind,
    type: kind,
    version: 1,
    name: kind,
    defaults: {},
    ...(kind === 'approval'
      ? { ports: () => ({ inputs: [{ id: 'in' }], outputs }) }
      : {}),
  }));

  const node = (id: string, type: string) => ({
    id,
    type,
    version: 1,
    name: id,
    config: {},
  });

  const workflow: Workflow = {
    schema: 1,
    mode: 'automation',
    id: 'review',
    revision: '1',
    name: 'Review',
    nodes: [
      node('start', 'trigger'),
      node('review', 'approval'),
      ...outputs.map(({ id }) => node(id, 'end')),
    ],
    edges: [
      {
        id: 'submit',
        source: 'start',
        output: 'out',
        target: 'review',
        input: 'in',
      },
      ...outputs.map(({ id }) => ({
        id: 'to-' + id,
        source: 'review',
        output: id,
        target: id,
        input: 'in',
      })),
    ],
  };

  return { workflow, steps };
}
