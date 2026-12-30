import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import { DataTable, LinkCell, type DataTableProps } from '../src';
const props = {
  data: [
    { id: 'b', value: 3 },
    { id: 'a', value: 9 },
  ],
  columns: [
    {
      accessorKey: 'value',
      header: 'Price',
      cell: (ctx) => <b>{ctx.row.original.value}</b>,
    },
  ],
  getRowId: (r) => r.id,
} satisfies DataTableProps<{ id: string; value: number }>;

it('sorts and pages local data', () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      caption="Prices"
      sorting={[{ id: 'value', desc: true }]}
      pagination={{ mode: 'client', initialSize: 1 }}
    />,
  );

  expect(html).toContain('Prices</caption>');
  expect(html).toContain('aria-sort="descending"');
  expect(html).toContain('<b>9</b>');
  expect(html).not.toContain('<b>3</b>');
});

it('keeps header controls beside sorting and group identity separate from display labels', () => {
  const render = (name: string) =>
    renderToStaticMarkup(
      <DataTable
        {...props}
        grouping={['value']}
        renderHeaderActions={({ column, table }) => (
          <button type="button">
            {table.getColumn(column.id)?.id} options
          </button>
        )}
        renderGroupLabel={({ row }) =>
          String(row.groupingValue) === '9' ? name : 'Unavailable'
        }
      />,
    );

  const html = render('Unavailable');

  expect(html).toMatch(
    /aria-label="Sort Price"[^>]*>Price<\/button><button type="button">value options<\/button>/,
  );

  expect(html.match(/Unavailable \(1\)/g)).toHaveLength(2);
  const renamed = render('Alex');
  expect(renamed).toContain('Alex (1)');
  expect(renamed).toContain('Unavailable (1)');
  expect(renamed).not.toContain('9 (1)');

  expect(
    renderToStaticMarkup(
      <DataTable
        {...props}
        layout="stacked"
        renderHeaderActions={() => <button>Hidden action</button>}
      />,
    ),
  ).not.toContain('Hidden action');
});

it('counts records without counting nested groups and keeps group actions out of the toggle', () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      columns={[{ id: 'team', accessorFn: () => 'team-1' }, ...props.columns]}
      grouping={['team', 'value']}
      renderGroupLabel={() => 'Sales'}
      renderGroupActions={({ row }) => (
        <button type="button">Review {row.groupingColumnId}</button>
      )}
    />,
  );

  expect(html).toContain(
    'Sales (2)</button><button type="button">Review team</button>',
  );
});

it('never sorts, filters or pages server data twice', () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      sorting={[{ id: 'value', desc: true }]}
      onSortingChange={() => {}}
      search="absent"
      pagination={{
        mode: 'offset',
        page: { pageIndex: 9, pageSize: 1 },
        total: 90,
        estimated: true,
        next: '?p=11',
      }}
    />,
  );

  expect(html).toMatch(/<b>3<\/b>.*<b>9<\/b>/);
  expect(html).toContain('href="?p=11"');
  expect(html).toContain('About 90');
});

it('keeps rows through refresh and failure', () => {
  const html = renderToStaticMarkup(
    <DataTable {...props} loading error="Retry later" retry={() => {}} />,
  );

  expect(html).toContain('Refreshing');
  expect(html).toContain('Retry later');
  expect(html).toContain('<b>3</b>');
});

it('customizes only stacked leaf content and keeps the surrounding row controls', () => {
  const table: typeof props & DataTableProps<{ id: string; value: number }> = {
    ...props,
    layout: 'stacked',
    selection: { scope: 'sales' },
    renderRowActions: (record) => <button>Edit {record.id}</button>,
    renderExpandedRow: () => 'Details',
    renderStackedRow: (record, row) =>
      record.id === 'a' ? (
        <article>
          {row.cells[0]?.label} {row.cells[0]?.content}
        </article>
      ) : undefined,
  };

  const html = renderToStaticMarkup(<DataTable {...table} />);
  expect(html).toContain('<article>Price <b>9</b></article>');
  expect(html).toContain('<b>3</b>');
  expect(html).toContain('Details a');
  expect(html).toContain('Select a');
  expect(html).toContain('Edit a');

  expect(
    renderToStaticMarkup(<DataTable {...table} layout="table" />),
  ).not.toContain('article');

  expect(
    renderToStaticMarkup(<DataTable {...table} grouping={['value']} />),
  ).not.toContain('article');

  const hidden = renderToStaticMarkup(
    <DataTable {...table} renderStackedRow={() => null} />,
  );

  expect(hidden).not.toContain('<b>3</b>');
  expect(hidden).toContain('Edit b');
});

