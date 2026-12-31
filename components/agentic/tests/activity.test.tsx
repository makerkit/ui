import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { ChangeSummary, SubagentGroup } from '../src/activity';

const agents = [
  {
    id: 'names',
    name: 'Interviews',
    status: 'succeeded',
    detail: 'Checked six transcripts.',
  },
  {
    id: 'references',
    name: 'References',
    status: 'running',
    detail: 'Reading appendix.',
  },
  { id: 'charts', name: 'Charts', status: 'failed', detail: 'Missing source.' },
  { id: 'archive', name: 'Archive', status: 'cancelled', detail: 'Skipped.' },
] as const;

const files = [
  { path: 'notes.md', before: 'Previous\nBody\n', after: 'New\nBody\n' },
  { path: 'event.csv', before: '', after: 'name\nTea\n' },
];

it('counts distinct live and terminal outcomes and keeps collapsed activity light', () => {
  const html = renderToStaticMarkup(<SubagentGroup agents={agents} />);
  expect(html).toContain('1 running · 1 done · 1 failed · 1 cancelled');
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain('Reading appendix.');
  expect(html).not.toContain('Interviews');

  const complete = agents
    .slice(0, 3)
    .map((agent) => ({ ...agent, status: 'succeeded' as const }));

  expect(renderToStaticMarkup(<SubagentGroup agents={complete} />)).toContain(
    '3 done',
  );
});

it('drills into one activity by stable ID and renders app content only for that item', () => {
  const inspected: Array<string> = [];

  const html = renderToStaticMarkup(
    <SubagentGroup
      agents={agents.toReversed()}
      defaultOpen
      defaultActiveId="references"
      renderSummary={(counts) => <strong>{counts.running} pending</strong>}
      renderDetail={(item) => {
        inspected.push(item.id);
        return <p>{item.detail}</p>;
      }}
    />,
  );

  expect(inspected).toEqual(['references']);
  expect(html).toContain('<strong>1 pending</strong>');
  expect(html).toContain('<p>Reading appendix.</p>');
  expect(html).not.toContain('Missing source.');
  expect(html).toContain('aria-label="References"');

  const removed = renderToStaticMarkup(
    <SubagentGroup agents={agents.slice(2)} open activeId="references" />,
  );

  expect(removed).not.toContain('Reading appendix.');
});

it('renders totals without mounting file details until expanded and keeps actions outside the trigger', () => {
  const summary = renderToStaticMarkup(
    <ChangeSummary
      files={files}
      label="release"
      actions={(totals) => <span>{totals.files} touched</span>}
    />,
  );

  expect(summary).toContain('aria-label="release"');
  expect(summary).toContain('+3');
  expect(summary).toContain('−1');
  expect(summary).toContain('</button><span>2 touched</span>');
  expect(summary).not.toContain('notes.md');

  const expanded = renderToStaticMarkup(
    <ChangeSummary files={files} defaultOpen />,
  );

  expect(expanded).toContain('notes.md');
  expect(expanded).toContain('event.csv');
  expect(expanded.match(/data-slot="file-diff"/g)).toHaveLength(2);
  expect(expanded).not.toContain('Previous');
});

it('supports custom counts and per-file layouts, including empty collections', () => {
  const html = renderToStaticMarkup(
    <ChangeSummary
      files={files}
      defaultOpen
      renderTotals={(totals) => String(totals.added - totals.removed) + ' net'}
      renderFile={(file, content) =>
        file.path === 'notes.md' ? <article>{content}</article> : null
      }
    />,
  );

  expect(html).toContain('2 net');
  expect(html).toContain('<article>');
  expect(html).not.toContain('event.csv');

  expect(
    renderToStaticMarkup(<ChangeSummary files={[]} empty="No drafts" />),
  ).toContain('No drafts');

  expect(
    renderToStaticMarkup(<SubagentGroup agents={[]} empty="No contributors" />),
  ).toContain('No contributors');
});
