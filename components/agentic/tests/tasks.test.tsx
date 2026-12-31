import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  AgentTasks,
  AgentTaskActions,
  AgentTaskIndicator,
  matchesAgentTask,
  type AgentTaskStatus,
  type AgentTasksProps,
} from '../src/tasks';

type Item = { key: string; state: AgentTaskStatus; title: string; qty: number };

const items: ReadonlyArray<Item> = [
  { key: 'q', state: 'waiting', title: 'Pick a route', qty: 6 },
  { key: 'p', state: 'running', title: 'Read files', qty: 29 },
  { key: 'f', state: 'failed', title: 'Update stock', qty: 45 },
  { key: 'd', state: 'completed', title: 'Print labels', qty: 100 },
];

const base: AgentTasksProps<Item> = {
  items,
  getId: (item) => item.key,
  getLabel: (item) => item.title,
  getStatus: (item) => item.state,
};

function render(custom: Partial<AgentTasksProps<Item>> = {}) {
  return renderToStaticMarkup(<AgentTasks {...base} {...custom} />);
}

it('preserves the supplied order and distinguishes read-only summaries from selectable rows', () => {
  const readonly = render();

  expect(readonly.indexOf('Read files')).toBeLessThan(
    readonly.indexOf('Update stock'),
  );

  expect(readonly).not.toContain('<button');

  const interactive = render({
    active: 'p',
    onSelect: () => {},
    renderDetail: (row) => 'Inspect ' + row.label,
  });

  expect(interactive.match(/aria-pressed="true"/gu)).toHaveLength(1);
  expect(interactive).toContain('Inspect Read files');
  expect(interactive).not.toContain('Inspect Update stock');
});

it('filters task projections with explicit overrides, pending writes and accessible activity labels', () => {
  const html = render({
    showFilters: true,
    filter: 'attention',
    getAttention: (item) => item.key === 'p',
    getPending: (item) => item.key === 'p',
    getStatusLabel: () => 'Revisar',
    compact: true,
  });

  expect(html).toContain('Read files');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('Revisar');
  expect(html).not.toContain('Pick a route');
  expect(html).not.toContain('Update stock');

  expect(matchesAgentTask('paused', 'active')).toBe(true);
  expect(matchesAgentTask('queued', 'active')).toBe(true);
  expect(matchesAgentTask('waiting', 'attention')).toBe(true);
  expect(matchesAgentTask('failed', 'attention')).toBe(true);
  expect(matchesAgentTask('failed', 'finished')).toBe(true);
  expect(matchesAgentTask('cancelled', 'finished')).toBe(true);
  expect(matchesAgentTask('completed', 'attention')).toBe(false);
});

it('keeps app-owned actions beside the selection control in a custom layout and locks only the pending row', () => {
  const html = render({
    onSelect: () => {},
    onAction: () => {},
    getActions: (item) =>
      item.key === 'p' || item.key === 'f'
        ? [{ id: 'stop', label: 'Stop ' + item.key }]
        : [],
    getPending: (item) => item.key === 'f',
    renderRow: ({ content, actions }) => (
      <article>
        {content}
        <footer>{actions}</footer>
      </article>
    ),
    renderMeta: ({ item }) => 'Batch ' + item.key,
    renderIcon: () => <i>Worker</i>,
  });

  expect(html.match(/<article>/gu)).toHaveLength(4);
  expect(html).toContain('Batch p');
  expect(html).toContain('<i>Worker</i>');
  expect(html).toContain('</button><footer>');
  expect(html.match(/<button[^>]* disabled=[^>]*>Stop f/gu)).toHaveLength(1);
  expect(html).not.toMatch(/<button[^>]* disabled=[^>]*>Stop p/u);

  const inactive = renderToStaticMarkup(
    <AgentTaskActions label="Manage" actions={[]} onAction={() => {}} />,
  );

  expect(inactive).toBe('');
});

it('supports unknown progress, clamps supplied amounts and renders translated empty views', () => {
  const html = render({
    getProgress: (item) =>
      item.key === 'p' ? { value: Infinity } : { value: item.qty, max: 50 },
  });

  expect(html).toContain('value="50"');
  expect(html).not.toContain('Infinity');
  expect(html.match(/<progress/gu)).toHaveLength(4);

  expect(render({ items: [], translate: () => 'Sin tareas' })).toContain(
    'Sin tareas',
  );

  expect(
    renderToStaticMarkup(
      <AgentTaskIndicator status="waiting" label="Review" />,
    ),
  ).toContain('Review');
});

it('checks stable identities before applying the active filter', () => {
  expect(() =>
    render({ items: [...items, ...items], filter: 'active' }),
  ).toThrow('Task IDs');
});
