import type {
  ColumnDef,
  CellContext,
  HeaderContext,
  SortingState,
  ColumnFiltersState,
  PaginationState,
  RowData,
  Table,
} from '@tanstack/react-table';
import type { HTMLAttributes, ReactNode } from 'react';

import type { Preferences } from './preferences';
import type { BulkSelection, SelectionState } from './selection';
declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> {
    makerkit?: {
      label?: string;
      numeric?: boolean;
      mobilePriority?: number;
      className?: string;
    };
  }
}
export type Destination = string | (() => void);
export type Pagination =
  | false
  | {
      mode: 'client';
      initialSize?: number;
      value?: PaginationState;
      onChange?: (value: PaginationState) => void;
    }
  | {
      mode: 'cursor' | 'offset';
      previous?: Destination;
      next?: Destination;
      first?: Destination;
      last?: Destination;
      summary?: ReactNode;
      total?: number;
      estimated?: boolean;
      page?: PaginationState;
      onSizeChange?: (size: number) => void;
    };
export interface ScopedSelection {
  scope: string;
  state: SelectionState;
}
export interface Selection<T> {
  scope: string;
  pageKey?: string;
  matching?: boolean;
  eligibleTotal?: number;
  canSelect?: (row: T) => boolean;
  label?: (row: T) => string;
  value?: ScopedSelection | null;
  onChange?: (selection: ScopedSelection) => void;
  pending?: boolean;
  renderActions?: (payload: BulkSelection, clear: () => void) => ReactNode;
}
export type TableTranslate = (label: string, count?: number) => string;
export interface StackedRow {
  selected: boolean;
  expanded: boolean;
  /** Visible columns in mobile order, using the same renderers as the table. */
  cells: ReadonlyArray<{ id: string; label: string; content: ReactNode }>;
}
export interface TablePager {
  mode: 'client' | 'offset' | 'cursor';
  page: Readonly<PaginationState> | undefined;
  total: number | undefined;
  estimated: boolean;
  loading: boolean;
  summary: ReactNode;
  size: ReactNode;
  first: ReactNode;
  previous: ReactNode;
  next: ReactNode;
  last: ReactNode;
  /** Available only on complete local data. The index is zero-based. */
  pageCount?: number;
  goToPage?: (index: number) => void;
}
export interface DataTableProps<T> {
  className?: string;
  locale?: string;
  translate?: TableTranslate;
  /** Replace only the built-in toolbar. Return undefined for defaults or null to omit them. */
  renderDefaultTools?: (
    table: Table<T>,
    defaults: ReactNode,
    layout: { stacked: boolean; toggleLayout?: () => void },
  ) => ReactNode;
  data: Array<T>;
  columns: Array<ColumnDef<T>>;
  getRowId: (record: T) => string;
  caption?: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  search?: string;
  columnFilters?: ColumnFiltersState;
  grouping?: Array<string>;
  /** Non-interactive label inside the existing group expansion button. */
  renderGroupLabel?: (context: CellContext<T, unknown>) => ReactNode;
  /** Interactive controls beside the group's expansion button. */
  renderGroupActions?: (context: CellContext<T, unknown>) => ReactNode;
  /** Independent controls beside a leaf column's header in table layout. */
  renderHeaderActions?: (context: HeaderContext<T, unknown>) => ReactNode;
  pagination?: Pagination;
  /** Positive integer choices in menu order. An empty list hides the selector. */
  pageSizes?: ReadonlyArray<number>;
  /** Replace or wrap the navigation contents. Pagination still applies. */
  renderPager?: (pager: TablePager, defaults: ReactNode) => ReactNode;
  pageLabels?: Partial<
    Record<'first' | 'previous' | 'next' | 'last' | 'size', string>
  >;
  selection?: Selection<T>;
  preferences?: Preferences;
  renderRowActions?: (row: T) => ReactNode;
  /** Replace the body of a stacked record, preserving selection and row actions. */
  renderStackedRow?: (record: T, row: StackedRow) => ReactNode;
  renderExpandedRow?: (row: T) => ReactNode;
  rowProps?: (row: T) => HTMLAttributes<HTMLTableRowElement>;
  onRowClick?: (row: T) => void;
  renderTools?: (table: Table<T>) => ReactNode;
  loading?: boolean;
  error?: ReactNode;
  retry?: () => void;
  empty?: ReactNode;
  controls?: boolean;
  layout?: 'auto' | 'stacked' | 'table';
}
