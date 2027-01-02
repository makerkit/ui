import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect, vi } from 'vite-plus/test';

import { Button } from '@kit/ui/button';

import { GlobalSearch } from '../src/index';

it('renders one launcher without fetching or emitting recent matches on the server', () => {
  const load = vi.fn(async () => [{ id: '1', title: 'Private ticket' }]);

  const renderEmpty = vi.fn(() => null);

  const html = renderToStaticMarkup(
    <GlobalSearch
      scopeKey="help:7:rev1"
      renderEmpty={renderEmpty}
      sources={[{ id: 'tickets', label: 'Tickets', load }]}
      recent={[
        { sourceId: 'tickets', item: { id: '1', title: 'Private ticket' } },
      ]}
      onSelect={() => {}}
    />,
  );

  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain('aria-keyshortcuts="Control+k Meta+k"');
  expect(html).not.toContain('Private ticket');
  expect(load).not.toHaveBeenCalled();
  expect(renderEmpty).not.toHaveBeenCalled();
});

it('keeps custom record fields and forwards the accessible label through a custom trigger', () => {
  const record = { id: 'c', title: 'Northstar', currency: 'USD' };

  const html = renderToStaticMarkup(
    <GlobalSearch
      scopeKey="sales:8:rev2"
      sources={[{ id: 'companies', label: 'Companies', items: [record] }]}
      translate={(label) => (label === 'Search workspace' ? 'Buscar' : label)}
      trigger={<Button data-test="compact" size="sm" />}
      shortcut={false}
      onSelect={({ item }) => {
        expect(item.currency).toBe('USD');
      }}
    />,
  );

  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain('data-test="compact"');
  expect(html).toContain('aria-label="Buscar"');
  expect(html).not.toContain('aria-keyshortcuts');
});
