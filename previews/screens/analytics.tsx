'use client';

import {
  ChartSpline,
  Download,
  LayoutDashboard,
  Plug,
  Table2,
} from 'lucide-react';
import { useState } from 'react';

import {
  CustomDashboard,
  type DashboardSnapshot,
  type WidgetDefinition,
} from '@kit/custom-dashboard';
import { DataTable, type ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { ColumnSelector } from '@kit/importer';
import { IntegrationCenter, type Integration } from '@kit/integration-center';
import { MetricDelta } from '@kit/metrics';
import {
  DistributionChart,
  FunnelChart,
  Sparkline,
  TimeSeriesChart,
} from '@kit/metrics/charts';
import { Button } from '@kit/ui/button';

import { useRecordViews } from './record-views';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

const stats = [
  { key: 'visitors', label: 'Visitors', color: '#3b82f6' },
  { key: 'trials', label: 'Trial starts', color: '#8b5cf6' },
  { key: 'customers', label: 'New customers', color: '#0d9488' },
  { key: 'revenue', label: 'Revenue', color: '#f59e0b' },
] as const;

const days = Array.from({ length: 30 }, (_, i) => {
  const desktop = Math.round(
    840 + Math.sin(i * 1.7) * 148 + i * 31 + Math.cos(i) * 164,
  );

  const mobile = Math.round(480 + Math.cos(i * 1.4) * 126 + i * 15);
  const trials = Math.round((desktop + mobile) * (0.048 + Math.sin(i) * 0.008));
  const customers = Math.round(trials * (0.26 + Math.cos(i * 2) * 0.055));

  return {
    date: 'Jun ' + (i + 1),
    desktop,
    mobile,
    visitors: desktop + mobile,
    trials,
    customers,
    revenue: customers * (41 + (i % 6)),
  };
});

const reportFields = defineFilters<(typeof days)[number]>([
  { id: 'visitors', label: 'Visitors', type: 'number' },
  { id: 'trials', label: 'Trial starts', type: 'number' },
  { id: 'customers', label: 'New customers', type: 'number' },
  { id: 'revenue', label: 'Revenue (USD)', type: 'number' },
]);

const sources: Integration[] = [
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Read monthly payments and refunds.',
    category: 'Revenue',
    status: 'connected',
    account: 'Pulse',
    permissions: ['Read payments'],
    version: 1,
  },
  {
    id: 'plausible',
    name: 'Plausible',
    description: 'Sync daily traffic by device.',
    category: 'Traffic',
    status: 'connected',
    account: 'pulse.example',
    permissions: ['Read visitors'],
    version: 1,
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    description: 'Match signups to CRM accounts.',
    category: 'Sales',
    status: 'available',
    permissions: ['Read contacts'],
    version: 1,
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Share the weekly report in Slack.',
    category: 'Reports',
    status: 'available',
    permissions: ['Post reports'],
    version: 1,
  },
];

const columns = [
  { id: 'date', label: 'Date', required: true },
  ...stats.map((s) => ({ id: s.key, label: s.label })),
];

const layout: DashboardSnapshot = {
  revision: '1',
  widgets: [
    ...stats.map(({ key, label }, i) => ({
      id: key,
      type: key,
      title: label,
      settings: {},
      x: i * 3,
      y: 0,
      w: 3,
      h: 2,
    })),
    {
      id: 'traffic',
      title: 'Visitors by device',
      type: 'traffic',
      settings: {},
      x: 0,
      y: 2,
      w: 8,
      h: 4,
    },
    {
      id: 'devices',
      title: 'Traffic share',
      type: 'devices',
      settings: {},
      x: 8,
      y: 2,
      w: 4,
      h: 4,
    },
    {
      id: 'conversion',
      title: 'Trial conversion',
      type: 'conversion',
      settings: {},
      x: 0,
      y: 6,
      w: 5,
      h: 4,
    },
    {
      id: 'sales',
      title: 'Daily revenue',
      type: 'sales',
      settings: {},
      x: 5,
      y: 6,
      w: 7,
      h: 4,
    },
  ],
};

