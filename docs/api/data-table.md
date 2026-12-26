# @kit/data-table

Generated with pnpm api-report.

```ts
export { DataTable } from "./table";
export type { DataTableProps, Destination, Pagination, Selection, ScopedSelection } from "./types";
export type { Preferences, TableView } from "./preferences";
export type { ViewStorage } from "./view-store";
export type { ColumnDef, SortingState, PaginationState, ColumnFiltersState, Table, CellContext, } from "@tanstack/react-table";
export { type BulkSelection, type SelectionState, selectionReducer, toBulkSelection, isSelected, NOTHING_SELECTED, } from "./selection";
export { EditableCell, type EditProps } from "./editor";
export { TextCell, PersonCell, CopyCell, LinkCell, ValueCell, ProgressCell, StatusCell, } from "./cells";
export { formatValue, type ValueFormat } from "./value-format";
export { TableSelect } from "./table-select";

import type { ColumnDef, SortingState, ColumnFiltersState, PaginationState, RowData, Table } from "@tanstack/react-table";
import type { HTMLAttributes, ReactNode } from "react";
import type { Preferences } from "./preferences";
import type { BulkSelection, SelectionState } from "./selection";
declare module "@tanstack/react-table" {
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
export type Pagination = false | {
    mode: "client";
    initialSize?: number;
    value?: PaginationState;
    onChange?: (value: PaginationState) => void;
} | {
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

import type { ColumnDef, ColumnPinningState, ColumnSizingState, VisibilityState } from "@tanstack/react-table";
import { type ViewStorage } from "./view-store";
export interface TableView {
    density: "compact" | "standard" | "comfortable";
    columnOrder: string[];
    columnSizing: ColumnSizingState;
    columnVisibility: VisibilityState;
    columnPinning: ColumnPinningState;
}
export interface Preferences {
    key?: string;
    storage?: ViewStorage;
    defaults?: Partial<TableView>;
    value?: TableView;
    onChange?: (next: TableView) => void;
}
export declare function normalizeView<T>(columns: ColumnDef<T>[], raw: unknown): TableView;
export declare function usePreferences<T>(columns: ColumnDef<T>[], options?: Preferences): {
    view: TableView;
    save: (next?: Partial<TableView>) => void;
    reset: () => void;
};

export type BulkSelection = {
    mode: "ids";
    ids: Array<string>;
} | {
    mode: "matching";
    except: Array<string>;
};
export type SelectionState = {
    mode: "ids";
    ids: ReadonlySet<string>;
} | {
    mode: "matching";
    except: ReadonlySet<string>;
};
export type SelectionAction = {
    type: "toggle";
    id: string;
} | {
    type: "togglePage";
    pageIds: ReadonlyArray<string>;
} | {
    type: "selectMatching";
} | {
    type: "clear";
};
export declare const NOTHING_SELECTED: SelectionState;
export declare function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState;
export declare function isSelected(state: SelectionState, id: string): boolean;
/** Whether the page's rows are all, some or none of the selection. */
export declare function pageState(state: SelectionState, pageIds: ReadonlyArray<string>): "none" | "some" | "all";
/** How many rows the selection covers (all matching: the total less those left out). */
export declare function selectedCount(state: SelectionState, total: number): number;
/** What a bulk action receives. */
export declare function toBulkSelection(state: SelectionState): BulkSelection;

import { type ReactNode } from "react";
import { type ValueFormat, type ValueFormatLabels } from "./value-format";
export declare function ValueCell({ empty, ...props }: {
    value: unknown;
    format: ValueFormat;
    locale?: string;
    labels?: ValueFormatLabels;
    empty?: ReactNode;
}): string | number | bigint | boolean | Iterable<ReactNode> | Promise<string | number | bigint | boolean | Iterable<ReactNode> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | import("react").ReactPortal | null | undefined> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | null;
export declare function TextCell({ value }: {
    value: string;
}): import("react").JSX.Element;
export declare function CopyCell({ value }: {
    value: string;
}): import("react").JSX.Element;
export declare function PersonCell({ name, src }: {
    name: string;
    src?: string;
}): import("react").JSX.Element;
export declare function StatusCell({ children, dot, badge, }: {
    children: ReactNode;
    dot?: string;
    badge?: boolean;
}): import("react").JSX.Element;
export declare function LinkCell({ value, email }: {
    value: string;
    email?: boolean;
}): string | import("react").JSX.Element;
export declare function ProgressCell({ value, max, label, }: {
    value: number;
    max?: number;
    label: string;
}): import("react").JSX.Element;

import { type ReactNode } from "react";
export interface EditProps {
    label: string;
    value: string;
    version?: string | number;
    type?: "number" | "text";
    options?: readonly string[];
    children?: ReactNode;
    readOnly?: boolean;
    presentation?: "inline" | "popover";
    renderInput?: (value: string, change: (next: string) => void) => ReactNode;
    validate?: (draft: string) => string | undefined;
    commit: (draft: string, version: string | number | undefined) => Promise<void>;
}
export declare function EditableCell(props: EditProps): string | number | bigint | boolean | import("react").JSX.Element | Iterable<ReactNode> | Promise<string | number | bigint | boolean | Iterable<ReactNode> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | import("react").ReactPortal | null | undefined> | undefined;

import type { ReactNode } from "react";
export declare function TableSelect({ label, value, options, onChange, placeholder, children, title, disabled, autoFocus, className, }: {
    label: string;
    value: string | null;
    options: readonly (string | {
        value: string;
        label: string;
    })[];
    onChange: (value: string) => void;
    placeholder?: string;
    children?: ReactNode;
    title?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    className?: string;
}): import("react").JSX.Element;

import type { TableView } from "./preferences";
export interface ViewStorage {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    subscribe?: (key: string, refresh: () => void) => () => void;
}
export declare function createTableViewStore({ key, defaults, storage, }: {
    key?: string | undefined;
    storage?: ViewStorage | undefined;
    defaults: TableView | null;
}): {
    getServerSnapshot: () => TableView | null;
    getSnapshot: () => unknown;
    subscribe: (listener: () => void) => () => void;
    set: (view: TableView) => void;
};

export type ValueFormat = {
    type: "text";
} | {
    type: "number";
    options?: Intl.NumberFormatOptions;
} | {
    type: "currency";
    currency: string;
    minorDigits?: number;
} | {
    type: "date";
    time?: boolean;
    zone?: string;
} | {
    type: "boolean";
};
export type ValueFormatLabels = {
    yes: string;
    no: string;
};
export declare function numberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat;
export declare function dateFormat(locale: string, time?: boolean, zone?: string): Intl.DateTimeFormat;
export declare function asText(value: unknown): string | null;
/**
 * A value as text for its format; null when there is none (null, undefined
 * or ''). A value that doesn't fit its format is shown as it is.
 */
export declare function formatValue({ value, format, locale, labels, }: {
    value: unknown;
    format: ValueFormat;
    locale?: string;
    labels?: ValueFormatLabels;
}): string | null;

import type { DataTableProps } from "./types";
export declare function DataTable<T>(props: DataTableProps<T>): import("react").JSX.Element;
```
