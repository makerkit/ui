import { flexRender, type Row, type Cell } from '@tanstack/react-table';
import { Fragment } from 'react';

import { label } from './controls';
import { useTableState, pinnedCell } from './table-state';
import type { DataTableProps } from './types';
import { asText } from './value-format';

export function rowRenderer<T>(
  session: ReturnType<typeof useTableState<T>>,
  props: DataTableProps<T>,
) {
  const {
    selection,
    renderExpandedRow,
    renderRowActions,
    locale,
    loading,

    picked,
    actions,
    count,
    stacked,
    space,
    t,
    pin,
  } = session;

  function renderCell(cell: Cell<T, unknown>) {
    const { column, row } = cell;

    if (row.getIsGrouped()) {
      if (cell.getIsGrouped()) {
        const context = cell.getContext();
        const groupLabel = props.renderGroupLabel?.(context);
        // TanStack flattens every descendant, including intermediate groups.
        const records = row
          .getLeafRows()
          .filter((child) => !child.getIsGrouped());

        return (
          <>
            <button
              type="button"
              className="font-semibold"
              onClick={row.getToggleExpandedHandler()}
              aria-expanded={row.getIsExpanded()}
            >
              {row.getIsExpanded() ? '▾' : '▸'}{' '}
              {groupLabel === undefined
                ? String(row.groupingValue)
                : groupLabel}{' '}
              ({records.length.toLocaleString(locale)})
            </button>
            {props.renderGroupActions?.(context)}
          </>
        );
      }

      if (!column.columnDef.aggregationFn && !column.columnDef.aggregatedCell) {
        return null;
      }

      return column.columnDef.aggregatedCell
        ? flexRender(column.columnDef.aggregatedCell, cell.getContext())
        : (asText(cell.getValue()) ?? '');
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
        className="hover:bg-secondary size-7 rounded"
        aria-label={t('Details {id}').replace('{id}', () => row.id)}
        aria-expanded={row.getIsExpanded()}
        onClick={row.getToggleExpandedHandler()}
      >
        {row.getIsExpanded() ? '−' : '+'}
      </button>
    );

    const card =
      stacked && !grouped && props.renderStackedRow
        ? props.renderStackedRow(row.original, {
            selected: checked,
            expanded: row.getIsExpanded(),
            cells: ordered.map((cell) => ({
              id: cell.column.id,
              label: label(cell.column),
              content: renderCell(cell),
            })),
          })
        : undefined;

    return (
      <Fragment key={row.id}>
        <tr
          {...attrs}
          data-row={row.id}
          data-selected={checked}
          className={
            (stacked ? 'relative block space-y-2 p-4 ' : '') +
            'group border-b last:border-0 ' +
            (checked || grouped
              ? 'bg-muted '
              : 'bg-background hover:bg-muted/60 ') +
            (attrs?.className ?? '')
          }
          onClick={(event) => {
            if (
              grouped ||
              event.defaultPrevented ||
              !(event.target instanceof Element) ||
              !event.currentTarget.contains(event.target) ||
              event.target.closest(
                'button,a,input,select,textarea,summary,[role=button],[contenteditable],[data-interactive]',
              )
            ) {
              return;
            }

            attrs?.onClick?.(event);

            if (!event.defaultPrevented) {
              props.onRowClick?.(row.original);
            }
          }}
        >
          {selection && (
            <td
              style={pin(-1)}
              className={
                stacked ? 'absolute end-4 top-4' : 'text-center ' + pinnedCell
              }
            >
              {!grouped && (
                <input
                  type="checkbox"
                  className="accent-primary size-4 align-middle"
                  aria-label={t('Select {record}').replace(
                    '{record}',
                    () => selection.label?.(row.original) ?? row.id,
                  )}
                  disabled={
                    selection.pending || loading || !picked.eligible(row)
                  }
                  checked={checked}
                  onChange={() =>
                    picked.dispatch({ type: 'toggle', id: row.id })
                  }
                />
              )}
            </td>
          )}
          {card !== undefined ? (
            <td
              data-slot="data-table-card"
              colSpan={ordered.length || 1}
              className={selection ? 'block pe-8' : 'block'}
            >
              {card}
            </td>
          ) : (
            ordered.map((cell, index) => {
              const { column } = cell;
              const meta = column.columnDef.meta?.makerkit;
              const style = pin(index);
              const raw = grouped ? null : cell.getValue();

              const cellStyle = () => {
                if (stacked) {
                  if (index === 0) {
                    return 'block pe-8 text-base font-semibold';
                  }

                  return 'flex items-center justify-between gap-3';
                }

                return (
                  'px-3 ' + space + (style.position ? ' ' + pinnedCell : '')
                );
              };

              return (
                <td
                  key={cell.id}
                  style={style}
                  className={
                    cellStyle() +
                    (meta?.numeric ? ' text-end tabular-nums' : '') +
                    ' ' +
                    (meta?.className ?? '')
                  }
                >
                  {stacked && index !== 0 && (
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {label(column)}
                    </span>
                  )}
                  <div
                    className="min-w-0 truncate has-[fieldset]:overflow-visible has-[fieldset]:whitespace-normal"
                    title={typeof raw === 'string' ? raw : undefined}
                  >
                    {renderCell(cell)}
                  </div>
                </td>
              );
            })
          )}
          {actions && (
            <td data-interactive="" className={stacked ? 'block' : 'px-2'}>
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
          <tr className={stacked ? 'block' : ''}>
            <td
              colSpan={count}
              className={'bg-muted/40 p-4 ' + (stacked ? 'block' : '')}
            >
              {renderExpandedRow(row.original)}
            </td>
          </tr>
        )}
      </Fragment>
    );
  }

  return renderRow;
}