export default function Analytics(props: WorkspaceOptions) {
  const [dashboard, save] = useState(layout);
  const [sourcesState, setSources] = useState(sources);
  const [range, setRange] = useState(30);
  const [selected, select] = useState(columns.map((c) => c.id));
  const [chart, change] = useState<'area' | 'bar'>('area');

  const nav = useSection([
    ['Dashboard', LayoutDashboard],
    ['Daily report', Table2],
    ['Export', Download],
    [
      'Integrations',
      Plug,
      sourcesState.filter((s) => s.status === 'connected').length,
    ],
  ]);

  const data = days.slice(-range);

  const report = useRecordViews(data, reportFields, {
    scope: 'pulse:alex:daily:1',
    placeholder: 'Find day…',
    search: (day) => day.date,
    presets: [
      ['All days'],
      [
        'High traffic',
        { field: 'visitors', operator: 'gte', values: ['2200'] },
      ],
      ['Strong sales', { field: 'customers', operator: 'gte', values: ['22'] }],
    ],
  });

  const results = report.rows;

  const devices = [
    {
      id: 'desktop',
      label: 'Desktop',
      color: '#60a5fa',
      value: data.reduce((sum, d) => sum + d.desktop, 0),
    },
    {
      id: 'mobile',
      label: 'Mobile',
      color: '#2563eb',
      value: data.reduce((sum, d) => sum + d.mobile, 0),
    },
  ];

  const trials = data.reduce((sum, d) => sum + d.trials, 0);
  const customers = data.reduce((sum, d) => sum + d.customers, 0);

  const catalog: WidgetDefinition[] = [
    ...stats.map(({ key, label, color }) => {
      const total = data.reduce((sum, d) => sum + d[key], 0);

      return {
        type: key,
        label,
        size: { w: 3, h: 2 },
        render: () => (
          <div className="flex h-full flex-col justify-between [&>div:last-child]:w-full">
            <div className="flex flex-col items-start gap-1">
              <strong className="text-2xl font-semibold tracking-tight">
                {key === 'revenue' ? '$' : ''}
                {total.toLocaleString('en-US')}
              </strong>
              <MetricDelta
                value={data.at(-1)![key]}
                previous={data[0]![key]}
                comparisonLabel="last vs first day"
              />
            </div>
            <Sparkline
              label={label}
              data={data}
              dataKey={key}
              height={64}
              color={color}
              type="area"
              hover
            />
          </div>
        ),
      };
    }),
    {
      type: 'traffic',
      label: 'Visitors by device',
      size: { w: 8, h: 4 },
      min: { w: 5, h: 4 },
      render: () => (
        <TimeSeriesChart
          label="Visitors by device"
          data={data}
          x="date"
          height={250}
          type={chart}
          series={[
            { key: 'desktop', label: 'Desktop', color: '#60a5fa' },
            { key: 'mobile', label: 'Mobile', color: '#2563eb' },
          ]}
        />
      ),
    },
    {
      type: 'devices',
      label: 'Traffic share',
      size: { w: 4, h: 4 },
      min: { w: 3, h: 4 },
      render: () => <DistributionChart data={devices} />,
    },
    {
      type: 'conversion',
      label: 'Trial conversion',
      size: { w: 5, h: 4 },
      min: { w: 4, h: 4 },
      render: () => (
        <FunnelChart
          stages={[
            {
              id: 'trials',
              label: 'Trial starts',
              value: trials,
              color: '#8b5cf6',
            },
            {
              id: 'customers',
              label: 'New customers',
              value: customers,
              color: '#0d9488',
            },
          ]}
        />
      ),
    },
    {
      type: 'sales',
      label: 'Daily revenue',
      size: { w: 7, h: 4 },
      min: { w: 4, h: 4 },
      render: () => (
        <TimeSeriesChart
          label="Daily revenue"
          data={data}
          x="date"
          type="bar"
          height={250}
          series={[{ key: 'revenue', label: 'Revenue', color: '#f59e0b' }]}
        />
      ),
    },
  ];

  function download() {
    const rows = [
      selected.join(','),
      ...results.map((row) =>
        selected.map((id) => row[id as keyof typeof row]).join(','),
      ),
    ];

    const link = document.createElement('a');

    link.href = URL.createObjectURL(
      new Blob([rows.join('\n')], { type: 'text/csv' }),
    );

    link.download = 'pulse-june.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Pulse"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-blue-600 text-white">
          <ChartSpline size={16} />
        </span>
      }
      notifications={[
        [
          'Daily report',
          'June report ready',
          'Review daily visits and conversions.',
        ],
        ['Integrations', 'Data sources', 'Manage connected services.'],
      ]}
    >
      <div className="space-y-4 px-3 pb-6 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="me-auto text-xl font-semibold tracking-tight">
            {nav.page === 'Dashboard' ? 'Growth overview' : nav.page}
          </h1>
          {nav.page === 'Dashboard' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => nav.go('Daily report')}
            >
              <Table2 />
              View report
            </Button>
          )}
          {nav.page === 'Daily report' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => nav.go('Export')}
            >
              <Download />
              Export report
            </Button>
          )}
          {nav.page !== 'Integrations' && (
            <div className="bg-muted flex rounded-lg p-1">
              {[7, 14, 30].map((n) => (
                <Button
                  size="sm"
                  variant="ghost"
                  key={n}
                  aria-pressed={range === n}
                  className="aria-pressed:bg-background aria-pressed:shadow-xs"
                  onClick={() => setRange(n)}
                >
                  {n} days
                </Button>
              ))}
            </div>
          )}
        </div>
        {nav.page === 'Dashboard' && (
          <CustomDashboard
            title="June 2027"
            catalog={catalog}
            value={dashboard}
            onSave={async ({ widgets, requestId }) => {
              save({ widgets, revision: requestId });
              return 'saved';
            }}
          />
        )}
        {nav.page === 'Daily report' && (
          <>
            {report.toolbar}
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {results.length > 0 && (
                <>
                  Visitors since {results[0]!.date}
                  <MetricDelta
                    value={results.at(-1)!.visitors}
                    previous={results[0]!.visitors}
                  />
                </>
              )}
              <Button
                className="ms-auto"
                size="sm"
                variant="outline"
                onClick={() => change(chart === 'area' ? 'bar' : 'area')}
              >
                {chart === 'area' ? 'Show bars' : 'Show area'}
              </Button>
            </div>
            <TimeSeriesChart
              data={results}
              x="date"
              type={chart}
              height={220}
              series={[
                { key: 'desktop', label: 'Desktop', color: '#60a5fa' },
                { key: 'mobile', label: 'Mobile', color: '#2563eb' },
              ]}
            />
            <DataTable
              caption="Daily growth"
              data={results.toReversed()}
              preferences={{ defaults: { columnPinning: { left: ['date'] } } }}
              toolbar={
                <span className="text-muted-foreground text-sm">
                  {results.length} days · $
                  {results
                    .reduce((n, r) => n + r.revenue, 0)
                    .toLocaleString('en-US')}{' '}
                  revenue
                </span>
              }
              getRowId={(row) => row.date}
              columns={columns.map<ColumnDef<(typeof days)[number]>>((c) => ({
                accessorKey: c.id,
                header: c.label,
                enableSorting: c.id !== 'date',
                meta: { makerkit: { numeric: c.id !== 'date' } },
                cell: ({ getValue }) =>
                  (c.id === 'revenue' ? '$' : '') +
                  getValue<string | number>().toLocaleString('en-US'),
              }))}
              pagination={{ mode: 'client', initialSize: 10 }}
              layout="auto"
            />
          </>
        )}
        {nav.page === 'Export' && (
          <div className="grid max-w-4xl gap-4 rounded-xl border p-5 text-sm">
            {report.toolbar}
            <h2 className="font-medium">
              Report columns · {results.length} days
            </h2>
            <ColumnSelector
              columns={columns}
              value={selected}
              onChange={select}
            />
            <Button disabled={!results.length} onClick={download}>
              <Download />
              Download CSV
            </Button>
          </div>
        )}
        {nav.page === 'Integrations' && (
          <>
            <p className="text-muted-foreground text-sm">
              Sample connections only. Reports use local June data.
            </p>
            <IntegrationCenter
              items={sourcesState}
              onAction={async ({ id, action, version }) =>
                setSources((items) =>
                  items.map((item) => {
                    if (item.id !== id || item.version !== version) return item;
                    const { account, ...rest } = item;

                    if (action === 'disconnect')
                      return {
                        ...rest,
                        status: 'available',
                        version: version + 1,
                      };

                    return {
                      ...rest,
                      status: 'connected',
                      version: version + 1,
                      account: account ?? 'Pulse',
                    };
                  }),
                )
              }
            />
          </>
        )}
      </div>
    </Workspace>
  );
}
