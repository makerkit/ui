'use client';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ComposedChart as Native, YAxis } from 'recharts';

import { ChartContainer, ChartTooltip, type ChartConfig } from '@kit/ui/chart';

import { seriesColor, type ChartKind, type Format } from './model';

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
    ) {
      throw Error('Unsafe chart configuration');
    }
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
      className="w-full min-w-0"
      style={{ height }}
    >
      {ready && (
        <ChartContainer
          config={config}
          className="aspect-auto h-full w-full min-w-0 focus-within:ring-1"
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

export type Numeric = number | null | undefined;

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

export function identity<T>(s: Series<T>) {
  return s.id ?? String(s.key);
}

export function vectors<T>({
  data,
  x,
  series,
  visible,
  hidden,
}: {
  data: ReadonlyArray<T>;
  x: Accessor<T, Domain>;
  series: ReadonlyArray<Series<T>>;
  visible: ReadonlyArray<string> | undefined;
  hidden: ReadonlyArray<string>;
}) {
  const ids = series.map(identity);

  if (new Set(ids).size !== ids.length) {
    throw Error('Duplicate series ID');
  }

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
