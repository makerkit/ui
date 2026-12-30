# @kit/metrics

Generated with pnpm api-report.

```ts
export * from './cards';
export * from './table';
export type { Format, MetricSummary, Direction, Comparison, Quantity, } from './model';

export { type Quantity, type MetricSummary, type Bucket, type MetricSeries, type MetricResult, type Category, type ValueFormat, type Format, type Direction, type Comparison, coordinate, formatMetricValue, changeOf, compare, ratio, weightedAverage, seriesColor, } from './metric-values';
import type { Bucket } from './metric-values';
export type Range = {
    from: string;
    to: string;
};
export type ComparePeriod = 'none' | 'previous' | 'week' | 'month' | 'year' | 'custom';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Period = {
    /** ISO weekday. Missing on older saved reports means Monday. */
    weekStart?: Weekday;
    range: Range;
    zone: string;
    compare: ComparePeriod;
    custom?: Range;
    calendar?: 'week' | 'month' | 'quarter' | 'year';
};
export declare function validRange(r: Range): boolean;
export declare function addDays(day: string, n: number): string;
export declare function comparisonRange({ range: { from, to }, compare, custom, calendar, }: Period): Range | null;
export declare function bucketStart(day: string, bucket: Bucket, weekStart?: Weekday): string;
export declare function bucketsOf(range: Range, bucket: Bucket, ...[limit, weekStart]: [limit?: number, weekStart?: Weekday]): string[];
export declare function formatBucket(day: string, bucket: Bucket, locale?: string): string;
export type InternalRange = {
    start: Date;
    end: Date;
    bucket: Bucket;
    token: 'last7Days' | 'last30Days' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear' | null;
};
export declare function previousRange({ start, end, bucket, token, }: InternalRange): InternalRange;
export type InternalMetric = {
    bucket: Bucket;
    buckets: ReadonlyArray<string>;
    lines: ReadonlyArray<{
        key: string;
        values: ReadonlyArray<number | null>;
        total: number | null;
    }>;
    truncated: boolean;
    total?: number | null;
    previous?: number | null;
    name?: string;
    aggregate?: 'count' | 'sum' | 'avg';
};
export declare function fromInternal<T extends InternalMetric>(input: T, label: (key: string) => string): T & {
    series: {
        id: string;
        label: string;
        values: readonly (number | null)[];
        total: number | null;
    }[];
    rows: {
        day: string;
        values: (number | null)[];
    }[];
};
export type Placement = {
    id: string;
    span: 4 | 6 | 8 | 12;
    hidden: boolean;
};
export declare function readLayout(value: unknown, defaults: ReadonlyArray<Placement>): Array<Placement>;
export declare function moveWidget(layout: ReadonlyArray<Placement>, id: string, by: 1 | -1): Placement[];
export type ChartKind = 'bar' | 'line' | 'area';
export type Choice<Id extends string = string> = {
    id: Id;
    label: string;
    description?: string;
    group?: string;
    disabled?: boolean;
};
export type MetricDefinition<M extends string = string, D extends string = string> = Choice<M> & {
    dimensions: ReadonlyArray<D>;
    aggregations: ReadonlyArray<string>;
    charts: ReadonlyArray<ChartKind>;
    /** Ordered intervals. Omit for all supported intervals. */
    buckets?: ReadonlyArray<Bucket>;
};
export declare function metricBuckets(metric: MetricDefinition): ReadonlyArray<Bucket>;
export type ReportDefinition<M extends string = string, D extends string = string, F = unknown> = {
    version: 1;
    metric: M;
    dimension: D;
    aggregation: string;
    period: Period;
    bucket: Bucket;
    filters: F;
    chart: ChartKind;
    sort: 'asc' | 'desc';
    limit: number;
    format: 'full' | 'compact';
};
export type ReportCombination = Pick<ReportDefinition, 'metric' | 'dimension' | 'aggregation' | 'bucket' | 'chart'>;
export type Catalog = {
    /** Require weekly reports to use this ISO weekday, including restored definitions. */
    weekStart?: Weekday;
    /** Additional restrictions on a combination of individually allowed choices. */
    validateCombination?: (candidate: Readonly<ReportCombination>) => string | undefined;
    metrics: ReadonlyArray<MetricDefinition>;
    dimensions: ReadonlyArray<Choice>;
    zones: ReadonlyArray<string>;
    maxRows: number;
    maxBuckets: number;
    validateFilters: (filters: unknown) => boolean;
};
/** Resolve the allowed intervals for a candidate grouping and visualization. */
export declare function reportBuckets(candidate: ReportCombination, catalog: Catalog): Bucket[];
/**
 * Complete a deliberate edit, keeping the chosen metric and edited field fixed.
 * Prefer the current grouping, aggregation, chart and bucket in that order.
 * Never use this to repair submitted or restored definitions automatically.
 */
export declare function resolveReportCombination(candidate: Readonly<ReportCombination>, catalog: Catalog, fixed?: 'dimension' | 'aggregation' | 'chart'): ReportCombination | undefined;
export declare function reportError(value: unknown, c: Catalog): string | null;
export declare function reportEmailRows(rows: ReadonlyArray<{
    label: string;
    current: string;
    previous: string;
}>): string;

import { type ReactNode } from 'react';
import { type Quantity, type Format, type MetricSummary, type Direction, type Comparison } from './model';
export type MetricState = 'ready' | 'loading' | 'empty' | 'inactive' | 'failed' | 'stale' | 'restricted' | 'unavailable';
export declare function MetricStatus({ state, message, retry, children, }: {
    state: MetricState;
    message?: ReactNode;
    retry?: (() => void) | undefined;
    children: ReactNode;
}): string | number | bigint | boolean | import("react").JSX.Element | Iterable<ReactNode> | Promise<string | number | bigint | boolean | Iterable<ReactNode> | import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>> | import("react").ReactPortal | null | undefined> | null | undefined;
export declare function MetricHelp({ children }: {
    children: ReactNode;
}): import("react").JSX.Element;
type Display = {
    locale?: string | undefined;
    format?: Format | undefined;
};
type DeltaOptions = Display & {
    mode?: Comparison | undefined;
    direction?: Direction | undefined;
    comparisonLabel?: ReactNode;
};
export declare function MetricDelta({ mode, direction, comparisonLabel, format, locale, ...summary }: MetricSummary & DeltaOptions): import("react").JSX.Element | null;
type Group = {
    compact?: boolean;
    comparisonLabel?: ReactNode;
    state?: MetricState;
    borderless?: boolean;
};
export declare function MetricGroup({ children, separators, minWidth, ...group }: Group & {
    children: ReactNode;
    separators?: boolean;
    minWidth?: number;
}): import("react").JSX.Element;
export type MetricCardProps = Group & DeltaOptions & {
    label: string;
    className?: string;
    value: Quantity | null;
    previous?: number | null;
    description?: ReactNode;
    icon?: ReactNode;
    help?: ReactNode;
    sparkline?: ReactNode;
    target?: number;
    actions?: ReactNode;
    onSelect?: () => void;
    selected?: boolean;
    renderValue?: (formatted: string) => ReactNode;
    message?: ReactNode;
    retry?: () => void;
};
export declare function MetricCard(p: MetricCardProps): import("react").JSX.Element;
export type UsageMeterProps = Display & {
    label: string;
    used: number;
    limit: number | null;
    warning?: number;
    resetsAt?: ReactNode;
    actions?: ReactNode;
    trend?: ReactNode;
    reserved?: number;
};
export declare function UsageMeter({ label, used, limit, warning, resetsAt, actions, trend, reserved, format, locale, }: UsageMeterProps): import("react").JSX.Element;
export declare function ProgressMetric({ label, value, target, format, locale, }: Display & {
    label: string;
    value: number;
    target: number;
}): import("react").JSX.Element;
export {};

import type { ReactNode } from 'react';
import { type Format, type Quantity, type Category } from './model';
export type MetricColumn<T> = {
    id: string;
    label: string;
    value: (row: T) => Quantity | null | undefined;
    format?: Format | undefined;
    total?: Quantity | null;
    previous?: (row: T) => number | null;
};
export declare function MetricTable<T>({ data, label, columns, heading, totalLabel, locale, onSelect, caption, }: {
    data: ReadonlyArray<T>;
    label: (row: T) => string;
    columns: ReadonlyArray<MetricColumn<T>>;
    heading?: string;
    totalLabel?: string;
    locale?: string | undefined;
    onSelect?: ((row: T, id: string) => void) | undefined;
    caption?: string;
}): import("react").JSX.Element;
export declare function Leaderboard<T extends Category>({ data, format, locale, limit, compact, detail, avatar, renderRow, progress, link, onSelect, }: {
    data: ReadonlyArray<T>;
    format?: Format;
    locale?: string;
    limit?: number;
    compact?: boolean;
    detail?: (r: T) => ReactNode;
    avatar?: (r: T) => ReactNode;
    renderRow?: (r: T, rank: number) => ReactNode;
    link?: (r: T) => string;
    onSelect?: (r: T) => void;
    progress?: boolean;
}): import("react").JSX.Element;

export * from './plots';
export * from './special';

import { type ChartKind } from './model';
export { ChartFrame, type Accessor, read, type Series, type ChartPoint, type PlotProps, } from './chart-frame';
import { type Accessor, type Numeric, type PlotProps } from './chart-frame';
export declare function TimeSeriesChart<T>(props: PlotProps<T>): import("react").JSX.Element;
export declare function ComposedChart<T>(props: PlotProps<T>): import("react").JSX.Element;
export declare function ComparisonChart<T>({ rank, limit, remaining, ...props }: PlotProps<T> & {
    rank?: (row: T) => number;
    limit?: number;
    remaining?: T;
}): import("react").JSX.Element;
export declare function Sparkline<T>({ data, dataKey, type, color, hover, end, label, height, }: {
    data: ReadonlyArray<T>;
    dataKey: Accessor<T, Numeric>;
    type?: ChartKind;
    color?: string;
    hover?: boolean;
    end?: boolean;
    label?: string;
    height?: number;
}): import("react").JSX.Element;

import type { ComponentProps, ReactNode } from 'react';
import { ChartTooltip } from '@kit/ui/chart';
import { type Category, type Format } from './model';
import { type Accessor } from './plots';
type Breakdown = {
    data: ReadonlyArray<Category>;
    format?: Format;
    locale?: string;
    onSelect?: (row: Category) => void;
};
export declare function DistributionChart({ data, variant, center, format, locale, selected, onSelect, legend, truncated, }: Breakdown & {
    variant?: 'pie' | 'donut';
    center?: ReactNode;
    selected?: string;
    legend?: boolean;
    truncated?: boolean;
}): import("react").JSX.Element;
export declare function FunnelChart({ stages, onSelect, format, locale, }: {
    stages: ReadonlyArray<Category>;
} & Omit<Breakdown, 'data'>): import("react").JSX.Element;
export declare function RadialMetric({ label, value, target, format, locale, }: {
    label: string;
    value: number;
    target: number;
    format?: Format;
    locale?: string;
}): import("react").JSX.Element;
export declare function ScatterChart<T>({ data, x, y, xLabel, yLabel, label, tooltip, onSelect, }: {
    data: ReadonlyArray<T>;
    x: Accessor<T, number>;
    y: Accessor<T, number>;
    xLabel: string;
    yLabel: string;
    label: (r: T) => string;
    tooltip?: ComponentProps<typeof ChartTooltip>['content'];
    onSelect?: (r: T) => void;
}): import("react").JSX.Element;
export type HeatCell = {
    row: string;
    column: string;
    value: number;
};
export declare function Heatmap({ rows, columns, data, onSelect, }: {
    rows: ReadonlyArray<string>;
    columns: ReadonlyArray<string>;
    data: ReadonlyArray<HeatCell>;
    onSelect?: (c: HeatCell) => void;
}): import("react").JSX.Element;
export {};

export * from './grid';
export * from './controls';

import { type ComponentProps, type ReactNode } from 'react';
import { PopoverTrigger } from '@kit/ui/popover';
import { SelectTrigger } from '@kit/ui/select';
import type { Choice, Period, Range } from './model';
export declare function MetricSelect<K extends string>({ id, label, options, display, value, onChange, disabled, trigger, translate: t, }: {
    id?: string;
    label: string;
    options: ReadonlyArray<K>;
    display?: (key: K) => string;
    value: K;
    onChange: (v: K) => void;
    disabled?: boolean;
    trigger?: ComponentProps<typeof SelectTrigger>['render'];
    translate?: (label: string, count?: number) => string;
}): import("react").JSX.Element;
export type SelectorPresentation<K extends string = string> = {
    trigger?: ComponentProps<typeof PopoverTrigger>['render'];
    renderOption?: (c: Choice<K>) => ReactNode;
    icon?: (c: Choice<K>) => ReactNode;
};
type Selector<K extends string> = SelectorPresentation<K> & {
    id?: string;
    options: ReadonlyArray<Choice<K>>;
    label?: string;
    translate?: (label: string, count?: number) => string;
    disabled?: boolean;
} & ({
    multiple?: false;
    value: K;
    onChange: (id: K) => void;
} | {
    multiple: true;
    value: ReadonlyArray<K>;
    onChange: (ids: Array<K>) => void;
});
export declare function MetricSelector<K extends string>(p: Selector<K>): import("react").JSX.Element;
export declare function DimensionSelector<K extends string>(p: Selector<K>): import("react").JSX.Element;
export type RangeControl = (range: Range | undefined, change: (r: Range) => void, comparison: boolean) => ReactNode;
export declare function DateComparisonPicker({ value, onChange, renderRange, layout, translate: t, zone, }: {
    value: Period;
    onChange: (p: Period) => void;
    renderRange: RangeControl;
    translate?: (label: string, count?: number) => string;
    layout?: 'inline' | 'fields';
    zone?: ReactNode;
}): import("react").JSX.Element;
export declare function ChartToolbar({ title, description, help, children, actions, }: {
    title: ReactNode;
    description?: ReactNode;
    help?: ReactNode;
    children?: ReactNode;
    actions?: ReactNode;
}): import("react").JSX.Element;
export {};

import type { ReactNode } from 'react';
import { type MetricState } from './cards';
import type { Placement } from './model';
export declare function DashboardGrid({ children, compact, }: {
    children: ReactNode;
    compact?: boolean;
}): import("react").JSX.Element;
export declare function DashboardWidget({ title, description, icon, help, toolbar, actions, footer, updated, children, state, message, retry, borderless, span, rows, }: {
    title?: ReactNode;
    description?: ReactNode;
    icon?: ReactNode;
    help?: ReactNode;
    toolbar?: ReactNode;
    actions?: ReactNode;
    footer?: ReactNode;
    updated?: string;
    children?: ReactNode;
    state?: MetricState;
    message?: ReactNode;
    retry?: () => void;
    borderless?: boolean;
    span?: Placement['span'];
    rows?: number;
}): import("react").JSX.Element;

export * from './report';

import { type ComponentProps, type ReactNode } from 'react';
import { type MetricState } from './cards';
import { MetricSelect, type SelectorPresentation } from './controls';
import { type ReportDefinition, type Catalog, type Period } from './model';
type Control<T> = (value: T, update: (v: T) => void) => ReactNode;
/** Already wired to the current report, permissions, validation and pending state. */
export type ReportActions = {
    reset: ReactNode;
    save: ReactNode;
    saveAs: ReactNode;
    run: ReactNode;
    defaultActions: ReactNode;
};
export declare function ReportBuilder<F>({ value, catalog, onChange, onRun, period, filters, dirty, onSave, onReset, pending, children, className, selectTrigger, metricSelector, dimensionSelector, renderActions, translate: t, }: {
    value: ReportDefinition<string, string, F>;
    catalog: Catalog;
    onChange: (v: ReportDefinition<string, string, F>) => void;
    onRun?: (v: ReportDefinition<string, string, F>) => void;
    period: Control<Period>;
    filters: Control<F>;
    dirty?: boolean;
    onSave?: (copy: boolean) => void;
    onReset?: () => void;
    pending?: boolean;
    children?: ReactNode;
    className?: string;
    selectTrigger?: ComponentProps<typeof MetricSelect>['trigger'];
    metricSelector?: SelectorPresentation;
    dimensionSelector?: SelectorPresentation;
    renderActions?: (actions: ReportActions) => ReactNode;
    translate?: (label: string, count?: number) => string;
}): import("react").JSX.Element;
export declare function ReportViewer({ title, description, period, filters, summary, chart, table, actions, state, updated, locale, partial, truncated, }: {
    title: string;
    description?: ReactNode;
    period: Period;
    filters?: ReactNode;
    summary?: ReactNode;
    chart: ReactNode;
    table: ReactNode;
    actions?: ReactNode;
    state?: MetricState;
    updated?: string;
    locale?: string;
    partial?: boolean;
    truncated?: boolean;
}): import("react").JSX.Element;
export declare function ReportSchedule({ description, subscribed, onChange, schedule, next, children, }: {
    description: ReactNode;
    subscribed: boolean;
    onChange: (enabled: boolean) => Promise<void>;
    schedule?: ReactNode;
    next?: ReactNode;
    children?: ReactNode;
}): import("react").JSX.Element;
export { reportEmailRows } from './model';

import { type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { ComposedChart as Native, YAxis } from 'recharts';
import { ChartTooltip, type ChartConfig } from '@kit/ui/chart';
import { type ChartKind, type Format } from './model';
export declare function ChartFrame({ children, config, label, height, }: {
    children: ReactElement;
    config: ChartConfig;
    label: string;
    height?: number;
}): import("react").JSX.Element;
type Keys<T, V> = {
    [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T] & string;
export type Accessor<T, V> = Keys<T, V> | ((row: T) => V);
export declare function read<T, V>(row: T, key: Accessor<T, V>): V;
export type Numeric = number | null | undefined;
export type Series<T> = ({
    key: Keys<T, Numeric>;
    id?: string;
} | {
    key: (row: T) => Numeric;
    id: string;
}) & {
    label: string;
    format?: Format;
    color?: string;
    type?: ChartKind;
    axis?: 'right' | 'left';
    dash?: string;
    muted?: boolean;
    stack?: string;
};
type Domain = string | number;
export type ChartPoint<T> = {
    row: T;
    x: Domain;
    seriesId: string;
    value: number;
};
export type PlotProps<T> = {
    data: ReadonlyArray<T>;
    x: Accessor<T, Domain>;
    series: ReadonlyArray<Series<T>>;
    type?: ChartKind;
    locale?: string;
    height?: number;
    label?: string;
    stacked?: boolean;
    percent?: boolean;
    connectNulls?: boolean;
    grid?: boolean;
    legend?: boolean | 'static';
    visible?: ReadonlyArray<string>;
    onVisibleChange?: (ids: Array<string>) => void;
    target?: number;
    highlight?: readonly [Domain, Domain];
    brush?: boolean;
    tickInterval?: number;
    tick?: (x: Domain) => string;
    categoryTick?: ComponentProps<typeof YAxis>['tick'];
    rowLabel?: (row: T) => string;
    valueTick?: (value: number) => string;
    leftLabel?: string;
    rightLabel?: string;
    onPointSelect?: (p: ChartPoint<T>) => void;
    tooltip?: ComponentProps<typeof ChartTooltip>['content'];
    children?: ReactNode;
    native?: Pick<ComponentProps<typeof Native>, 'onMouseMove' | 'onMouseLeave' | 'onClick' | 'syncId'>;
    table?: boolean;
    /** Disable only when the surrounding viewer already offers a table. */
    tableToggle?: boolean;
    truncated?: boolean;
    horizontal?: boolean;
};
export declare function identity<T>(s: Series<T>): string;
export declare function vectors<T>({ data, x, series, visible, hidden, }: {
    data: ReadonlyArray<T>;
    x: Accessor<T, Domain>;
    series: ReadonlyArray<Series<T>>;
    visible: ReadonlyArray<string> | undefined;
    hidden: ReadonlyArray<string>;
}): {
    [key: string]: Domain | null;
    index: number;
    domain: Domain;
}[];
export {};

export type Quantity = number | bigint;
export type MetricSummary = {
    value: number | null;
    previous?: number | null;
};
export type Bucket = 'day' | 'week' | 'month';
export type MetricSeries = {
    id: string;
    label: string;
    values: ReadonlyArray<number | null>;
    total?: number | null;
};
export type MetricResult = {
    bucket: Bucket;
    buckets: ReadonlyArray<string>;
    series: ReadonlyArray<MetricSeries>;
    truncated?: boolean;
};
export type Category = {
    id: string;
    label: string;
    value: number;
    previous?: number | null;
    color?: string;
};
export type ValueFormat = ({
    type: 'integer' | 'decimal' | 'percent' | 'ratio' | 'duration' | 'bytes' | 'compact' | 'unit';
} | {
    type: 'currency';
    currency: string;
    minor?: boolean;
}) & {
    precision?: number;
    prefix?: string;
    suffix?: string;
};
export type Format = ValueFormat | ((value: Quantity, locale: string, compact: boolean) => string);
export type Direction = 'higher' | 'lower' | 'neutral';
export type Comparison = 'relative' | 'absolute' | 'points';
export declare function coordinate(n: Quantity): number | null;
export declare function formatMetricValue(value: Quantity | null | undefined, format?: Format, ...[locale, compact]: [locale?: string, compact?: boolean]): string;
export declare function changeOf({ value, previous }: MetricSummary): number | null;
export declare function compare(summary: MetricSummary, mode?: Comparison, direction?: Direction): {
    amount: number;
    trend: number;
    desirability: number;
} | null;
export declare function ratio(sum: number, count: number): number | null;
export declare function weightedAverage(rows: ReadonlyArray<{
    sum: number;
    count: number;
}>): number | null;
export declare function seriesColor(id: string, color?: string): string;
```
