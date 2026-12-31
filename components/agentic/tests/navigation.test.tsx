import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  SessionNavigation,
  type SessionNavigationProps,
  type SessionActivity,
} from '../src/navigation';

interface Work {
  key: string;
  name: string;
  repository?: string;
  phase: SessionActivity;
}

const items: Array<Work> = [
  { key: 'c', name: 'Review invoice', repository: 'kit', phase: 'waiting' },
  { key: 'b', name: 'Build search', repository: 'site', phase: 'running' },
  { key: 'a', name: 'Write tooling guide', repository: 'site', phase: 'idle' },
  { key: 'z', name: 'Follow up', phase: 'idle' },
];

const props: SessionNavigationProps<Work> = {
  items,
  active: 'b',
  getId: (item) => item.key,
  getLabel: (item) => item.name,
  getActivity: (item) => item.phase,
  getProject: (item) => item.repository,
  onSelect: () => {},
};

function render(overrides: Partial<SessionNavigationProps<Work>> = {}) {
  return renderToStaticMarkup(<SessionNavigation {...props} {...overrides} />);
}

it('shows ordered project sessions once, leaves ungrouped work in recents and exposes activity', () => {
  const html = render({
    defaultExpandedProjects: ['site'],
    onClose: () => {},
    onNew: () => {},
  });

  expect(html.match(/aria-current="page"/gu)).toHaveLength(1);
  expect(html.match(/aria-label="Build search"/gu)).toHaveLength(1);
  expect(html).toContain('aria-label="New chat in site"');
  expect(html).toContain('aria-label="Close sessions"');
  expect(html).toContain('aria-description="Needs your input"');
  expect(html).toContain('aria-description="Running"');
  const recents = html.slice(html.indexOf('aria-label="Recents"'));
  expect(recents).not.toContain('Build search');

  expect(recents.indexOf('Review invoice')).toBeLessThan(
    recents.indexOf('Follow up'),
  );

  expect(html.indexOf('Build search')).toBeLessThan(
    html.indexOf('Write tooling guide'),
  );
});

it('supports controlled expansion with empty folders and scoped labels', () => {
  const html = render({
    projects: [{ id: 'empty', label: 'Archives' }],
    expandedProjects: new Set(['empty']),
    onExpandedChange: () => {},
    labels: { empty: 'Vacío', waiting: 'En espera', sessions: 'Sesiones' },
  });

  expect(html).toContain('aria-label="Sesiones"');
  expect(html).toContain('aria-description="En espera"');
  expect(html).toContain('Vacío');
  expect(html).toContain('aria-label="Archives"');
  expect(html).not.toContain('New chat');
  expect(html).not.toContain('Close sessions');
});

it('matches terms across session title and display project name without changing selection', () => {
  const html = render({
    projects: [{ id: 'site', label: 'Documentation' }],
    query: ' DOCu   Guide ',
  });

  expect(html).toContain('Write tooling guide');
  expect(html).not.toContain('Build search');
  expect(html).not.toContain('aria-current="page"');
  expect(html).toContain('aria-label="Search sessions"');
  expect(render({ query: 'nonsense' })).toContain('No matching sessions');

  expect(render({ query: 'unrelated', filter: false })).toContain(
    'Build search',
  );

  expect(render({ query: 'c', filter: (row) => row.id === 'c' })).not.toContain(
    'Build search',
  );

  expect(render({ query: 'build', loading: true })).not.toContain(
    'Build search',
  );
});

it('retains the active row beyond the recent limit and keeps sibling controls outside selection', () => {
  const html = render({
    active: 'z',
    recentLimit: 2,
    heading: 'Project desk',
    footer: 'Local data',
    renderItem: ({ item, active }) => (active ? <b>{item.key}</b> : undefined),
    renderProject: ({ expanded, count, label }) => (
      <span>
        {label} {expanded ? 'open' : 'closed'} {count}
      </span>
    ),
    renderActions: ({ active }) =>
      active ? <a href="/history">Inspect history</a> : null,
  });

  expect(html).toContain('Project desk');
  expect(html).toContain('Local data');
  expect(html).toContain('site closed 2');
  expect(html).toContain('Show more');
  expect(html).toContain('Review invoice');
  expect(html).not.toContain('Build search');
  expect(html).toContain('<b>z</b>');
  expect(html).toContain('</button><a href="/history">Inspect history</a>');
});

it('rejects duplicate project and session identities', () => {
  const group = { id: 'x', label: 'A' };
  expect(() => render({ items: [...items, ...items] })).toThrow('Session IDs');
  expect(() => render({ projects: [group, group] })).toThrow('Project IDs');
});
