import { TableSelect } from "./table-select";
import { asText } from "./value-format";
import { Fragment, useEffect, useMemo, useState, type CSSProperties, Suspense } from "react";
import {
  flexRender,
  functionalUpdate,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
  type Row,
  type Cell,
} from "@tanstack/react-table";
import { Button } from "@kit/ui/button";
import { useLayout } from "./layout";
import { useSelection } from "./use-selection";
import { ColumnManager, label, Resize } from "./controls";
import { usePreferences } from "./preferences";
import { Pager } from "./pager";
import type { DataTableProps } from "./types";

const pinnedCell =
  "bg-background/75 backdrop-blur-md group-hover:bg-muted/65 group-data-[selected=true]:bg-muted/80";
const pinnedHeader = "bg-muted/75 backdrop-blur-md";
const emptyFilters: never[] = [];
const defaultColumn = {
  minSize: 80,
  size: 160,
  maxSize: 1200,
  cell: ({ getValue }: { getValue: () => unknown }) => asText(getValue()) ?? "—",
};
export function DataTable<T>(props: DataTableProps<T>) {
  return (
    <Suspense fallback={<div role="status">Loading records…</div>}>
      <TableContent {...props} />
    </Suspense>
  );
}
function TableContent<T>(props: DataTableProps<T>) {
  "use no memo";
  const {
    columns,
    data,
    getRowId,
    selection,
    renderExpandedRow,
    renderRowActions,
    caption = "Records",
    pagination,
    loading,
    controls = true,
  } = props;
  const server = !!pagination && pagination.mode !== "client";
  const local = pagination && pagination.mode === "client" ? pagination : undefined;
  const [sort, setSort] = useState<SortingState>([]);
  const [page, setPage] = useState({ pageIndex: 0, pageSize: local?.initialSize ?? 25 });
  const [full, setFull] = useState(false);
  const { view, save, reset } = usePreferences(columns, props.preferences);
  const sorting = props.sorting ?? sort;
  // Group controls must stay reachable even when a saved view hid their field.
  const visibility = { ...view.columnVisibility };
  for (const id of props.grouping ?? []) delete visibility[id];
  const current = local?.value ?? page;
  // Invalidate accessor caches when callers replace column definitions.
  const records = useMemo(() => data.slice(), [data, columns]);
  const table = useReactTable({
    data: records,
    columns,
    getRowId,
    defaultColumn,
    state: {
      ...view,
      columnVisibility: visibility,
      sorting,
      pagination: current,
      globalFilter: props.search ?? "",
      columnFilters: props.columnFilters ?? emptyFilters,
      grouping: props.grouping ?? emptyFilters,
    },
    onSortingChange: (update) => {
      const next = functionalUpdate(update, sorting);
      if (!props.sorting) setSort(next);
      props.onSortingChange?.(next);
    },
    onPaginationChange: (update) => {
      const next = functionalUpdate(update, current);
      if (!local?.value) setPage(next);
      local?.onChange?.(next);
    },
    onColumnVisibilityChange: (update) =>
      save({ ...view, columnVisibility: functionalUpdate(update, view.columnVisibility) }),
    onColumnSizingChange: (update) =>
      save({ ...view, columnSizing: functionalUpdate(update, view.columnSizing) }),
    onColumnOrderChange: (update) =>
      save({ ...view, columnOrder: functionalUpdate(update, view.columnOrder) }),
    onColumnPinningChange: (update) =>
      save({ ...view, columnPinning: functionalUpdate(update, view.columnPinning) }),
    enableSorting: controls && (!server || !!props.onSortingChange) && !loading,
    enableColumnResizing: controls,
    columnResizeMode: "onEnd",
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
  });
  const query = JSON.stringify(
    [props.search, props.columnFilters, sorting, props.grouping],
    (_, value: unknown) => (typeof value === "bigint" ? String(value) : value),
  );
  const [previous, setPrevious] = useState(query);
  const last = Math.max(0, table.getPageCount() - 1);
  useEffect(() => {
    if (!server && pagination !== false && !loading) {
      const target = query !== previous ? 0 : Math.min(current.pageIndex, last);
      if (target !== current.pageIndex) table.setPageIndex(target);
      setPrevious(query);
    }
  }, [query, previous, current.pageIndex, last, server, pagination, loading, table]);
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
  const layout = props.layout ?? "auto";
  const { root, narrow } = useLayout(
    left,
    right,
    JSON.stringify([widths, layout, full, view.density, visible.map((c) => c.id)]),
    Number(actions),
  );
  const stacked = layout === "stacked" || (layout === "auto" && narrow && !full);
  const space =
    view.density === "comfortable" ? "py-4" : view.density === "compact" ? "py-1.5" : "py-2.5";
  const selected =
    picked.count === undefined ? "All matching" : picked.count.toLocaleString("en-US");
  const clear = () => picked.dispatch({ type: "clear" });
  const all = selection && (
    <input
      type="checkbox"
      aria-label="Select page"
      className="size-4 align-middle accent-primary"
      disabled={loading || selection.pending || !picked.pageIds.length}
      checked={picked.page === "all"}
      ref={(node) => {
        if (node) node.indeterminate = picked.page === "some";
      }}
      onChange={() => picked.dispatch({ type: "togglePage", pageIds: picked.pageIds })}
    />
  );
  function pin(index: number): CSSProperties {
    if (stacked) return {};
    const i = index + leading;
    if (i < left)
      return {
        position: "sticky",
        left: "var(--pin-" + i + ",auto)",
        boxShadow: i === left - 1 ? "var(--pin-left-shadow, none)" : undefined,
        zIndex: 1,
      };
    if (i >= leading + visible.length - right && index < visible.length)
      return {
        position: "sticky",
        right: "var(--pin-" + i + ",auto)",
        boxShadow: index === visible.length - right ? "var(--pin-right-shadow, none)" : undefined,
        zIndex: 1,
      };
    return {};
  }
  function renderCell(cell: Cell<T, unknown>) {
    const { column, row } = cell;
    if (row.getIsGrouped()) {
      if (cell.getIsGrouped())
        return (
          <button
            type="button"
            className="font-semibold"
            onClick={row.getToggleExpandedHandler()}
            aria-expanded={row.getIsExpanded()}
          >
            {row.getIsExpanded() ? "▾" : "▸"} {String(row.groupingValue)} (
            {row.getLeafRows().length})
          </button>
        );
      if (!column.columnDef.aggregationFn && !column.columnDef.aggregatedCell) return null;
      return column.columnDef.aggregatedCell
        ? flexRender(column.columnDef.aggregatedCell, cell.getContext())
        : (asText(cell.getValue()) ?? "");
    }
    return flexRender(column.columnDef.cell, cell.getContext());
  }
  function renderRow(row: Row<T>) {
    const grouped = row.getIsGrouped();
    const checked = picked.isSelected(row);
    const attrs = grouped ? undefined : props.rowProps?.(row.original);
    const cells = row.getVisibleCells();
    const ordered = stacked
      ? [...cells].sort(
          (a, b) =>
            (a.column.columnDef.meta?.makerkit?.mobilePriority ?? 100) -
            (b.column.columnDef.meta?.makerkit?.mobilePriority ?? 100),
        )
      : cells;
    const expand = !grouped && renderExpandedRow && (
      <button
        type="button"
        className="size-7 rounded hover:bg-secondary"
        aria-label={"Details " + row.id}
        aria-expanded={row.getIsExpanded()}
        onClick={row.getToggleExpandedHandler()}
      >
        {row.getIsExpanded() ? "−" : "+"}
      </button>
    );
    return (
      <Fragment key={row.id}>
        <tr
          {...attrs}
          data-row={row.id}
          data-selected={checked}
          className={
            (stacked ? "relative block space-y-2 p-4 " : "") +
            "group border-b last:border-0 " +
            (checked || grouped ? "bg-muted " : "bg-background hover:bg-muted/60 ") +
            (attrs?.className ?? "")
          }
          onClick={(event) => {
            if (
              grouped ||
              event.defaultPrevented ||
              !(event.target instanceof Element) ||
              !event.currentTarget.contains(event.target) ||
              event.target.closest(
                "button,a,input,select,textarea,summary,[role=button],[contenteditable],[data-interactive]",
              )
            )
              return;
            attrs?.onClick?.(event);
            if (!event.defaultPrevented) props.onRowClick?.(row.original);
          }}
        >
          {selection && (
            <td
              style={pin(-1)}
              className={stacked ? "absolute top-4 end-4" : "text-center " + pinnedCell}
            >
              {!grouped && (
                <input
                  type="checkbox"
                  className="size-4 align-middle accent-primary"
                  aria-label={"Select " + (selection.label?.(row.original) ?? row.id)}
                  disabled={selection.pending || loading || !picked.eligible(row)}
                  checked={checked}
                  onChange={() => picked.dispatch({ type: "toggle", id: row.id })}
                />
              )}
            </td>
          )}
          {ordered.map((cell, index) => {
            const { column } = cell;
            const meta = column.columnDef.meta?.makerkit;
            const style = pin(index);
            const raw = grouped ? null : cell.getValue();
            return (
              <td
                key={cell.id}
                style={style}
                className={
                  (stacked
                    ? index === 0
                      ? "block pe-8 text-base font-semibold"
                      : "flex items-center justify-between gap-3"
                    : "px-3 " + space + (style.position ? " " + pinnedCell : "")) +
                  (meta?.numeric ? " text-end tabular-nums" : "") +
                  " " +
                  (meta?.className ?? "")
                }
              >
                {stacked && index !== 0 && (
                  <span className="shrink-0 text-xs text-muted-foreground">{label(column)}</span>
                )}
                <div
                  className="min-w-0 truncate has-[fieldset]:overflow-visible has-[fieldset]:whitespace-normal"
                  title={typeof raw === "string" ? raw : undefined}
                >
                  {renderCell(cell)}
                </div>
              </td>
            );
          })}
          {actions && (
            <td data-interactive="" className={stacked ? "block" : "px-2"}>
              {!grouped && (
                <div className="flex items-center justify-end gap-1">
                  {expand}
                  {renderRowActions?.(row.original)}
                </div>
              )}
            </td>
          )}
        </tr>
        {!grouped && row.getIsExpanded() && renderExpandedRow && (
          <tr className={stacked ? "block" : ""}>
            <td colSpan={count} className={"bg-muted/40 p-4 " + (stacked ? "block" : "")}>
              {renderExpandedRow(row.original)}
            </td>
          </tr>
        )}
      </Fragment>
    );
  }
  const headers = table.getHeaderGroups();
  const sortable = visible.filter((c) => c.getCanSort());
  const status =
    !rows.length &&
    (loading
      ? "Loading records…"
      : props.error
        ? null
        : (props.empty ??
          (props.search || props.columnFilters?.length
            ? "No matching records"
            : "No records yet")));
  return (
    <section className="min-w-0 text-sm text-foreground" aria-label={caption}>
      {(controls || props.toolbar || props.renderTools) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {props.toolbar}
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {props.renderTools?.(table)}
            {controls && (
              <>
                {layout === "auto" && narrow && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setFull(!full)}>
                    {full ? "Stack" : "Table"}
                  </Button>
                )}
                <div
                  className={
                    sortable.length
                      ? "flex items-center gap-1 rounded-lg border bg-background p-px text-foreground/80"
                      : "contents"
                  }
                >
                  {sortable.length > 0 && (
                    <TableSelect
                      label="Sort records"
                      title={
                        sorting.length
                          ? "Sort records · " + sorting.length + " active"
                          : "Sort records"
                      }
                      className={
                        "relative size-7 justify-center data-placeholder:text-foreground/80 rounded-md border-0 p-0 shadow-none hover:bg-muted hover:text-foreground aria-expanded:bg-muted data-[size=default]:h-7 dark:bg-transparent [&>svg:last-child]:hidden " +
                        (sorting.length
                          ? "bg-secondary text-secondary-foreground dark:bg-secondary"
                          : "")
                      }
                      value={null}
                      options={[
                        { value: "clear", label: "Clear sorting" },
                        ...sortable.flatMap((c, i) => [
                          { value: i + "-asc", label: label(c) + " ↑" },
                          { value: i + "-desc", label: label(c) + " ↓" },
                        ]),
                      ]}
                      onChange={(value) => {
                        if (value === "clear") table.resetSorting();
                        else {
                          const [i, dir] = value.split("-");
                          sortable[Number(i)]?.toggleSorting(dir === "desc", true);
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
                          <span className="absolute -top-0.5 -end-1 grid min-w-3.5 h-3.5 place-items-center rounded-full bg-primary px-0.5 text-[10px] font-semibold text-primary-foreground">
                            {sorting.length}
                          </span>
                        )}
                      </span>
                    </TableSelect>
                  )}
                  <ColumnManager table={table} view={view} save={save} reset={reset} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {selection && picked.count !== 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-3 rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">
          <span role="status">{selected} selected</span>
          {picked.matching &&
            picked.page === "all" &&
            picked.state.mode === "ids" &&
            (selection.eligibleTotal === undefined ||
              selection.eligibleTotal > picked.state.ids.size) && (
              <button
                type="button"
                className="underline"
                disabled={selection.pending || loading}
                onClick={() => picked.dispatch({ type: "selectMatching" })}
              >
                Select all {selection.eligibleTotal?.toLocaleString("en-US")} matching
              </button>
            )}
          <button type="button" disabled={selection.pending} className="underline" onClick={clear}>
            Clear
          </button>
          <div className="ms-auto">{selection.renderActions?.(picked.payload(), clear)}</div>
        </div>
      )}
      {props.error && (
        <div role="alert" className="mb-2 flex items-center gap-3 rounded-md border p-3">
          {props.error}
          {props.retry && (
            <Button type="button" variant="outline" size="sm" onClick={props.retry}>
              Retry
            </Button>
          )}
        </div>
      )}
      {loading && rows.length > 0 && (
        <div role="status" className="pb-2 text-xs">
          Refreshing…
        </div>
      )}
      {stacked && all && <label className="mb-2 flex items-center gap-2">{all} Select page</label>}
      <div
        ref={root}
        className="isolate max-h-[72dvh] overflow-auto rounded-lg border bg-background"
        aria-busy={loading}
      >
        <table
          className={
            "w-full border-separate border-spacing-0 " + (stacked ? "block" : "table-fixed")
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
              stacked ? "sr-only" : "sticky top-0 z-10 bg-muted text-xs text-foreground/80"
            }
          >
            {headers.map((group) => (
              <tr key={group.id}>
                {selection && (
                  <th scope="col" className={"border-b " + pinnedHeader} style={pin(-1)}>
                    {group.depth === headers.length - 1 && !stacked ? all : ""}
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
                  return (
                    <th
                      scope={leaf ? "col" : "colgroup"}
                      key={header.id}
                      colSpan={header.colSpan}
                      className={
                        "relative border-b px-3 py-2.5 font-medium " +
                        (placement?.position ? pinnedHeader + " " : "bg-muted ") +
                        (c.columnDef.meta?.makerkit?.numeric ? "text-end" : "text-start")
                      }
                      style={placement}
                      aria-sort={
                        dir && c.getSortIndex() === 0
                          ? dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      {c.getCanSort() && !stacked && leaf ? (
                        <button
                          type="button"
                          className="max-w-full truncate align-middle hover:text-foreground"
                          onClick={c.getToggleSortingHandler()}
                          aria-label={
                            "Sort " +
                            label(c) +
                            (dir ? " " + dir + " priority " + (c.getSortIndex() + 1) : "")
                          }
                        >
                          {title}
                          {dir && (dir === "asc" ? " ↑" : " ↓")}
                          {dir && sorting.length > 1 && c.getSortIndex() + 1}
                        </button>
                      ) : (
                        title
                      )}
                      {leaf && !stacked && <Resize header={header} table={table} />}
                    </th>
                  );
                })}
                {actions && (
                  <th scope="col" className="border-b">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody
            className={
              stacked
                ? "block divide-y"
                : "divide-y [&_td]:border-b [&_tr:last-child_td]:border-b-0"
            }
          >
            {rows.map(renderRow)}
            {status && (
              <tr>
                <td colSpan={count} className="p-10 text-center text-muted-foreground">
                  <div role="status">{status}</div>
                  {loading && (
                    <div className="mt-4 h-32 rounded bg-muted motion-safe:animate-pulse" />
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {props.footer}
      <Pager table={table} props={props} />
    </section>
  );
}