it('separates pager presentation from local slicing and server-only destinations', () => {
  const local = { mode: 'client', initialSize: 1 } as const;

  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      pagination={local}
      pageSizes={[]}
      renderPager={({ pageCount, goToPage }, defaults) => (
        <div>
          {goToPage && `Jump across ${pageCount}`}
          {defaults}
        </div>
      )}
    />,
  );

  expect(html).toContain('Jump across 2');
  expect(html).not.toContain('aria-label="Rows"');

  const hidden = renderToStaticMarkup(
    <DataTable {...props} pagination={local} renderPager={() => null} />,
  );

  expect(hidden).not.toMatch(/data-table-pager|<b>9<\/b>/);

  for (const loading of [true, false]) {
    const server = renderToStaticMarkup(
      <DataTable
        {...props}
        loading={loading}
        pagination={{ mode: 'cursor', next: '?cursor=two' }}
        renderPager={(pager) => (
          <>
            {pager.goToPage && 'Unsafe jump'}
            {pager.pageCount ?? 'Unknown total'}
            {pager.next}
          </>
        )}
      />,
    );

    expect(server).toContain('Unknown total');
    expect(server).not.toMatch(/Unsafe jump|Previous/);
    expect(server.includes('href="?cursor=two"')).toBe(!loading);
  }
});

it('renders custom states and no invented cursor destinations', () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      data={[]}
      empty="New ledger"
      pagination={{ mode: 'cursor' }}
    />,
  );

  expect(html).toContain('New ledger');
  expect(html).not.toContain('href=');

  expect(
    renderToStaticMarkup(<DataTable {...props} data={[]} loading />),
  ).toContain('Loading records');
});

it('escapes untrusted content and rejects executable links', () => {
  expect(
    renderToStaticMarkup(<LinkCell value="javascript:alert(1)" />),
  ).not.toContain('href');

  expect(
    renderToStaticMarkup(
      <DataTable
        data={[{ id: '<script>' }]}
        getRowId={(r) => r.id}
        columns={[{ accessorKey: 'id' }]}
      />,
    ),
  ).toContain('&lt;script&gt;');
});

it('replaces tools independently of table capabilities and preserves default fallbacks', () => {
  const html = renderToStaticMarkup(
    <DataTable
      {...props}
      className="crm"
      renderDefaultTools={(table, _defaults, layout) => (
        <button>
          {table.getColumn('value')?.getCanSort() &&
            !layout.stacked &&
            'Highest'}
        </button>
      )}
    />,
  );

  expect(html).toContain('Highest');
  expect(html).toContain('crm');
  expect(html).toContain('Sort Price');
  expect(html).toContain('Resize Price');
  expect(html).not.toContain('aria-label="Columns"');

  for (const renderDefaultTools of [
    () => undefined,
    (_: unknown, defaults: React.ReactNode) => <aside>{defaults}</aside>,
  ]) {
    expect(
      renderToStaticMarkup(
        <DataTable {...props} renderDefaultTools={renderDefaultTools} />,
      ),
    ).toContain('aria-label="Columns"');
  }

  const hidden = renderToStaticMarkup(
    <DataTable {...props} renderDefaultTools={() => null} />,
  );

  expect(hidden).not.toContain('data-table-toolbar');
  expect(hidden).toContain('Resize Price');

  const disabled = renderToStaticMarkup(
    <DataTable
      {...props}
      controls={false}
      renderDefaultTools={() => 'Replacement'}
    />,
  );

  expect(disabled).not.toMatch(/Sort Price|Resize Price|Replacement/);
});

it('keeps guarded server sorting and translates the localized pager per table', () => {
  const pagination = {
    mode: 'offset',
    total: 12345,
    page: { pageIndex: 1, pageSize: 50 },
  } as const;

  for (const options of [{}, { loading: true, onSortingChange: () => {} }]) {
    const html = renderToStaticMarkup(
      <DataTable
        {...props}
        {...options}
        pagination={pagination}
        locale="de-DE"
        translate={(label, n) =>
          label === '{count} records' && n === 12345
            ? '{count} Einträge'
            : label
        }
        renderDefaultTools={(table) =>
          table.getColumn('value')?.getCanSort() && 'Custom sort'
        }
      />,
    );

    expect(html).toContain('12.345 Einträge');
    expect(html).not.toMatch(/Sort Price|Custom sort/);
  }

  expect(
    renderToStaticMarkup(<DataTable {...props} pagination={pagination} />),
  ).toContain('12,345 records');
});
