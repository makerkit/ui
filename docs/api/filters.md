# @kit/filters

Generated with pnpm api-report.

```ts
export * from './model';
export { useFilters, type FilterSettings, type Filters, type FilterTranslate, } from './state';
export * from './builder';
export { Picker, type Decorators, type EditorProps } from './options';
export * from './saved';
export * from './ai-search';

export * from './query';
export * from './dates';
export * from './evaluate';
export * from './views';
export * from './url';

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
/** Explicit-offset ISO timestamps only. Never infer the runtime's local zone. */
export declare function instantTime(value: unknown): number | undefined;
export declare function dayInZone(instant: Date, zone?: string): string;
export declare function dayBounds(days: Days, zone?: string): {
    start: Date;
    end: Date;
};
export declare function relativeDays(token: string, { now, zone, weekStart }: Clock, custom?: Record<string, Preset>): Days;

import { type Preset } from './dates';
declare const instants: readonly ['atInstant', 'beforeInstant', 'afterInstant', 'betweenInstants'];
export declare const operators: {
    readonly text: readonly ["contains", "notContains", "eq", "neq", "startsWith", "endsWith", "empty", "notEmpty", "isNull", "notNull"];
    readonly number: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly currency: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly percentage: readonly ["eq", "neq", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly boolean: readonly ['true', 'false', 'isNull', 'notNull'];
    readonly select: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly status: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly user: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly relation: readonly ["eq", "neq", "in", "notIn", "empty", "notEmpty", "isNull", "notNull"];
    readonly multi: readonly ["any", "all", "none", "empty", "notEmpty", "isNull", "notNull"];
    readonly tags: readonly ["any", "all", "none", "empty", "notEmpty", "isNull", "notNull"];
    readonly date: readonly ["during", "on", "before", "after", "between", "empty", "notEmpty", "isNull", "notNull"];
    readonly dateTime: readonly ["during", "on", "before", "after", "between", "empty", "notEmpty", "isNull", "notNull", "atInstant", "beforeInstant", "afterInstant", "betweenInstants"];
    readonly json: readonly ["hasKey", "containsText", "empty", "notEmpty", "isNull", "notNull"];
};
export type Kind = keyof typeof operators;
export type Operator<K extends Kind = Kind> = (typeof operators)[K][number];
export declare function isInstantOperator(op: Operator): op is (typeof instants)[number];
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
    options: Array<Option>;
    more?: boolean;
}>;
export interface Condition {
    field: string;
    operator: Operator;
    values: Array<string>;
}
export interface Group {
    match: 'all' | 'any';
    rules: Array<Condition | Group>;
}
export interface Query {
    version: 1;
    search: string;
    scope: string;
    where: Group;
    sort: Array<{
        id: string;
        desc: boolean;
    }>;
}
export declare function emptyQuery(scope?: string): Query;
export interface Limits {
    depth?: number;
    conditions?: number;
    sortKeys?: ReadonlyArray<string>;
    flat?: boolean;
}
export interface Schema {
    id: string;
    label: string;
    type: Kind;
    operators?: ReadonlyArray<Operator>;
    options?: ReadonlyArray<Option>;
    disabled?: string;
    group?: string;
    frequent?: boolean;
    zone?: string;
    presets?: Record<string, Preset>;
    format?: (value: string) => string;
    loadOptions?: LoadOptions;
    resolve?: (values: Array<string>, signal: AbortSignal) => Promise<Array<Option>>;
    validate?: (condition: Condition) => string | undefined;
}
export type Field<T> = Omit<Schema, 'type' | 'operators' | 'id'> & ({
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
        operators?: ReadonlyArray<Operator<K>>;
    };
}[Kind];
export declare function allowed(field: Schema): ReadonlyArray<Operator>;
export declare function defineFilters<T>(fields: ReadonlyArray<Field<T>>): readonly Field<T>[];
export declare function decimal(raw: string): string;
export declare function compareDecimals(a: string, b: string): -1 | 0 | 1;
export declare function isNumeric(type: Kind): boolean;
export declare function object(value: unknown): value is Record<string, unknown>;
export declare function validateCondition(input: unknown, fields: ReadonlyArray<Schema>): Condition;
export declare function validateFilters(input: unknown, fields: ReadonlyArray<Schema>, limits?: Limits): Query;
export declare function queryKey(query: Query, membershipOnly?: boolean): string;
export {};

import { type Limits, type Query, type Schema } from './query';
export declare function serializeFilters(query: Query, fields: ReadonlyArray<Schema>, limits?: Limits): string;
export declare function parseFilters(raw: string, fields: ReadonlyArray<Schema>, limits?: Limits): Query;
interface LocationOptions {
    prefix: string;
    reset?: ReadonlyArray<string>;
    limits?: Limits;
}
export declare function writeFilters(params: URLSearchParams, fields: ReadonlyArray<Schema>, ...[value, { prefix, reset, limits }]: [
    value: {
        query?: Query;
        view?: string;
    },
    options: LocationOptions
]): URLSearchParams;
export declare function readFilters(params: URLSearchParams, fields: ReadonlyArray<Schema>, { prefix, limits }: LocationOptions): {
    view: string | undefined;
    query: Query | undefined;
};
export declare function toInternal(query: Query, fields: ReadonlyArray<Schema>, prefix?: string): URLSearchParams;
export declare function fromInternal(params: URLSearchParams, fields: ReadonlyArray<Schema>, prefix?: string): Query;
export {};

import { type Clock } from './dates';
import { type Field, type Limits, type Query } from './query';
export declare function compileFilters<T>(fields: ReadonlyArray<Field<T>>, query: Query, settings: Clock & {
    search?: (row: T, term: string) => boolean;
    limits?: Limits;
}): (row: T) => boolean;

import { type Query, type Schema, type Limits } from './query';
export type ViewAction = 'update' | 'rename' | 'delete' | 'duplicate' | 'share' | 'default' | 'pin' | 'earlier' | 'later';
export type Failure = 'duplicate' | 'invalid' | 'limit' | 'conflict' | 'deleted' | 'denied' | 'unavailable' | 'failed';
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
    visibility: 'personal' | 'team' | 'system';
    owner?: string;
    description?: string;
    icon?: string;
    definition: Definition<P>;
    actions: ReadonlyArray<ViewAction>;
    pinned?: boolean;
    isDefault?: boolean;
    unavailable?: string;
}
export interface Write<P> {
    action: ViewAction | 'create';
    source?: SavedView<P>;
    name: string;
    definition: Definition<P>;
    visibility: 'personal' | 'team';
}
/** Default client-side name and quota checks against the supplied views. */
export declare function validateViewWrite<P>(request: Readonly<Write<P>>, views: ReadonlyArray<SavedView<P>>, limit?: number): string | undefined;
export declare function validateDefinition<P>(raw: unknown, fields: ReadonlyArray<Schema>, ...[presentation, limits]: [
    presentation: (value: unknown) => P,
    limits?: Limits
]): Definition<P>;
export declare function modified<P>(saved: Definition<P>, query: Query, presentation?: P): boolean;
export declare function checkRevision(expected: string, current?: {
    revision: string;
}): void;

import type { Decorators } from './options';
import { type Condition, type Query, type Schema, type Limits } from './query';
export type FilterTranslate = (label: string, count?: number) => string;
export declare const english: FilterTranslate;
export interface FilterSettings {
    translate?: FilterTranslate;
    fields: ReadonlyArray<Schema>;
    limits?: Limits;
    decorators?: Decorators;
    context?: string;
    /** Number of individual chips to display before summarizing an inline query. */
    inlineLimit?: number;
    shortcuts?: ReadonlyArray<{
        label: string;
        rule: Condition;
    }>;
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

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { type Condition } from './query';
import { type Filters, type FilterTranslate } from './state';
export { FilterSearch } from './filter-search';
type Props = {
    filters: Filters;
};
export declare function FilterBuilder({ filters, className, triggerRender, triggerContent, translate, label, }: Props & {
    triggerRender?: ComponentProps<typeof Button>['render'];
    triggerContent?: ReactNode;
    label?: string;
    className?: string;
    translate?: FilterTranslate;
}): import("react").JSX.Element;
export declare function QuickFilter({ filters, rule, children, }: Props & {
    rule: Condition;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function ActiveFilters({ filters, inline, chipsOnly, }: Props & {
    inline?: boolean;
    chipsOnly?: boolean;
}): import("react").JSX.Element | null;

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { type Group } from './query';
import { type Filters } from './state';
export interface AiSearchProps {
    filters: Filters;
    triggerRender?: ComponentProps<typeof Button>['render'];
    triggerContent?: ReactNode;
    suggestions?: ReadonlyArray<string>;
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

import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { FilterBuilder } from './builder';
import type { Query } from './query';
import type { Filters, FilterTranslate } from './state';
import type { SavedView, Write } from './views';
export interface LayoutOption<K extends string> {
    value: K;
    label: string;
    icon?: ReactNode;
    disabled?: string;
}
export declare function ViewSwitcher<K extends string>({ options, value, onChange, compact, label, }: {
    options: ReadonlyArray<LayoutOption<K>>;
    value: K;
    onChange: (value: K) => void;
    compact?: boolean;
    label?: string;
}): import("react").JSX.Element;
export interface SavedViewsProps<P> {
    /** Reset open dialogs when the list's access scope changes. Defaults to filters.context. */
    scopeKey?: string;
    views: ReadonlyArray<SavedView<P>>;
    activeId: string;
    query: Query;
    presentation?: P;
    onSelect: (view: SavedView<P>) => void;
    onWrite?: (request: Write<P>) => Promise<void>;
    canCreate?: boolean;
    canShare?: boolean;
    limit?: number;
    /** Replace the default name and quota checks on create, duplicate and rename. */
    validateView?: (request: Readonly<Write<P>>, views: ReadonlyArray<SavedView<P>>, limit: number) => string | undefined;
    translate?: FilterTranslate;
    renderIcon?: (view: SavedView<P>, placement: 'tab' | 'manager') => ReactNode;
    /** Explicit tab order. Other views stay in the manager. Empty means manager only. */
    tabIds?: ReadonlyArray<string>;
    renderViewLabel?: (view: SavedView<P>, placement: 'tab' | 'current' | 'manager', defaults: string) => ReactNode;
    /** A sibling of the view button, suitable for app actions that need their own focus. */
    renderViewActions?: (view: SavedView<P>, defaults: ReactNode) => ReactNode;
    managerTriggerRender?: ComponentProps<typeof Button>['render'];
    searchDelay?: number;
    label?: string;
    filters?: Filters;
    filterTriggerRender?: ComponentProps<typeof FilterBuilder>['triggerRender'];
    filterTriggerContent?: ReactNode;
    placeholder?: string;
    searchAction?: ReactNode;
}
export declare function SavedViews<P>(props: SavedViewsProps<P>): import("react").JSX.Element;

import { type ComponentProps, type ReactNode } from 'react';
import { SelectTrigger } from '@kit/ui/select';
import { type Condition, type Schema, type Option } from './query';
import { type FilterTranslate } from './state';
export declare function Picker({ triggerRender, label, items, value, change, inline, }: {
    triggerRender?: ComponentProps<typeof SelectTrigger>['render'] | undefined;
    inline?: boolean;
    label: string;
    items: ReadonlyArray<Option>;
    value: string;
    change: (v: string) => void;
}): import("react").JSX.Element;
export interface EditorProps {
    translate?: FilterTranslate;
    field: Schema;
    condition: Condition;
    change: (values: Array<string>) => void;
}
export interface Decorators {
    pickerTriggerRender?: ComponentProps<typeof SelectTrigger>['render'];
    /** Non-interactive text or markup for chips, nested conditions and AI proposals. */
    condition?: (field: Schema, rule: Condition, defaults: ReactNode) => ReactNode;
    /** Match app synonyms in addition to, or instead of, the default label search. */
    matchField?: (field: Schema, term: string, matches: boolean) => boolean | undefined;
    icon?: (field: Schema) => ReactNode;
    option?: (field: Schema, option: Option) => ReactNode;
    editor?: (props: EditorProps) => ReactNode;
}
export declare function Summary({ field, rule, translate: t, }: {
    field: Schema;
    rule: Condition;
    translate?: FilterTranslate;
}): import("react").JSX.Element;
export declare function Editor(props: EditorProps & {
    decorators: Decorators;
}): import("react").JSX.Element | null;

import type { Filters } from './state';
type Props = {
    filters: Filters;
};
export declare function FilterSearch({ filters, placeholder, delay, inline, }: Props & {
    placeholder?: string;
    delay?: number;
    inline?: boolean;
}): import("react").JSX.Element;
export {};
```
