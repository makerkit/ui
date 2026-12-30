import type { Table } from '@tanstack/react-table';
import { useLayoutEffect, useRef } from 'react';

import { TableSelect } from './table-select';
import type { DataTableProps, Destination, TableTranslate } from './types';

export function Pager<T>({
  table,
  props,
  translate: t,
  caption,
}: {
  table: Table<T>;
  props: DataTableProps<T>;
  translate: TableTranslate;
  caption: string;
}) {
  'use no memo';

  const { pagination: config, pageLabels: labels, loading } = props;

  const isCurrent = useCurrentView({});

  if (config === false) {
    return null;
  }

  const server = config && config.mode !== 'client' ? config : undefined;
  const page = server ? server.page : table.getState().pagination;
  const total = server ? server.total : table.getFilteredRowModel().rows.length;
  const size = server ? server.onSizeChange : table.setPageSize;

  function control(
    key: 'first' | 'previous' | 'next' | 'last',
    action: Destination | undefined,
  ) {
    const name = labels?.[key] ?? t(key[0]?.toUpperCase() + key.slice(1));

    const style =
      'rounded-md border bg-background px-2 py-1.5 hover:bg-muted disabled:opacity-50';

    if (server && !action && (key === 'first' || key === 'last')) {
      return null;
    }

    return typeof action === 'string' && !loading ? (
      <a className={style} href={action}>
        {name}
      </a>
    ) : (
      <button
        type="button"
        className={style}
        disabled={loading || typeof action !== 'function'}
        onClick={typeof action === 'function' ? action : undefined}
      >
        {name}
      </button>
    );
  }

  const prev = table.getCanPreviousPage(),
    next = table.getCanNextPage();

  const actions = server ?? {
    first: prev ? table.firstPage : undefined,
    previous: prev ? table.previousPage : undefined,
    next: next ? table.nextPage : undefined,
    last: next ? table.lastPage : undefined,
  };

  const sizes = props.pageSizes
    ? [
        ...new Set(
          props.pageSizes.filter((n) => Number.isSafeInteger(n) && n > 0),
        ),
      ]
    : [...new Set([10, 25, 50, 100, ...(page ? [page.pageSize] : [])])].sort(
        (a, b) => a - b,
      );

  const summary = (
    <span className="text-muted-foreground me-auto">
      {server?.summary ?? (
        <>
          {page && total !== 0 && (
            <>{t('Page {count}', page.pageIndex + 1)} · </>
          )}
          {total !== undefined ? (
            <>
              {t(
                server?.estimated ? 'About {count} records' : '{count} records',
                total,
              )}
            </>
          ) : (
            <>{t('{count} shown', props.data.length)}</>
          )}
        </>
      )}
    </span>
  );

  const selector =
    page && size && sizes.length > 0 ? (
      <div className="flex items-center gap-2">
        {labels?.size ?? t('Rows')}{' '}
        <TableSelect
          label={labels?.size ?? t('Rows')}
          disabled={!!loading}
          value={String(page.pageSize)}
          onChange={(value) => {
            if (!loading && sizes.includes(Number(value))) {
              size(Number(value));
            }
          }}
          options={sizes.map(String)}
        />
      </div>
    ) : null;

  const parts = {
    summary,
    size: selector,
    first: control('first', actions.first),
    previous: control('previous', actions.previous),
    next: control('next', actions.next),
    last: control('last', actions.last),
  };

  const defaults = (
    <>
      {parts.summary}
      {parts.size}
      {parts.first}
      {parts.previous}
      {parts.next}
      {parts.last}
    </>
  );

  const pageCount = server ? undefined : table.getPageCount();

  const custom = props.renderPager?.(
    {
      ...parts,
      page,
      total,
      mode: server?.mode ?? 'client',
      estimated: !!server?.estimated,
      loading: !!loading,
      ...(pageCount === undefined ? {} : { pageCount }),
      ...(loading || pageCount === undefined
        ? {}
        : {
            goToPage(index: number) {
              if (
                isCurrent() &&
                Number.isInteger(index) &&
                index >= 0 &&
                index < pageCount
              ) {
                table.setPageIndex(index);
              }
            },
          }),
    },
    defaults,
  );

  if (custom === null) {
    return null;
  }

  return (
    <nav
      data-slot="data-table-pager"
      aria-label={t('{caption} pagination').replace('{caption}', () => caption)}
      className="flex flex-wrap items-center gap-2 py-3 text-xs tabular-nums"
    >
      {custom === undefined ? defaults : custom}
    </nav>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
