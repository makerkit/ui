'use client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  ComposedChart as Native,
  Area,
  Line,
  Bar,
  Brush,
  CartesianGrid,
  XAxis,
  YAxis,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';

import { Button } from '@kit/ui/button';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@kit/ui/chart';

import {
  seriesColor,
  formatMetricValue as fmt,
  coordinate,
  type ChartKind,
  type Format,
} from './model';
import { MetricTable } from './table';

export function ChartFrame({
  children,
  config,
  label,
  height = 250,
}: {
  children: ReactElement;
  config: ChartConfig;
  label: string;
  height?: number;
}) {
  for (const [key, entry] of Object.entries(config)) {
    if (
      !/^[a-z][a-z0-9]*$/i.test(key) ||
      entry.theme ||
      (entry.color && entry.color !== seriesColor(key, entry.color))
    )
      throw Error('Unsafe chart configuration');
  }
  const ref = useRef<HTMLDivElement>(null);
  const [ready, set] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(([entry]) =>
      set(
        !!entry && entry.contentRect.width > 0 && entry.contentRect.height > 0,
      ),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="min-w-0 w-full"
      style={{ height }}
    >
      {ready && (
        <ChartContainer
          config={config}
          className="h-full w-full min-w-0 aspect-auto focus-within:ring-1"
        >
          {children}
        </ChartContainer>
      )}
    </div>
  );
}
type Keys<T, V> = { [K in keyof T]-?: T[K] extends V ? K : never }[keyof T] &
  string;
