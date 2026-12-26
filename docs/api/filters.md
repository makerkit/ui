# @kit/filters

Generated with pnpm api-report.

```ts
export * from "./model";
export * from "./state";
export * from "./builder";
export { Picker, type Decorators, type EditorProps } from "./options";
export * from "./saved";
export * from "./ai-search";

export * from "./query";
export * from "./dates";
export * from "./evaluate";
export * from "./views";
export * from "./url";

export declare const presets: {
    today: string;
    yesterday: string;
    tomorrow: string;
    last7Days: string;
    last30Days: string;
    thisWeek: string;
    lastWeek: string;
    thisMonth: string;
    lastMonth: string;
    thisYear: string;
    lastYear: string;
    next7Days: string;
    next30Days: string;
    thisQuarter: string;
    lastQuarter: string;
    nextQuarter: string;
    monthToDate: string;
    yearToDate: string;
};
export type Days = {
    start: string;
    end: string;
};
export type Preset = {
    label: string;
    range: (today: string) => Days;
};
export interface Clock {
    now: Date;
    zone?: string;
    weekStart?: number;
}
export declare function isDay(value: string): boolean;
export declare function dayInZone(instant: Date, zone?: string): string;
export declare function dayBounds(days: Days, zone?: string): {
    start: Date;
    end: Date;
};
export declare function relativeDays(token: string, { now, zone, weekStart }: Clock, custom?: Record<string, Preset>): Days;

import { type Preset } from "./dates";
export declare const operators: {
    readonly text: readonly ["contains", "notContains", "eq", "neq", "startsWith", "endsWith", "empty", "notEmpty", "isNull", "notNull"];
    readonly number: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly currency: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly percentage: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly boolean: readonly ["true", "false", "isNull", "notNull"];
    readonly select: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly status: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly user: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly relation: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly multi: readonly ["any", "all", "none", "empty", "notEmpty", "isNull", "notNull"];
    readonly tags: readonly ["any", "all", "none", "empty", "notEmpty", "isNull", "notNull"];
    readonly date: readonly ["during", "on", "before", "after", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly dateTime: readonly ["during", "on", "before", "after", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly json: readonly ["hasKey", "containsText", "empty", "notEmpty", "isNull", "notNull"];
};
export type Kind = keyof typeof operators;
export type Operator<K extends Kind = Kind> = (typeof operators)[K][number];
export declare const operatorLabels: Record<Operator, string>;
export declare function arity(op: Operator): "many" | "none" | "one" | "two";
export interface Option {
    value: string;
    label: string;
    disabled?: string;
}
export type LoadOptions = (request: {
    search: string;
    page: number;
    signal: AbortSignal;
}) => Promise<{
    options: Option[];
    more?: boolean;
}>;
export interface Condition {
    field: string;
    operator: Operator;
    values: string[];
}
export interface Group {
    match: "all" | "any";
    rules: (Condition | Group)[];
}
export interface Query {
    version: 1;
    search: string;
    scope: string;
    where: Group;
    sort: {
        id: string;
        desc: boolean;
    }[];
}
export declare function emptyQuery(scope?: string): Query;
export interface Limits {
    depth?: number;
    conditions?: number;
    sortKeys?: readonly string[];
    flat?: boolean;
}
export interface Schema {
    id: string;
    label: string;
    type: Kind;
    operators?: readonly Operator[];
    options?: readonly Option[];
    disabled?: string;
    group?: string;
    frequent?: boolean;
    zone?: string;
    presets?: Record<string, Preset>;
    format?: (value: string) => string;
    loadOptions?: LoadOptions;
    resolve?: (values: string[], signal: AbortSignal) => Promise<Option[]>;
    validate?: (condition: Condition) => string | undefined;
}
export type Field<T> = Omit<Schema, "type" | "operators" | "id"> & ({
    id: Extract<keyof T, string>;
    get?: (row: T) => unknown;
} | {
    id: string;
    get: (row: T) => unknown;
}) & {
    test?: (value: unknown, condition: Condition) => boolean;
} & {
    [K in Kind]: {
        type: K;
        operators?: readonly Operator<K>[];
    };
}[Kind];
export declare function allowed(field: Schema): readonly Operator[];
export declare function defineFilters<T>(fields: readonly Field<T>[]): readonly Field<T>[];
export declare function decimal(raw: string): string;
export declare function compareDecimals(a: string, b: string): -1 | 0 | 1;
export declare function isNumeric(type: Kind): boolean;
export declare function object(value: unknown): value is Record<string, unknown>;
export declare function validateCondition(input: unknown, fields: readonly Schema[]): Condition;
export declare function validateFilters(input: unknown, fields: readonly Schema[], limits?: Limits): Query;
export declare function queryKey(query: Query, membershipOnly?: boolean): string;

import { type Limits, type Query, type Schema } from "./query";
export declare function serializeFilters(query: Query, fields: readonly Schema[], limits?: Limits): string;
export declare function parseFilters(raw: string, fields: readonly Schema[], limits?: Limits): Query;
interface LocationOptions {
    prefix: string;
    reset?: readonly string[];
    limits?: Limits;
}
export declare function writeFilters(params: URLSearchParams, fields: readonly Schema[], value: {
    query?: Query;
    view?: string;
}, { prefix, reset, limits }: LocationOptions): URLSearchParams;
export declare function readFilters(params: URLSearchParams, fields: readonly Schema[], { prefix, limits }: LocationOptions): {
    view: string | undefined;
    query: Query | undefined;
};
export declare function toInternal(query: Query, fields: readonly Schema[], prefix?: string): URLSearchParams;
export declare function fromInternal(params: URLSearchParams, fields: readonly Schema[], prefix?: string): Query;
export {};

import { type Clock } from "./dates";
import { type Field, type Limits, type Query } from "./query";
export declare function compileFilters<T>(fields: readonly Field<T>[], query: Query, settings: Clock & {
    search?: (row: T, term: string) => boolean;
    limits?: Limits;
}): (row: T) => boolean;

import { type Query, type Schema, type Limits } from "./query";
export type ViewAction = "update" | "rename" | "delete" | "duplicate" | "share" | "default" | "pin" | "earlier" | "later";
export type Failure = "duplicate" | "invalid" | "limit" | "conflict" | "deleted" | "denied" | "unavailable" | "failed";
export declare class ViewError extends Error {
    code: Failure;
    constructor(code: Failure, message: string);
}
export interface Definition<P> {
    version: 1;
    query: Query;
    includeSearch: boolean;
    presentation?: P;
}
export interface SavedView<P> {
    id: string;
    name: string;
    revision: string;
    visibility: "personal" | "team" | "system";
    owner?: string;
    description?: string;
    icon?: string;
    definition: Definition<P>;
    actions: readonly ViewAction[];
    pinned?: boolean;
    isDefault?: boolean;
    unavailable?: string;
}
export interface Write<P> {
    action: ViewAction | "create";
    source?: SavedView<P>;
    name: string;
    definition: Definition<P>;
    visibility: "personal" | "team";
}
export declare function validateDefinition<P>(raw: unknown, fields: readonly Schema[], presentation: (value: unknown) => P, limits?: Limits): Definition<P>;
export declare function modified<P>(saved: Definition<P>, query: Query, presentation?: P): boolean;
export declare function checkRevision(expected: string, current?: {
    revision: string;
}): void;

import { type Condition, type Query, type Schema, type Limits } from "./query";
import type { Decorators } from "./options";
export interface FilterSettings {
    fields: readonly Schema[];
    limits?: Limits;
    decorators?: Decorators;
    context?: string;
    shortcuts?: readonly {
        label: string;
        rule: Condition;
    }[];
}
export interface Filters extends FilterSettings {
    query: Query;
    apply: (query: Query) => void;
}
export declare function useFilters(settings: FilterSettings & ({
    value: Query;
    onChange: (query: Query) => void;
} | {
    initial?: Query;
    value?: never;
    onChange?: (query: Query) => void;
})): Filters;

import { type ReactNode } from "react";
import { type Condition } from "./query";
import type { Filters } from "./state";
type Props = {
    filters: Filters;
};
export declare function FilterSearch({ filters, placeholder, delay, inline, }: Props & {
    placeholder?: string;
    delay?: number;
    inline?: boolean;
}): import("react").JSX.Element;
export declare function FilterBuilder({ filters, label }: Props & {
    label?: string;
}): import("react").JSX.Element;
export declare function QuickFilter({ filters, rule, children, }: Props & {
    rule: Condition;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function ActiveFilters({ filters, inline, chipsOnly, }: Props & {
    inline?: boolean;
    chipsOnly?: boolean;
}): import("react").JSX.Element | null;
export {};

import { type Group } from "./query";
import type { Filters } from "./state";
export interface AiSearchProps {
    filters: Filters;
    suggestions?: readonly string[];
    placeholder?: string;
    description?: string;
    /** Return the proposed filter group, or null for a prompt that needs clarification. */
    onSearch: (request: {
        prompt: string;
        current: Group;
        signal: AbortSignal;
    }) => Promise<Group | null>;
}
export declare function AiSearch(props: AiSearchProps): import("react").JSX.Element;

import type { Filters } from "./state";
import { type ReactNode } from "react";
import { type SavedView, type Write } from "./views";
import type { Query } from "./query";
export interface LayoutOption<K extends string> {
    value: K;
    label: string;
    icon?: ReactNode;
    disabled?: string;
}
export declare function ViewSwitcher<K extends string>({ options, value, onChange, compact, label, }: {
    options: readonly LayoutOption<K>[];
    value: K;
    onChange: (value: K) => void;
    compact?: boolean;
    label?: string;
}): import("react").JSX.Element;
export interface SavedViewsProps<P> {
    views: readonly SavedView<P>[];
    activeId: string;
    query: Query;
    presentation?: P;
    onSelect: (view: SavedView<P>) => void;
    onWrite?: (request: Write<P>) => Promise<void>;
    canCreate?: boolean;
    canShare?: boolean;
    limit?: number;
    renderIcon?: (view: SavedView<P>, placement: "tab" | "manager") => ReactNode;
    label?: string;
    filters?: Filters;
    placeholder?: string;
    searchAction?: ReactNode;
}
export declare function SavedViews<P>({ views, activeId, query, presentation, onSelect, onWrite, canCreate, canShare, limit, label, renderIcon, filters, placeholder, searchAction, }: SavedViewsProps<P>): import("react").JSX.Element;

import { type ReactNode } from "react";
import { type Condition, type Schema, type Option } from "./query";
export declare function Picker({ label, items, value, change, inline, }: {
    inline?: boolean;
    label: string;
    items: readonly Option[];
    value: string;
    change: (v: string) => void;
}): import("react").JSX.Element;
export interface EditorProps {
    field: Schema;
    condition: Condition;
    change: (values: string[]) => void;
}
export interface Decorators {
    icon?: (field: Schema) => ReactNode;
    option?: (field: Schema, option: Option) => ReactNode;
    editor?: (props: EditorProps) => ReactNode;
}
export declare function Summary({ field, rule }: {
    field: Schema;
    rule: Condition;
}): import("react").JSX.Element;
export declare function Editor(props: EditorProps & {
    decorators: Decorators;
}): import("react").JSX.Element | null;
```
