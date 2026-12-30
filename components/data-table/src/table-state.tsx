import {
  functionalUpdate,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  createTable,
  type TableOptions,
  type TableState,
  type SortingState,
} from '@tanstack/react-table';
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  useRef,
} from 'react';

import { useLayout } from './layout';
import { usePreferences } from './preferences';
import type { DataTableProps, TableTranslate } from './types';
import { useSelection } from './use-selection';
import { asText } from './value-format';

export function useTableState<T>(props: DataTableProps<T>) {
  'use no memo';

  const {
    columns,
    data,
    getRowId,
    selection,
    renderExpandedRow,
    renderRowActions,
    translate = english,
    locale = 'en-US',
    caption = translate('Records'),
    pagination,
    loading,
    controls = true,
  } = props;

  const server = !!pagination && pagination.mode !== 'client';

  const local =
    pagination && pagination.mode === 'client' ? pagination : undefined;

  const [sort, setSort] = useState<SortingState>([]);

  const [page, setPage] = useState({
    pageIndex: 0,
    pageSize: local?.initialSize ?? 25,
  });

  const [full, setFull] = useState(false);

  const { view, save, reset } = usePreferences(columns, props.preferences);

  const sorting = props.sorting ?? sort;

  // Group controls must stay reachable even when a saved view hid their field.
  const visibility = { ...view.columnVisibility };

  for (const id of props.grouping ?? []) {
    delete visibility[id];
  }

  const current = local?.value ?? page;

  // Invalidate accessor caches when callers replace column definitions.
  const { records, definitions } = useMemo(
    () => ({ records: data.slice(), definitions: columns }),
    [data, columns],
  );

  const options: TableOptions<T> = {
    data: records,
    columns: definitions,
    getRowId,
    defaultColumn,
    state: {
      ...view,
      columnVisibility: visibility,
      sorting,
      pagination: current,
      globalFilter: props.search ?? '',
      columnFilters: props.columnFilters ?? emptyFilters,
      grouping: props.grouping ?? emptyFilters,
    },
    onSortingChange: (update) => {
      if (!controls || loading || (server && !props.onSortingChange)) {
        return;
      }

      const next = functionalUpdate(update, sorting);

      if (!props.sorting) {
        setSort(next);
      }

      props.onSortingChange?.(next);
    },
    onPaginationChange: (update) => {
      const next = functionalUpdate(update, current);

      if (!local?.value) {
        setPage(next);
      }

      local?.onChange?.(next);
    },
    onColumnVisibilityChange: (update) =>
      save({
        ...view,
        columnVisibility: functionalUpdate(update, view.columnVisibility),
      }),
    onColumnSizingChange: (update) =>
      save({
        ...view,
        columnSizing: functionalUpdate(update, view.columnSizing),
      }),
    onColumnOrderChange: (update) =>
      save({
        ...view,
        columnOrder: functionalUpdate(update, view.columnOrder),
      }),
    onColumnPinningChange: (update) =>
      save({
        ...view,
        columnPinning: functionalUpdate(update, view.columnPinning),
      }),
    enableSorting: controls && (!server || !!props.onSortingChange) && !loading,
    enableColumnResizing: controls,
    columnResizeMode: 'onEnd',
    manualSorting: server,
    manualPagination: server || pagination === false,
    manualFiltering: server,
    autoResetPageIndex: false,
    autoResetExpanded: false,
    groupedColumnMode: false,
    paginateExpandedRows: server || pagination === false,
    getRowCanExpand: (row) => row.getIsGrouped() || !!renderExpandedRow,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  };
  // Retain the instance and uncontrolled state (expansion and sizing) across renders.
  const [table] = useState(() =>
    createTable<T>({
      renderFallbackValue: null,
      onStateChange: () => {},
      ...options,
      state: options.state ?? {},
    }),
  );

  const [internal, setInternal] = useState<TableState>(
    () => table.initialState,
  );

  table.setOptions((previous) => ({
    ...previous,
    ...options,
    state: { ...internal, ...options.state },
    onStateChange: setInternal,
  }));

  const query = JSON.stringify(
    [props.search, props.columnFilters, sorting, props.grouping],
    (_, value: unknown) => (typeof value === 'bigint' ? String(value) : value),
  );

  const previous = useRef(query);

  const last = Math.max(0, table.getPageCount() - 1);

  useEffect(() => {
    if (!server && pagination !== false && !loading) {
      const target =
        query !== previous.current ? 0 : Math.min(current.pageIndex, last);

      if (target !== current.pageIndex) {
        table.setPageIndex(target);
      }

      previous.current = query;
    }
  }, [query, current.pageIndex, last, server, pagination, loading, table]);

  const rows = table.getRowModel().rows;

  const picked = useSelection(selection, rows);

  const visible = [
    ...table.getLeftVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getRightVisibleLeafColumns(),
  ];

  const leading = Number(!!selection);

  const left = leading + table.getLeftVisibleLeafColumns().length;

  const right = table.getRightVisibleLeafColumns().length;

  const actions = !!renderExpandedRow || !!renderRowActions;

  const count = visible.length + leading + Number(actions);

  const widths = [
    ...(selection ? [42] : []),
    ...visible.map((c) => c.getSize()),
    ...(actions ? [renderExpandedRow && renderRowActions ? 108 : 68] : []),
  ];

  const layout = props.layout ?? 'auto';

  const { root, narrow } = useLayout(left, right, {
    signature: JSON.stringify([
      widths,
      layout,
      full,
      view.density,
      visible.map((c) => c.id),
    ]),
    trailing: Number(actions),
  });

  const stacked =
    layout === 'stacked' || (layout === 'auto' && narrow && !full);

  const space = {
    comfortable: 'py-4',
    compact: 'py-1.5',
    standard: 'py-2.5',
  }[view.density];

  const t: TableTranslate = (label, count) => {
    const text = translate(label, count);

    return count === undefined
      ? text
      : text.replace('{count}', count.toLocaleString(locale));
  };

  const selected =
    picked.count === undefined
      ? t('All matching selected')
      : t('{count} selected', picked.count);

  const clear = () => picked.dispatch({ type: 'clear' });

  const all = selection && (
    <input
      type="checkbox"
      aria-label={t('Select page')}
      className="accent-primary size-4 align-middle"
      disabled={loading || selection.pending || !picked.pageIds.length}
      checked={picked.page === 'all'}
      ref={(node) => {
        if (node) {
          node.indeterminate = picked.page === 'some';
        }
      }}
      onChange={() =>
        picked.dispatch({ type: 'togglePage', pageIds: picked.pageIds })
      }
    />
  );

  function pin(index: number): CSSProperties {
    if (stacked) {
      return {};
    }

    const i = index + leading;

    if (i < left) {
      return {
        position: 'sticky',
        left: 'var(--pin-' + i + ',auto)',
        boxShadow: i === left - 1 ? 'var(--pin-left-shadow, none)' : undefined,
        zIndex: 1,
      };
    }

    if (i >= leading + visible.length - right && index < visible.length) {
      return {
        position: 'sticky',
        right: 'var(--pin-' + i + ',auto)',
        boxShadow:
          index === visible.length - right
            ? 'var(--pin-right-shadow, none)'
            : undefined,
        zIndex: 1,
      };
    }

    return {};
  }

  return {
    selection,
    renderExpandedRow,
    renderRowActions,
    locale,
    caption,
    loading,
    controls,
    full,
    setFull,
    view,
    save,
    reset,
    sorting,
    current,
    records,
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
    space,
    t,
    selected,
    clear,
    all,
    pin,
  };
}

export const english: TableTranslate = (label) => label;

export const pinnedCell =
  'bg-background/75 backdrop-blur-md group-hover:bg-muted/65 group-data-[selected=true]:bg-muted/80';

const defaultColumn = {
  minSize: 80,
  size: 160,
  maxSize: 1200,
  cell: ({ getValue }: { getValue: () => unknown }) =>
    asText(getValue()) ?? '—',
};

const emptyFilters: Array<never> = [];
