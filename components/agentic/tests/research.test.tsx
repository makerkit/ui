import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  Citation,
  EvidencePanel,
  SourceContext,
  quoteSource,
  resolveCitation,
} from '../src/research';
import {
  CheckpointAction,
  RevisionComparison,
  RevisionHistory,
} from '../src/revisions';

const source = {
  id: 'book',
  title: 'Field notes',
  revision: 'v1',
  text: 'Team A moved six shipments.',
};

const quote = quoteSource(source, 'six shipments');

it('pins the actual quotation and refuses unknown, blank or unqualified repeated selections', () => {
  expect(resolveCitation(source, quote)).toEqual({
    status: 'current',
    start: 13,
    end: 26,
  });

  expect(() => quoteSource(source, 'unknown')).toThrow();
  expect(() => quoteSource(source, ' ')).toThrow();
  const repeated = { ...source, text: 'aaa' };
  expect(() => quoteSource(repeated, 'aa')).toThrow();

  expect(quoteSource(repeated, 'aa', 1)).toMatchObject({
    start: 1,
    text: 'aa',
  });

  expect(
    resolveCitation(
      { ...source, revision: 'v2', text: 'aaa' },
      quoteSource(repeated, 'aa', 0),
    ).status,
  ).toBe('ambiguous');
});

it('reanchors only a unique quotation and distinguishes untrusted old offsets from removed text', () => {
  expect(
    resolveCitation(
      { ...source, revision: 'v2', text: 'six shipments today' },
      quote,
    ),
  ).toEqual({ status: 'relocated', start: 0, end: 13 });

  expect(
    resolveCitation(
      { ...source, revision: 'v2', text: 'six shipments or six shipments?' },
      quote,
    ).status,
  ).toBe('ambiguous');

  expect(
    resolveCitation({ ...source, revision: 'v2', text: 'None' }, quote).status,
  ).toBe('missing');

  expect(resolveCitation({ ...source, text: 'Updated' }, quote).status).toBe(
    'invalid',
  );

  expect(resolveCitation(undefined, quote).status).toBe('unavailable');

  expect(resolveCitation({ ...source, id: 'another' }, quote).status).toBe(
    'unavailable',
  );
});

it('renders only matched text in the highlight, including custom bodies and mismatched access', () => {
  const html = renderToStaticMarkup(
    <EvidencePanel
      source={source}
      quote={quote}
      renderBody={({ content }) => <blockquote>{content}</blockquote>}
    />,
  );

  expect(html).toContain('<blockquote>');
  expect(html).toContain('>six shipments</mark>');

  const denied = renderToStaticMarkup(
    <EvidencePanel
      source={{ ...source, id: 'different' }}
      quote={quote}
      renderBody={() => 'custom'}
    />,
  );

  expect(denied).not.toContain('six shipments');
  expect(denied).not.toContain('custom');
  expect(denied).toContain('Source unavailable');

  const disabled = renderToStaticMarkup(
    <Citation
      source={{ ...source, id: 'other' }}
      quote={quote}
      onInspect={() => {}}
    >
      1
    </Citation>,
  );

  expect(disabled).toContain('disabled');
});

it('shares a controlled selection while permitting custom source wrappers and preventing disabled changes', () => {
  const extra = { ...source, id: 'appendix', title: 'Appendix' };

  const html = renderToStaticMarkup(
    <SourceContext
      sources={[source, extra]}
      selectedIds={[source.id]}
      activeId={extra.id}
      onSelectionChange={() => {}}
      onInspect={() => {}}
      getDisabled={(item) => item.id === source.id}
      renderSource={({ content, active }) =>
        active ? <article>{content}</article> : undefined
      }
    />,
  );

  expect(html).toContain('Exclude Field notes');
  expect(html).toContain('Include Appendix');
  expect(html).toContain('disabled');
  expect(html).toContain('aria-current="true"');
  expect(html).toContain('<article>');
});

it('restores only after a version is selected, leaves the current head read-only and decorates through bound items', () => {
  const head = { id: 'v2', title: 'Revised' };
  const previous = { id: 'v1', title: 'Initial' };

  const options = {
    items: [head, previous],
    getId: (item: typeof head) => item.id,
    getLabel: (item: typeof head) => item.title,
    onSelect: () => {},
    onRestore: () => {},
  };

  const html = renderToStaticMarkup(
    <RevisionHistory
      {...options}
      selectedId="v1"
      renderItem={(_, item) =>
        item.latest ? <strong>{item.content}</strong> : undefined
      }
    />,
  );

  expect(html).toContain('<strong>');
  expect(html).toContain('Restore version');
  expect(html).not.toContain('Confirm restore');

  expect(
    renderToStaticMarkup(
      <CheckpointAction {...options} head={head} revision={head} />,
    ),
  ).toBe('');

  const absent = renderToStaticMarkup(
    <RevisionHistory {...options} selectedId="retired" />,
  );

  expect(absent).toContain('Selected version unavailable');
  expect(absent).not.toContain('Restore version');

  const compare = renderToStaticMarkup(
    <RevisionComparison
      before={previous}
      after={head}
      renderRevision={(item, side) => side + ' ' + item.title}
    />,
  );

  expect(compare).toContain('before Initial');
  expect(compare).toContain('after Revised');
});
