import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import {
  ActiveFilters,
  FilterBuilder,
  SavedViews,
  emptyQuery,
  type Filters,
} from '../src';

it('respects explicit tab order, omits unknown entries and keeps the active name with no tabs', () => {
  const query = emptyQuery();

  const views = ['alpha', 'beta', 'gamma'].map((id) => ({
    id,
    name: id,
    revision: 'v1',
    actions: [],
    visibility: 'system' as const,
    definition: { version: 1 as const, query, includeSearch: false },
  }));

  const render = (tabIds: string[]) =>
    renderToStaticMarkup(
      <SavedViews
        views={views}
        tabIds={tabIds}
        activeId="beta"
        query={query}
        onSelect={() => {}}
        renderViewLabel={(view, placement) =>
          placement === 'tab' ? 'Tab ' + view.name : undefined
        }
        managerTriggerRender={<button data-picker="yes" />}
      />,
    );

  const tabs = render(['gamma', 'missing', 'alpha', 'gamma']);
  expect(tabs.indexOf('Tab gamma')).toBeLessThan(tabs.indexOf('Tab alpha'));
  expect(tabs.match(/Tab gamma/g)).toHaveLength(1);
  expect(tabs).not.toContain('Tab beta');
  expect(tabs).toContain('data-picker="yes"');
  expect(tabs).not.toContain('missing');
  const compact = render([]);
  expect(compact).not.toContain('saved-view-tabs');
  expect(compact).toContain('beta');
});

it('formats only available conditions and summarizes at the configured threshold', () => {
  const query = emptyQuery();

  query.where.rules.push(
    { field: 'revenue', operator: 'gt', values: ['10'] },
    { field: 'other', operator: 'eq', values: ['private'] },
  );

  const filters: Filters = {
    fields: [{ id: 'revenue', label: 'Revenue', type: 'number' }],
    query,
    apply: () => {},
    decorators: {
      condition: (field, rule, defaults) => (
        <strong>
          {field.label} · {rule.values[0]} EUR {defaults}
        </strong>
      ),
    },
  };

  const expanded = renderToStaticMarkup(
    <ActiveFilters inline filters={filters} />,
  );

  expect(expanded).toContain('Revenue · 10 EUR');
  expect(expanded).toContain('Remove Revenue');
  expect(expanded).toContain('Unavailable field');
  expect(expanded).not.toContain('private');

  const iconOnly = renderToStaticMarkup(
    <ActiveFilters
      inline
      filters={{ ...filters, decorators: { condition: () => null } }}
    />,
  );

  expect(iconOnly).toContain('<span class="sr-only">Revenue</span>');
  expect(iconOnly).not.toContain('private');

  expect(
    renderToStaticMarkup(
      <ActiveFilters inline filters={{ ...filters, inlineLimit: 1 }} />,
    ),
  ).toContain('2 filters');
});

it('uses a shared translator for filters and saved views, with a per-trigger override', () => {
  const query = emptyQuery();
  query.where.rules.push({ field: 'name', operator: 'eq', values: ['Acme'] });

  const filters: Filters = {
    fields: [{ id: 'name', label: 'Company', type: 'text' }],
    query,
    apply: () => {},
    translate: (label) => 'FR ' + label,
  };

  const html = renderToStaticMarkup(
    <>
      <FilterBuilder
        filters={filters}
        className="crm"
        translate={(label) => 'DE ' + label}
      />
      <ActiveFilters filters={filters} />
      <SavedViews
        filters={filters}
        views={[]}
        activeId=""
        query={query}
        onSelect={() => {}}
      />
    </>,
  );

  expect(html).toContain('data-slot="filter-builder"');
  expect(html).toContain('crm');
  expect(html).toContain('DE Filter');
  expect(html).toContain('FR Remove Company');
  expect(html).toContain('FR Add filter');
  expect(html).toContain('FR Manage views');
  expect(html).toContain('data-slot="saved-views"');
  expect(html).not.toContain('FR Company');
});
