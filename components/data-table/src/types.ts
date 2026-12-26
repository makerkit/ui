import type {
  ColumnDef,
  SortingState,
  ColumnFiltersState,
  PaginationState,
  RowData,
  Table,
} from "@tanstack/react-table";
import type { HTMLAttributes, ReactNode } from "react";
import type { Preferences } from "./preferences";
import type { BulkSelection, SelectionState } from "./selection";
declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    makerkit?: { label?: string; numeric?: boolean; mobilePriority?: number; className?: string };
  }
}
export type Destination = string | (() => void);
export type Pagination =
  | false
  | {
      mode: "client";
      initialSize?: number;
      value?: PaginationState;
      onChange?: (value: PaginationState) => void;
    }
  | {
      mode: "cursor" | "offset";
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
export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  getRowId: (record: T) => string;
  caption?: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  search?: string;
  columnFilters?: ColumnFiltersState;
  grouping?: string[];
  pagination?: Pagination;
  pageLabels?: Partial<Record<"first" | "previous" | "next" | "last" | "size", string>>;
  selection?: Selection<T>;
  preferences?: Preferences;
  renderRowActions?: (row: T) => ReactNode;
  renderExpandedRow?: (row: T) => ReactNode;
  rowProps?: (row: T) => HTMLAttributes<HTMLTableRowElement>;
  onRowClick?: (row: T) => void;
  renderTools?: (table: Table<T>) => ReactNode;
  loading?: boolean;
  error?: ReactNode;
  retry?: () => void;
  empty?: ReactNode;
  controls?: boolean;
  layout?: "auto" | "stacked" | "table";
}
