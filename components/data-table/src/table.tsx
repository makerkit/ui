import { flexRender } from '@tanstack/react-table';
import { Suspense } from 'react';

import { Button } from '@kit/ui/button';

import { ColumnManager, label, Resize } from './controls';
import { Pager } from './pager';
import { rowRenderer } from './table-rows';
import { TableSelect } from './table-select';
import { useTableState, english } from './table-state';
import type { DataTableProps } from './types';

const pinnedHeader = 'bg-muted/75 backdrop-blur-md';

export function DataTable<T>(props: DataTableProps<T>) {
  return (
    <Suspense
      fallback={
        <div role="status">
          {(props.translate ?? english)('Loading records…')}
        </div>
      }
    >
      <TableContent {...props} />
    </Suspense>
  );
}

function TableContent<T>(props: DataTableProps<T>) {
  const session = useTableState(props);

  const {
    selection,

    caption,
    loading,
    controls,
    full,
    setFull,
    view,
    save,
    reset,
    sorting,

    table,
    rows,
    picked,
    visible,
    actions,
    count,
    widths,
    layout,
    root,
    narrow,
    stacked,

    t,
    selected,
    clear,
    all,
    pin,
  } = session;

  const renderRow = rowRenderer(session, props);
  const headers = table.getHeaderGroups();

  const sortable = visible.filter((c) => c.getCanSort());

  const emptyText = () => {
    if (loading) {
      return t('Loading records…');
    }

    if (props.error) {
      return null;
    }

    return (
      props.empty ??
      (props.search || props.columnFilters?.length
        ? t('No matching records')
        : t('No records yet'))
    );
  };

  const status = !rows.length && emptyText();

  const toggleLayout = () => setFull((current) => !current);

  const switchable = layout === 'auto' && narrow;

  const defaults = controls && (
    <>
      {switchable && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleLayout}
        >
          {t(full ? 'Stack' : 'Table')}
        </Button>
      )}
      <div
        className={
          sortable.length
            ? 'bg-background text-foreground/80 flex items-center gap-1 rounded-lg border p-px'
            : 'contents'
        }
      >
        {sortable.length > 0 && (
          <TableSelect
            label={t('Sort records')}
            title={
              sorting.length
                ? t('Sort records · {count} active', sorting.length)
                : t('Sort records')
            }
            className={
              'data-placeholder:text-foreground/80 hover:bg-muted hover:text-foreground aria-expanded:bg-muted relative size-7 justify-center rounded-md border-0 p-0 shadow-none data-[size=default]:h-7 dark:bg-transparent [&>svg:last-child]:hidden ' +
              (sorting.length
                ? 'bg-secondary text-secondary-foreground dark:bg-secondary'
                : '')
            }
            value={null}
            options={[
              { value: 'clear', label: t('Clear sorting') },
              ...sortable.flatMap((c, i) => [
                { value: i + '-asc', label: label(c) + ' ↑' },
                { value: i + '-desc', label: label(c) + ' ↓' },
              ]),
            ]}
            onChange={(value) => {
              if (value === 'clear') {
                table.resetSorting();
              } else {
                const [i, dir] = value.split('-');

                sortable[Number(i)]?.toggleSorting(dir === 'desc', true);
              }
            }}
          >
            <span aria-hidden className="flex items-center">
              <svg
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
              >
                <path d="M7 20V4m-4 4 4-4 4 4M17 4v16m-4-4 4 4 4-4" />
              </svg>
              {!!sorting.length && (
                <span className="bg-primary text-primary-foreground absolute -end-1 -top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full px-0.5 text-[10px] font-semibold">
                  {sorting.length}
                </span>
              )}
            </span>
          </TableSelect>
        )}
        <ColumnManager
          translate={t}
          table={table}
          view={view}
          save={save}
          reset={reset}
        />
      </div>
    </>
  );

  const replacement = controls
    ? props.renderDefaultTools?.(table, defaults, {
        stacked,
        ...(switchable ? { toggleLayout } : {}),
      })
    : undefined;

  const tools = replacement === undefined ? defaults : replacement;

  return (
    <section
      data-slot="data-table"
      className={'text-foreground min-w-0 text-sm ' + (props.className ?? '')}
      aria-label={caption}
    >
      {((tools != null && tools !== false) ||
        props.toolbar ||
        props.renderTools) && (
        <div
          data-slot="data-table-toolbar"
          className="mb-3 flex flex-wrap items-center gap-2"
        >
          {props.toolbar}
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {props.renderTools?.(table)}
            {tools}
          </div>
        </div>
      )}
      {selection && picked.count !== 0 && (
        <div className="bg-secondary text-secondary-foreground mb-2 flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
          <span role="status">{selected}</span>
          {picked.matching &&
            picked.page === 'all' &&
            picked.state.mode === 'ids' &&
            (selection.eligibleTotal === undefined ||
              selection.eligibleTotal > picked.state.ids.size) && (
              <button
                type="button"
                className="underline"
                disabled={selection.pending || loading}
                onClick={() => picked.dispatch({ type: 'selectMatching' })}
              >
                {selection.eligibleTotal === undefined
                  ? t('Select all matching')
                  : t('Select all {count} matching', selection.eligibleTotal)}
              </button>
            )}
          <button
            type="button"
            disabled={selection.pending}
            className="underline"
            onClick={clear}
          >
            {t('Clear')}
          </button>
          <div className="ms-auto">
            {selection.renderActions?.(picked.payload(), clear)}
          </div>
        </div>
      )}
      {props.error && (
        <div
          role="alert"
          className="mb-2 flex items-center gap-3 rounded-md border p-3"
        >
          {props.error}
          {props.retry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={props.retry}
            >
              {t('Retry')}
            </Button>
          )}
        </div>
      )}
      {loading && rows.length > 0 && (
        <div role="status" className="pb-2 text-xs">
          {t('Refreshing…')}
        </div>
      )}
      {stacked && all && (
        <label className="mb-2 flex items-center gap-2">
          {all} {t('Select page')}
        </label>
      )}
      <div
        ref={root}
        data-slot="data-table-viewport"
        className="bg-background isolate max-h-[72dvh] overflow-auto rounded-lg border"
        aria-busy={loading}
      >
        <table
          className={
            'w-full border-separate border-spacing-0 ' +
            (stacked ? 'block' : 'table-fixed')
          }
          style={stacked ? {} : { minWidth: widths.reduce((a, b) => a + b, 0) }}
        >
          <caption className="sr-only">{caption}</caption>
          {!stacked && (
            <colgroup>
              {widths.map((width, i) => (
                <col key={i} style={{ width }} />
              ))}
            </colgroup>
          )}
          <thead
            className={
              stacked
                ? 'sr-only'
                : 'bg-muted text-foreground/80 sticky top-0 z-10 text-xs'
            }
          >
            {headers.map((group) => (
              <tr key={group.id}>
                {selection && (
                  <th
                    scope="col"
                    className={'border-b ' + pinnedHeader}
                    style={pin(-1)}
                  >
                    {group.depth === headers.length - 1 && !stacked ? all : ''}
                  </th>
                )}
                {group.headers.map((header) => {
                  const c = header.column;

                  const dir = c.getIsSorted(),
                    leaf = !header.subHeaders.length;

                  const placement = leaf ? pin(visible.indexOf(c)) : undefined;

                  const title = header.isPlaceholder
                    ? null
                    : flexRender(c.columnDef.header, header.getContext());

                  const headerActions =
                    leaf && !stacked && !header.isPlaceholder
                      ? props.renderHeaderActions?.(header.getContext())
                      : undefined;

                  const heading =
                    c.getCanSort() && !stacked && leaf ? (
                      <button
                        type="button"
                        className="hover:text-foreground max-w-full truncate align-middle"
                        onClick={c.getToggleSortingHandler()}
                        aria-label={
                          t('Sort {column}').replace('{column}', () =>
                            label(c),
                          ) +
                          (dir
                            ? ' ' +
                              t(dir) +
                              ' ' +
                              t('priority {count}', c.getSortIndex() + 1)
                            : '')
                        }
                      >
                        {title}
                        {dir && (dir === 'asc' ? ' ↑' : ' ↓')}
                        {dir && sorting.length > 1 && c.getSortIndex() + 1}
                      </button>
                    ) : (
                      title
                    );

                  const sortDirection = () => {
                    if (dir && c.getSortIndex() === 0) {
                      if (dir === 'asc') {
                        return 'ascending';
                      }

                      return 'descending';
                    }

                    return undefined;
                  };

                  return (
                    <th
                      scope={leaf ? 'col' : 'colgroup'}
                      key={header.id}
                      colSpan={header.colSpan}
                      className={
                        'relative border-b px-3 py-2.5 font-medium ' +
                        (placement?.position
                          ? pinnedHeader + ' '
                          : 'bg-muted ') +
                        (c.columnDef.meta?.makerkit?.numeric
                          ? 'text-end'
                          : 'text-start')
                      }
                      style={placement}
                      aria-sort={sortDirection()}
                    >
                      {headerActions == null ? (
                        heading
                      ) : (
                        <div
                          className={
                            'flex min-w-0 items-center gap-1 ' +
                            (c.columnDef.meta?.makerkit?.numeric
                              ? 'justify-end'
                              : '')
                          }
                        >
                          {heading}
                          {headerActions}
                        </div>
                      )}
                      {leaf && !stacked && (
                        <Resize translate={t} header={header} table={table} />
                      )}
                    </th>
                  );
                })}
                {actions && (
                  <th scope="col" className="border-b">
                    <span className="sr-only">{t('Actions')}</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody
            className={
              stacked
                ? 'block divide-y'
                : 'divide-y [&_td]:border-b [&_tr:last-child_td]:border-b-0'
            }
          >
            {rows.map(renderRow)}
            {status && (
              <tr>
                <td
                  colSpan={count}
                  className="text-muted-foreground p-10 text-center"
                >
                  <div role="status">{status}</div>
                  {loading && (
                    <div className="bg-muted mt-4 h-32 rounded motion-safe:animate-pulse" />
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {props.footer}
      <Pager table={table} props={props} translate={t} caption={caption} />
    </section>
  );
}
