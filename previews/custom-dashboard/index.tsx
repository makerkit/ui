'use client';
import { useId, useState } from 'react';

import {
  CustomDashboard,
  type DashboardSnapshot,
  type WidgetDefinition,
} from '@kit/custom-dashboard';
import { Button } from '@kit/ui/button';

function Trend({ values, color }: { values: number[]; color: string }) {
  const id = useId();

  const points = values
    .map((n, i) => (i * 100) / (values.length - 1) + ',' + (100 - n))
    .join(' ');

  return (
    <svg
      aria-hidden
      className="h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ color }}
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={'0,100 ' + points + ' 100,100'}
        fill={'url(#' + id + ')'}
      />
      <polyline
        vectorEffect="non-scaling-stroke"
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const stats = [
  [
    'Revenue',
    '$84,320',
    '+18.2%',
    '#6366f1',
    [16, 34, 28, 45, 30, 22, 42, 43, 63, 52, 69, 64, 82],
  ],
  [
    'New customers',
    '1,248',
    '+9.6%',
    '#0d9488',
    [20, 30, 45, 32, 20, 55, 48, 35, 64, 62, 44, 72, 88],
  ],
  [
    'Conversion',
    '6.42%',
    '+1.2 pts',
    '#d97706',
    [35, 25, 40, 54, 30, 46, 67, 48, 50, 76, 59, 63, 80],
  ],
] as const;

const catalog: WidgetDefinition[] = [
  ...stats.map(([label, value, delta, color, points]) => ({
    type: label,
    label,
    description: 'Total and change since last month',
    size: { w: 4, h: 2 },
    render: () => (
      <div className="flex h-full flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-2xl tracking-tight">{value}</strong>
          <span className="rounded-md bg-emerald-500/10 px-1.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {delta}
          </span>
        </div>
        <div className="min-h-0 flex-1">
          <Trend values={[...points]} color={color} />
        </div>
      </div>
    ),
  })),
  {
    type: 'trend',
    label: 'Sales by week',
    size: { w: 8, h: 3 },
    min: { w: 4, h: 3 },
    description: 'Switch between a line and columns',
    defaults: { chart: 'Columns' },
    validate: (s) =>
      Object.keys(s).length === 1 &&
      (s.chart === 'Columns' || s.chart === 'Line'),
    renderSettings: (s, change) => (
      <div className="flex gap-2">
        {['Columns', 'Line'].map((chart) => (
          <Button
            key={chart}
            type="button"
            variant={s.chart === chart ? 'default' : 'outline'}
            aria-pressed={s.chart === chart}
            onClick={() => change({ chart })}
          >
            {chart}
          </Button>
        ))}
      </div>
    ),
    render: ({ settings }) => {
      const sales = [29, 48, 37, 62, 42, 58, 55, 71, 67, 84, 72, 96];

      return (
        <div className="flex h-full flex-col gap-2 text-xs">
          <div className="text-muted-foreground">
            Last 12 weeks · USD thousands
          </div>
          <div
            className="flex min-h-0 flex-1 items-end gap-2 border-b bg-[linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[100%_25%]"
            role="img"
            aria-label={'Sales in thousands per week ' + sales.join(', ')}
          >
            {settings.chart === 'Line' ? (
              <Trend values={sales} color="#6366f1" />
            ) : (
              sales.map((n) => (
                <div
                  key={n}
                  className="flex-1 rounded-t-sm bg-indigo-400 last:bg-indigo-600"
                  style={{ height: n + '%' }}
                  title={'$' + n + ',000'}
                />
              ))
            )}
          </div>
          <div className="text-muted-foreground flex justify-between">
            <span>Oct</span>
            <span>Nov</span>
            <span>Dec</span>
          </div>
        </div>
      );
    },
  },
  {
    type: 'source',
    label: 'Acquisition channels',
    size: { w: 4, h: 3 },
    min: { w: 3, h: 3 },
    description: 'New customers by source',
    render: () => (
      <div className="grid gap-3 pt-1">
        {['Organic search', 'Referrals', 'Direct', 'Social'].map((name, i) => {
          const share = [42, 28, 18, 12][i]!;

          return (
            <div key={name}>
              <div className="mb-1 flex justify-between text-sm">
                {name}
                <strong>{share}%</strong>
              </div>
              <div className="bg-muted h-1.5 rounded-full">
                <div
                  className="h-full rounded-full bg-teal-500"
                  style={{ width: share + '%' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    ),
  },
  {
    type: 'goal',
    label: 'Monthly target',
    size: { w: 4, h: 2 },
    description: 'Progress toward the $100,000 revenue target',
    render: () => (
      <div className="grid gap-3">
        <strong className="text-2xl">84.3%</strong>
        <progress
          className="w-full accent-indigo-500"
          value={84320}
          max={100000}
          aria-label="Revenue target"
        />
        <span className="text-muted-foreground text-xs">$15,680 remaining</span>
      </div>
    ),
  },
];

const initial: DashboardSnapshot = {
  revision: '1',
  widgets: catalog.slice(0, 5).map(({ type, label, size, defaults }, i) => ({
    id: type,
    type,
    title: label,
    ...size,
    settings: defaults ?? {},
    x: i === 4 ? 8 : (i % 3) * 4,
    y: i < 3 ? 0 : 2,
  })),
};
export default function Sales() {
  const [value, setValue] = useState(initial);

  return (
    <CustomDashboard
      className="p-4 sm:p-6"
      title="Sales workspace"
      catalog={catalog}
      value={value}
      onSave={async (write) => {
        await new Promise((resolve) => setTimeout(resolve, 550));
        setValue({ widgets: write.widgets, revision: write.requestId });
        return 'saved';
      }}
    />
  );
}
