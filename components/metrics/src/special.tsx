'use client';
import type { ComponentProps, ReactNode } from 'react';
import {
  Pie,
  PieChart,
  FunnelChart as NativeFunnel,
  Funnel,
  ScatterChart as NativeScatter,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  Rectangle,
  type ScatterShapeProps,
} from 'recharts';

import { Button } from '@kit/ui/button';
import { ChartTooltip, ChartTooltipContent } from '@kit/ui/chart';

import {
  formatMetricValue as fmt,
  seriesColor,
  ratio,
  type Category,
  type Format,
} from './model';
import { ChartFrame, read, type Accessor } from './plots';
import { MetricTable } from './table';
type Breakdown = {
  data: ReadonlyArray<Category>;
  format?: Format;
  locale?: string;
  onSelect?: (row: Category) => void;
};

const percent = { type: 'percent', precision: 1 } as const;
export function DistributionChart({
  data,
  variant = 'donut',
  center,
  format,
  locale,
  selected,
  onSelect,
  legend = true,
  truncated,
}: Breakdown & {
  variant?: 'pie' | 'donut';
  center?: ReactNode;
  selected?: string;
  legend?: boolean;
  truncated?: boolean;
}) {
  const total = data.reduce((n, r) => n + r.value, 0);

  const rows = data.map((r, i) => ({
    ...r,
    name: 'p' + String(i),
    fill: seriesColor(r.id, r.color),
    opacity: !selected || selected === r.id ? 1 : 0.4,
  }));

  const config = Object.fromEntries(
    rows.map((r) => [r.name, { label: r.label, color: r.fill }]),
  );

  if (
    truncated ||
    data.length > 10 ||
    data.some((r) => !Number.isFinite(r.value) || r.value < 0)
  ) {
    return (
      <>
        <p>{truncated ? 'Partial distribution' : 'Showing category values'}</p>
        <MetricTable
          heading="Category"
          data={data}
          label={(r) => r.label}
          columns={[
            { id: 'amount', label: 'Value', value: (r) => r.value, format },
          ]}
          onSelect={onSelect}
        />
      </>
    );
  }

  if (!total) {
    return <p>No positive values</p>;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <div className="relative min-w-0 flex-1 basis-40">
        <ChartFrame label="Distribution" height={198} config={config}>
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="name"
              paddingAngle={1}
              innerRadius={variant === 'pie' ? 0 : '70%'}
              outerRadius="95%"
              isAnimationActive={false}
              stroke="var(--card)"
              onClick={(_, i) => onSelect?.(data[i]!)}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(v, k) => (
                    <span>
                      {config[String(k)]?.label} ·{' '}
                      {fmt(Number(v), format, locale)} (
                      {fmt(Number(v) / total, percent, locale)})
                    </span>
                  )}
                />
              }
            />
          </PieChart>
        </ChartFrame>
        {variant === 'donut' && (
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center font-semibold tabular-nums">
            {center ?? fmt(total, format, locale, true)}
          </div>
        )}
      </div>
      <ul
        className={
          legend
            ? 'min-w-0 flex-1 basis-48 space-y-2 text-xs'
            : 'sr-only focus-within:not-sr-only'
        }
      >
        {rows.map((r, i) => {
          const body = (
            <>
              <span
                className="size-2 shrink-0 rounded-sm"
                style={{ background: r.fill }}
              />
              {r.label}
              <span className="ml-auto tabular-nums">
                {fmt(r.value, format, locale)}
              </span>
              <span className="text-muted-foreground w-12 text-right tabular-nums">
                {fmt(r.value / total, percent, locale)}
              </span>
            </>
          );

          return (
            <li key={r.id} className="flex items-center gap-2">
              {onSelect ? (
                <Button
                  type="button"
                  size="xs"
                  className="w-full justify-start"
                  variant="ghost"
                  aria-pressed={selected === r.id}
                  onClick={() => onSelect(data[i]!)}
                >
                  {body}
                </Button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
export function FunnelChart({
  stages,
  onSelect,
  format,
  locale,
}: { stages: ReadonlyArray<Category> } & Omit<Breakdown, 'data'>) {
  if (!stages.length) {
    return <p>No cohort</p>;
  }

  if (
    stages.some(
      (r, i) =>
        !Number.isFinite(r.value) ||
        r.value < 0 ||
        (i > 0 && r.value > stages[i - 1]!.value),
    )
  ) {
    return <p>Expected successive stages of one cohort</p>;
  }

  const rows = stages.map((r, i) => ({
    ...r,
    fill: seriesColor(r.id, r.color),
    name: r.label,
    before: stages[i - 1]?.value,
  }));

  return (
    <div className="space-y-2">
      {!!rows[0]?.value && (
        <ChartFrame
          label="Cohort conversion"
          height={158}
          config={{ value: { label: 'Reached' } }}
        >
          <NativeFunnel>
            <Funnel
              data={rows}
              dataKey="value"
              isAnimationActive={false}
              onClick={(_, i) => onSelect?.(stages[i]!)}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(v, n) => (
                    <span>
                      {n} · {fmt(Number(v), format, locale)}
                    </span>
                  )}
                />
              }
            />
          </NativeFunnel>
        </ChartFrame>
      )}
      <MetricTable
        data={rows}
        label={(r) => r.label}
        heading="Stage"
        onSelect={onSelect}
        locale={locale}
        columns={[
          { id: 'reached', label: 'Reached', value: (r) => r.value, format },
          ...(stages.some((s) => s.previous !== undefined)
            ? [
                {
                  id: 'previous',
                  label: 'Previous',
                  value: (r: Category) => r.previous,
                  format,
                },
              ]
            : []),
          {
            id: 'step',
            label: 'Step',
            value: (r) => ratio(r.value, r.before ?? 0),
            format: percent,
          },
          {
            id: 'cohort',
            label: 'Overall',
            value: (r) => ratio(r.value, rows[0]!.value),
            format: percent,
          },
          {
            id: 'loss',
            label: 'Lost',
            value: (r) => (r.before === undefined ? null : r.before - r.value),
            format,
          },
        ]}
      />
    </div>
  );
}
export function RadialMetric({
  label,
  value,
  target,
  format,
  locale,
}: {
  label: string;
  value: number;
  target: number;
  format?: Format;
  locale?: string;
}) {
  const pct = ratio(value, target);

  return (
    <div className="relative text-center">
      {pct !== null && (
        <ChartFrame label={label} config={{ amount: { label } }} height={156}>
          <RadialBarChart
            innerRadius="76%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            data={[
              { amount: Math.min(1, Math.max(0, pct)), fill: 'var(--chart-1)' },
            ]}
          >
            <PolarAngleAxis type="number" domain={[0, 1]} tick={false} />
            <RadialBar
              isAnimationActive={false}
              background
              dataKey="amount"
              cornerRadius={8}
            />
          </RadialBarChart>
        </ChartFrame>
      )}
      <div
        className={
          pct === null ? '' : 'absolute inset-0 grid place-content-center'
        }
      >
        <strong>{fmt(pct, percent, locale)}</strong>
        <span className="text-xs">{label}</span>
        <span className="text-muted-foreground text-xs">
          {fmt(value, format, locale)} / {fmt(target, format, locale)}
        </span>
      </div>
    </div>
  );
}
export function ScatterChart<T>({
  data,
  x,
  y,
  xLabel,
  yLabel,
  label,
  tooltip,
  onSelect,
}: {
  data: ReadonlyArray<T>;
  x: Accessor<T, number>;
  y: Accessor<T, number>;
  xLabel: string;
  yLabel: string;
  label: (r: T) => string;
  tooltip?: ComponentProps<typeof ChartTooltip>['content'];
  onSelect?: (r: T) => void;
}) {
  const rows = data.map((row) => ({ x: read(row, x), y: read(row, y) }));

  return (
    <>
      <ChartFrame
        config={{ x: { label: xLabel }, y: { label: yLabel } }}
        label={xLabel + ' vs ' + yLabel}
      >
        <NativeScatter>
          <CartesianGrid strokeDasharray="3 4" />
          <XAxis dataKey="x" name={xLabel} type="number" />
          <YAxis name={yLabel} type="number" dataKey="y" width="auto" />
          <Scatter
            data={rows}
            fill="var(--chart-1)"
            isAnimationActive={false}
            onClick={(_, i) => onSelect?.(data[i]!)}
          />
          <ChartTooltip
            content={tooltip ?? <ChartTooltipContent hideLabel />}
          />
        </NativeScatter>
      </ChartFrame>
      <details>
        <summary className="cursor-pointer text-xs">
          {xLabel} × {yLabel}
        </summary>
        <MetricTable
          data={data}
          label={label}
          heading="Observation"
          columns={[
            { id: 'x', label: xLabel, value: (r) => read(r, x) },
            { id: 'y', label: yLabel, value: (r) => read(r, y) },
          ]}
          onSelect={onSelect}
        />
      </details>
    </>
  );
}
export type HeatCell = { row: string; column: string; value: number };
export function Heatmap({
  rows,
  columns,
  data,
  onSelect,
}: {
  rows: ReadonlyArray<string>;
  columns: ReadonlyArray<string>;
  data: ReadonlyArray<HeatCell>;
  onSelect?: (c: HeatCell) => void;
}) {
  const max = data.reduce((n, c) => Math.max(n, c.value), 0);

  const points = data.map((c) => ({
    x: columns.indexOf(c.column),
    y: rows.indexOf(c.row),
    value: c.value,
  }));

  if (!points.length || points.some((p) => p.x < 0 || p.y < 0 || p.value < 0)) {
    return <p>Expected non-negative activity in the supplied dimensions</p>;
  }

  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth: columns.length * 48 + 72 }}>
        <ChartFrame
          label="Activity"
          config={{ value: { label: 'Activity' } }}
          height={rows.length * 30 + 50}
        >
          <NativeScatter margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <XAxis
              type="number"
              dataKey="x"
              domain={[-0.5, columns.length - 0.5]}
              ticks={columns.map((_, i) => i)}
              tickFormatter={(x) => columns[Number(x)] ?? ''}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              reversed
              type="number"
              dataKey="y"
              domain={[-0.5, rows.length - 0.5]}
              ticks={rows.map((_, i) => i)}
              tickFormatter={(y) => rows[Number(y)] ?? ''}
              axisLine={false}
              tickLine={false}
            />
            <Scatter
              data={points}
              isAnimationActive={false}
              onClick={(_, i) => onSelect?.(data[i]!)}
              shape={({ cx, cy, index }: ScatterShapeProps) => (
                <Rectangle
                  x={(cx ?? 0) - 19}
                  y={(cy ?? 0) - 12}
                  width={38}
                  height={24}
                  radius={4}
                  fill="var(--chart-1)"
                  fillOpacity={
                    0.08 + (0.92 * points[index]!.value) / (max || 1)
                  }
                />
              )}
            />
            <ChartTooltip
              content={({ active, payload }) => {
                const p = payload[0]?.payload as
                  | (typeof points)[number]
                  | undefined;

                return active && p ? (
                  <div className="bg-popover rounded-md border p-2">
                    {rows[p.y]} · {columns[p.x]} · {p.value}
                  </div>
                ) : null;
              }}
            />
          </NativeScatter>
        </ChartFrame>
      </div>
      <details>
        <summary className="cursor-pointer text-xs">
          Light to dark · 0 – {max} · View data
        </summary>
        <MetricTable
          data={data}
          label={(c) => c.row + ' · ' + c.column}
          heading="Slot"
          columns={[{ id: 'value', label: 'Activity', value: (c) => c.value }]}
          onSelect={onSelect}
        />
      </details>
    </div>
  );
}