export type Accessor<T, V> = Keys<T, V> | ((row: T) => V);
export function read<T, V>(row: T, key: Accessor<T, V>): V {
  return typeof key === 'function' ? key(row) : (row[key] as V);
}
type Numeric = number | null | undefined;
export type Series<T> = (
  | { key: Keys<T, Numeric>; id?: string }
  | { key: (row: T) => Numeric; id: string }
) & {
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
  data: readonly T[];
  x: Accessor<T, Domain>;
  series: readonly Series<T>[];
  type?: ChartKind;
  locale?: string;
  height?: number;
  label?: string;
  stacked?: boolean;
  percent?: boolean;
  connectNulls?: boolean;
  grid?: boolean;
  legend?: boolean | 'static';
  visible?: readonly string[];
  onVisibleChange?: (ids: string[]) => void;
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
  native?: Pick<
    ComponentProps<typeof Native>,
    'onMouseMove' | 'onMouseLeave' | 'onClick' | 'syncId'
  >;
  table?: boolean;
  /** Disable only when the surrounding viewer already offers a table. */
  tableToggle?: boolean;
  truncated?: boolean;
  horizontal?: boolean;
};
function identity<T>(s: Series<T>) {
  return s.id ?? String(s.key);
}
function vectors<T>(
  data: readonly T[],
  x: Accessor<T, Domain>,
  series: readonly Series<T>[],
  visible: readonly string[] | undefined,
  hidden: readonly string[],
) {
  const ids = series.map(identity);
  if (new Set(ids).size !== ids.length) throw Error('Duplicate series ID');
  const shown = series
    .map((s, i) => ({ s, key: 's' + String(i), id: identity(s) }))
    .filter(({ id }) =>
      visible ? visible.includes(id) : !hidden.includes(id),
    );
  return data.map(
    (
      row,
      index,
    ): { index: number; domain: Domain; [key: string]: Domain | null } => ({
      index,
      domain: read(row, x),
      ...Object.fromEntries(
        shown.map(({ s, key }) => [key, read(row, s.key) ?? null]),
      ),
    }),
  );
}
export function TimeSeriesChart<T>(props: PlotProps<T>) {
  const {
    data,
    x,
    series,
    locale,
    label = 'Trend',
    horizontal = false,
    percent = false,
    onPointSelect,
  } = props;
  const [hidden, hide] = useState<string[]>([]);
  const points = useMemo(
    () => vectors(data, x, series, props.visible, hidden),
    [data, x, series, props.visible, hidden],
  );
  const active = series
    .map((s, i) => ({
      s,
      id: identity(s),
      key: 's' + String(i),
      color: seriesColor(identity(s), s.color),
    }))
    .filter(({ id }) =>
      props.visible ? props.visible.includes(id) : !hidden.includes(id),
    );
  const config: ChartConfig = Object.fromEntries(
    active.map(({ s, key, color }) => [key, { label: s.label, color }]),
  );
  const columns = active.map(({ s, id }) => ({
    id,
    label: s.label,
    value: (row: T) => read(row, s.key),
    format: s.format,
  }));
  function select(row: T, id: string) {
    const value = columns.find((c) => c.id === id)?.value(row);
    if (value != null)
      onPointSelect?.({ row, x: read(row, x), seriesId: id, value });
  }
  const table = (
    <MetricTable
      data={data}
      caption={label}
      label={props.rowLabel ?? ((r) => String(read(r, x)))}
      heading={horizontal ? 'Category' : 'Period'}
      columns={columns}
      locale={locale}
      onSelect={onPointSelect ? select : undefined}
    />
  );
  const [showTable, toggleTable] = useState(false);
  if (!data.length || !series.length) return <p>No matching data</p>;
  const axis = {
    axisLine: false,
    tickLine: false,
    tick: { fontSize: 11 },
    tickMargin: 7,
  };
  const tick = props.tick ?? String;
  const left = active.find((a) => a.s.axis !== 'right')?.s.format;
  const decimals = (f?: Format) =>
    typeof f !== 'object' ||
    (f.type !== 'integer' && !(f.type === 'currency' && f.minor));
  const valueTick =
    props.valueTick ??
    ((n: number) => fmt(n, percent ? { type: 'percent' } : left, locale, true));
  const right = active.find((a) => a.s.axis === 'right');
  const invalidShare =
    percent &&
    (props.truncated ||
      active.some(
        ({ s }) =>
          (s.type ?? props.type ?? 'line') === 'line' || s.axis === 'right',
      ));
  const invalid =
    invalidShare ||
    columns.some((c) =>
      data.some((row) => {
        const n = c.value(row);
        return n == null
          ? percent
          : coordinate(n) === null || (percent && n < 0);
      }),
    );
  const tableOnly =
    (showTable && props.tableToggle !== false) || props.table || invalid;
  const hasValues = columns.some((c) =>
    data.some((row) => c.value(row) != null),
  );
  const hasLegend = props.legend ?? series.length > 1;
  return (
    <div className="min-w-0 space-y-2">
      {props.truncated && (
        <p role="status">Partial results · additional groups omitted</p>
      )}
      {invalid && <p>Cannot plot this selection. Showing source values.</p>}
      {!props.table && (
        <div className="flex flex-wrap items-center gap-1 print:hidden">
          {hasLegend &&
            hasLegend !== 'static' &&
            series.map((s) => {
              const id = identity(s);
              const shown = active.some((a) => a.id === id);
              return (
                <Button
                  key={id}
                  variant="ghost"
                  size="xs"
                  type="button"
                  aria-pressed={shown}
                  className={shown ? '' : 'line-through opacity-60'}
                  onClick={() => {
                    const ids = active.map((a) => a.id);
                    const next = shown
                      ? ids.filter((k) => k !== id)
                      : [...ids, id];
                    hide(series.map(identity).filter((k) => !next.includes(k)));
                    props.onVisibleChange?.(next);
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{
                      opacity: s.muted ? 0.38 : 1,
                      backgroundColor: seriesColor(id, s.color),
                    }}
                  />
                  {s.label}
                </Button>
              );
            })}
          {props.tableToggle !== false && (
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground ml-auto"
              size="xs"
              onClick={() => toggleTable(!showTable)}
            >
              {showTable ? 'Show chart' : 'View data'}
            </Button>
          )}
        </div>
      )}
      {!active.length && <p>Select a series</p>}
      {!!active.length && tableOnly && table}
      {!!active.length && !tableOnly && !hasValues && <p>No observations</p>}
      {!tableOnly && hasValues && (
        <ChartFrame label={label} config={config} height={props.height ?? 250}>
          <Native
            data={points}
            accessibilityLayer
            layout={horizontal ? 'vertical' : 'horizontal'}
            stackOffset={percent ? 'expand' : 'sign'}
            margin={{ top: 12, right: 20, left: 4, bottom: 4 }}
            {...props.native}
            onClick={(state, event) => {
              props.native?.onClick?.(state, event);
              if (state.activeTooltipIndex == null) return;
              const row = data[Number(state.activeTooltipIndex)];
              const entry =
                active.find((a) => a.key === state.activeDataKey) ?? active[0];
              if (row && entry) select(row, entry.id);
            }}
          >
            {props.grid !== false && (
              <CartesianGrid
                vertical={horizontal}
                horizontal={!horizontal}
                strokeDasharray="3 4"
              />
            )}
            {horizontal ? (
              <>
                <YAxis
                  {...axis}
                  dataKey="domain"
                  type="category"
                  width={110}
                  tick={props.categoryTick ?? axis.tick}
                  tickFormatter={(value) => {
                    const text = tick(value);
                    return !props.categoryTick && text.length > 16
                      ? text.slice(0, 15) + '…'
                      : text;
                  }}
                  interval={0}
                />
                <XAxis
                  {...axis}
                  allowDecimals={percent || decimals(left)}
                  type="number"
                  tickFormatter={valueTick}
                />
              </>
            ) : (
              <>
                <XAxis
                  {...axis}
                  dataKey="domain"
                  minTickGap={20}
                  interval={props.tickInterval ?? 'preserveStartEnd'}
                  tickFormatter={tick}
                />
                <YAxis
                  {...axis}
                  width="auto"
                  allowDecimals={percent || decimals(left)}
                  tickFormatter={valueTick}
                  label={
                    props.leftLabel
                      ? {
                          value: props.leftLabel,
                          angle: -90,
                          position: 'insideLeft',
                        }
                      : false
                  }
                />
                {right && (
                  <YAxis
                    {...axis}
                    yAxisId="right"
                    allowDecimals={decimals(right.s.format)}
                    orientation="right"
                    width="auto"
                    tickFormatter={(n) =>
                      fmt(Number(n), right.s.format, locale, true)
                    }
                    label={
                      props.rightLabel
                        ? {
                            value: props.rightLabel,
                            angle: 90,
                            position: 'insideRight',
                          }
                        : false
                    }
                  />
                )}
              </>
            )}
            <ChartTooltip
              isAnimationActive={false}
              content={
                props.tooltip ?? (
                  <ChartTooltipContent
                    labelFormatter={(_, items) => {
                      const point = items[0]?.payload;
                      const row = data[Number(point?.index)];
                      return props.rowLabel && row !== undefined
                        ? props.rowLabel(row)
                        : String(point?.domain ?? '');
                    }}
                    formatter={(raw, name) => {
                      const a = active.find((v) => v.key === name);
                      return (
                        <span className="flex w-full justify-between gap-4 tabular-nums">
                          <span>{a?.s.label}</span>
                          <strong>
                            {fmt(Number(raw), a?.s.format, locale)}
                          </strong>
                        </span>
                      );
                    }}
                  />
                )
              }
            />
            {hasLegend === 'static' && (
              <ChartLegend content={<ChartLegendContent />} />
            )}
            {props.target !== undefined && (
              <ReferenceLine
                ifOverflow="extendDomain"
                {...(horizontal ? { x: props.target } : { y: props.target })}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
              />
            )}
            {props.highlight && (
              <ReferenceArea
                {...(horizontal
                  ? { y1: props.highlight[0], y2: props.highlight[1] }
                  : { x1: props.highlight[0], x2: props.highlight[1] })}
                fill="var(--muted-foreground)"
                fillOpacity={0.1}
              />
            )}
            {active.map(({ s, key, color }) => {
              const kind = s.type ?? props.type ?? 'line';
              const common = {
                dataKey: key,
                name: key,
                isAnimationActive: false,
                yAxisId: s.axis === 'right' ? 'right' : 0,
              };
              const stackId =
                s.stack ?? (props.stacked || percent ? 'total' : undefined);
              const line = {
                stroke: color,
                strokeWidth: 2,
                strokeDasharray: s.dash ?? '',
                dot:
                  data.length === 1 ||
                  (!props.connectNulls &&
                    points.some(
                      (point, i) =>
                        point[key] != null &&
                        points[i - 1]?.[key] == null &&
                        points[i + 1]?.[key] == null,
                    )),
                connectNulls: !!props.connectNulls,
              };
              if (kind === 'bar')
                return (
                  <Bar
                    {...common}
                    key={key}
                    {...(stackId ? { stackId } : {})}
                    fill={color}
                    fillOpacity={s.muted ? 0.38 : 1}
                    maxBarSize={48}
                    radius={stackId ? 0 : 3}
                  />
                );
              if (kind === 'area')
                return (
                  <Area
                    key={key}
                    {...common}
                    {...line}
                    {...(stackId ? { stackId } : {})}
                    fill={color}
                    fillOpacity={s.muted ? 0.05 : 0.13}
                  />
                );
              return <Line key={key} {...common} {...line} />;
            })}
            {props.brush && (
              <Brush
                dataKey="domain"
                height={24}
                stroke="var(--muted-foreground)"
              />
            )}
            {props.children}
          </Native>
        </ChartFrame>
      )}
    </div>
  );
}
export function ComposedChart<T>(props: PlotProps<T>) {
  return <TimeSeriesChart {...props} />;
}
export function ComparisonChart<T>({
  rank,
  limit,
  remaining,
  ...props
}: PlotProps<T> & {
  rank?: (row: T) => number;
  limit?: number;
  remaining?: T;
}) {
  const rows = rank
    ? [...props.data].sort((a, b) => rank(b) - rank(a))
    : props.data;
  const list = rows.slice(0, limit);
  const partial = list.length < rows.length;
  if (partial && remaining !== undefined) list.push(remaining);
  return (
    <TimeSeriesChart
      horizontal
      label="Comparison"
      {...props}
      type="bar"
      data={list}
      height={
        props.height ??
        Math.max(170, props.horizontal === false ? 240 : list.length * 42 + 42)
      }
      truncated={(partial && remaining === undefined) || !!props.truncated}
    />
  );
}
export function Sparkline<T>({
  data,
  dataKey,
  type = 'line',
  color,
  hover,
  end,
  label = 'Trend',
  height = 40,
}: {
  data: readonly T[];
  dataKey: Accessor<T, Numeric>;
  type?: ChartKind;
  color?: string;
  hover?: boolean;
  end?: boolean;
  label?: string;
  height?: number;
}) {
  const values = data.map((row) => ({ v: read(row, dataKey) }));
  const fill = seriesColor('spark', color);
  const dot = end
    ? (p: { index: number; cx?: number; cy?: number }) =>
        p.index === values.length - 1 && p.cy != null ? (
          <circle key={p.index} cx={p.cx} cy={p.cy} r={3} fill={fill} />
        ) : (
          <g key={p.index} />
        )
    : false;
  const common = { dataKey: 'v', isAnimationActive: false, stroke: fill };
  const summary = values.map((r) => r.v ?? '—').join(', ');
  return (
    <div className="w-24 max-w-full">
      <ChartFrame
        height={height}
        config={{ v: { label } }}
        label={label + ' · ' + summary}
      >
        <Native
          data={values}
          margin={{ top: 4, left: 3, right: 4, bottom: 4 }}
          accessibilityLayer={!!hover}
        >
          {type === 'bar' && <Bar {...common} fill={fill} />}
          {type === 'line' && <Line {...common} dot={dot} strokeWidth={2} />}
          {type === 'area' && (
            <Area {...common} dot={dot} fill={fill} fillOpacity={0.15} />
          )}
          {hover && (
            <ChartTooltip content={<ChartTooltipContent hideLabel />} />
          )}
        </Native>
      </ChartFrame>
    </div>
  );
}
