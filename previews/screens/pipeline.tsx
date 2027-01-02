'use client';

import {
  CalendarDays,
  ChartColumn,
  Aperture,
  Box,
  CircleDashed,
  Columns3,
  Gem,
  Layers,
  Mountain,
  Orbit,
  Radio,
  Shell,
  Sparkles,
  Table2,
  Triangle,
  Waves,
  Zap,
} from 'lucide-react';
import { useState } from 'react';

import { Calendar } from '@kit/calendar';
import { DataTable, type ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { KanbanBoard } from '@kit/kanban';
import { MetricCard, MetricGroup } from '@kit/metrics';
import { EditableProperty, Property, PropertyList } from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { useRecordViews } from './record-views';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

const stages = [
  { id: 'Discovery', color: 'bg-sky-500', probability: 0.2 },
  { id: 'Proposal', color: 'bg-violet-500', probability: 0.5 },
  { id: 'Negotiation', color: 'bg-amber-500', probability: 0.8 },
  { id: 'Won', color: 'bg-emerald-500', probability: 1 },
];

const seed = [
  [
    'd1',
    'Summit',
    Mountain,
    'bg-blue-600',
    'Enterprise rollout',
    48000,
    'Discovery',
    'Ada Park',
    'Jun 18',
  ],
  [
    'd2',
    'Flare Labs',
    Zap,
    'bg-rose-500',
    'Team licenses',
    12500,
    'Discovery',
    'Leo Wong',
    'Jun 24',
  ],
  [
    'd3',
    'Waveform',
    Waves,
    'bg-cyan-600',
    'Partner program',
    21300,
    'Discovery',
    'Mia Jones',
    'Jun 28',
  ],
  [
    'd4',
    'Outline',
    Box,
    'bg-zinc-800',
    'Platform migration',
    36000,
    'Proposal',
    'Mia Jones',
    'Jun 13',
  ],
  [
    'd5',
    'Bloom',
    Aperture,
    'bg-orange-500',
    'Design partnership',
    28000,
    'Proposal',
    'Ada Park',
    'Jun 19',
  ],
  [
    'd6',
    'Orbit',
    Orbit,
    'bg-indigo-600',
    'Annual renewal',
    16700,
    'Proposal',
    'Leo Wong',
    'Jun 25',
  ],
  [
    'd7',
    'Lattice',
    Layers,
    'bg-teal-600',
    'North America expansion',
    72000,
    'Negotiation',
    'Leo Wong',
    'Jun 12',
  ],
  [
    'd8',
    'Prism',
    Triangle,
    'bg-purple-600',
    'Security add-on',
    18500,
    'Negotiation',
    'Ada Park',
    'Jun 16',
  ],
  [
    'd9',
    'Facet',
    Gem,
    'bg-pink-600',
    'Annual contract',
    34000,
    'Negotiation',
    'Mia Jones',
    'Jun 21',
  ],
  [
    'd10',
    'Helix',
    Shell,
    'bg-violet-500',
    'Studio upgrade',
    24500,
    'Won',
    'Mia Jones',
    'Jun 8',
  ],
  [
    'd11',
    'Beacon',
    Radio,
    'bg-emerald-600',
    'Pilot conversion',
    32000,
    'Won',
    'Leo Wong',
    'Jun 4',
  ],
  [
    'd12',
    'Stellar',
    Sparkles,
    'bg-amber-600',
    'Enterprise renewal',
    45000,
    'Won',
    'Ada Park',
    'Jun 2',
  ],
] satisfies Array<
  [string, string, typeof Box, string, string, number, string, string, string]
>;

const initial = seed.map(
  ([id, company, icon, color, project, amount, stage, owner, close]) => ({
    id,
    company,
    icon,
    color,
    project,
    amount,
    stage,
    owner,
    close: '2027-06-' + close.slice(4).padStart(2, '0'),
  }),
);

type Deal = (typeof initial)[number];

const fields = defineFilters<Deal>([
  { id: 'company', type: 'text', label: 'Company' },
  { id: 'owner', type: 'text', label: 'Owner' },
  { id: 'amount', type: 'number', label: 'Amount (USD)' },
  {
    id: 'stage',
    type: 'status',
    label: 'Stage',
    options: stages.map((s) => ({ value: s.id, label: s.id })),
  },
  { id: 'close', type: 'date', label: 'Close date' },
]);

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const usd = (amount: number) => currency.format(amount);

const sum = (rows: readonly Deal[]) =>
  rows.reduce((total, d) => total + d.amount, 0);

const getId = (deal: Deal) => deal.id;

const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export default function Pipeline(props: WorkspaceOptions) {
  const [deals, setDeals] = useState(initial);
  const [selected, open] = useState<string>();
  const [board, showBoard] = useState(true);

  const nav = useSection([
    ['Pipeline', Columns3, deals.length],
    ['Close calendar', CalendarDays],
    ['Forecast', ChartColumn],
  ]);

  const { rows: visible, toolbar } = useRecordViews(deals, fields, {
    scope: 'summit:alex:deals:1',
    placeholder: 'Search deals…',
    expanded: true,
    search: (r) => [r.company, r.project, r.owner].join(' '),
    presets: [
      ['All deals'],
      ['High value', { field: 'amount', operator: 'gte', values: ['40000'] }],
      [
        'Negotiating',
        { field: 'stage', operator: 'eq', values: ['Negotiation'] },
      ],
      [
        'Closing soon',
        { field: 'stage', operator: 'neq', values: ['Won'] },
        {
          field: 'close',
          operator: 'between',
          values: ['2027-06-14', '2027-06-21'],
        },
      ],
    ],
  });

  const lanes = stages.map((stage) => ({
    ...stage,
    title: stage.id,
    items: visible.filter((d) => d.stage === stage.id),
  }));

  const total = sum(visible);
  const won = sum(visible.filter((d) => d.stage === 'Won'));

  const forecast = lanes.reduce(
    (n, lane) => n + sum(lane.items) * lane.probability,
    0,
  );

  const current = deals.find((d) => d.id === selected);

  function update(id: string, patch: Partial<Deal>) {
    setDeals((rows) => rows.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function company(deal: Deal) {
    const Icon = deal.icon;

    return (
      <button
        className="flex items-center gap-2.5 font-semibold hover:underline"
        onClick={() => open(deal.id)}
      >
        <span
          className={
            'grid size-8 shrink-0 place-items-center rounded-lg text-white ' +
            deal.color
          }
        >
          <Icon size={18} />
        </span>
        {deal.company}
      </button>
    );
  }

  const columns: ColumnDef<Deal>[] = [
    {
      accessorKey: 'company',
      header: 'Company',
      cell: ({ row }) => company(row.original),
    },
    { accessorKey: 'project', header: 'Opportunity' },
    { accessorKey: 'owner', header: 'Owner' },
    { accessorKey: 'stage', header: 'Stage' },
    { accessorKey: 'close', header: 'Close date' },
    {
      accessorKey: 'amount',
      header: 'Value',
      cell: ({ row }) => usd(row.original.amount),
      meta: { makerkit: { numeric: true } },
    },
  ];

  return (
    <Workspace
      {...props}
      {...nav}
      name="Summit CRM"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-indigo-600 text-white">
          <Layers size={15} />
        </span>
      }
      notifications={[
        ['Close calendar', 'Closing dates updated', 'Check the June schedule.'],
        [
          'Forecast',
          'Quarterly review',
          'Review the weighted revenue forecast.',
        ],
      ]}
      records={{
        label: 'Opportunities',
        items: deals.map((d) => ({
          id: d.id,
          title: d.company,
          description: d.project,
        })),
        open: (id) => {
          nav.go('Pipeline');
          open(id);
        },
      }}
    >
      <div className="mx-auto max-w-[1550px] px-3 pb-4 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-xl font-semibold tracking-tight">
            {nav.page === 'Pipeline' ? 'Sales pipeline' : nav.page}
          </h1>
          {nav.page === 'Pipeline' && (
            <div
              role="group"
              aria-label="View"
              className="bg-muted flex gap-1 rounded-lg p-1"
            >
              {(['Board', 'Table'] as const).map((name) => (
                <Button
                  key={name}
                  variant="ghost"
                  size="sm"
                  className="aria-pressed:bg-background aria-pressed:shadow-xs"
                  aria-pressed={board === (name === 'Board')}
                  onClick={() => showBoard(name === 'Board')}
                >
                  {name === 'Board' ? <Columns3 /> : <Table2 />}
                  {name}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="bg-card my-4 grid grid-cols-2 gap-y-5 rounded-xl border py-5 sm:grid-cols-4">
          {[
            ['Opportunities', visible.length],
            ['Open value', usd(total - won)],
            ['Weighted forecast', usd(forecast)],
            ['Closed won', usd(won)],
          ].map(([label, value]) => (
            <div
              key={label}
              className="px-4 even:border-s sm:border-s sm:px-6 sm:first:border-0"
            >
              <div className="text-muted-foreground text-xs">{label}</div>
              <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                {value}
              </div>
            </div>
          ))}
          <div
            aria-hidden
            className="bg-muted col-span-full mx-4 flex h-1.5 overflow-hidden rounded-full sm:mx-6"
          >
            {lanes.map((lane) => (
              <span
                key={lane.id}
                className={lane.color}
                style={{
                  width: (total ? (100 * sum(lane.items)) / total : 0) + '%',
                }}
              />
            ))}
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">{toolbar}</div>
        {nav.page === 'Close calendar' && (
          <Calendar
            events={visible}
            now="2027-06-12T09:00:00Z"
            getEvent={(d) => ({
              id: d.id,
              title: d.company + ' · ' + usd(d.amount),
              kind: 'date',
              date: d.close,
              color: d.stage === 'Won' ? 'positive' : 'accent',
            })}
            onEventClick={(d) => open(d.id)}
          />
        )}
        {nav.page === 'Forecast' && (
          <div className="space-y-5">
            <MetricGroup>
              {lanes.map((lane) => (
                <MetricCard
                  key={lane.id}
                  label={lane.title}
                  description={lane.probability * 100 + '% probability'}
                  value={sum(lane.items) * lane.probability}
                  format={{ type: 'currency', currency: 'USD' }}
                />
              ))}
            </MetricGroup>
            <DataTable
              caption="Forecast by deal"
              layout="auto"
              getRowId={getId}
              columns={[
                ...columns,
                {
                  id: 'weighted',
                  header: 'Weighted',
                  accessorFn: (d) =>
                    d.amount *
                    stages.find((stage) => stage.id === d.stage)!.probability,
                  cell: ({ getValue }) => usd(Number(getValue())),
                },
              ]}
              data={visible}
              pagination={false}
            />
          </div>
        )}
        {nav.page === 'Pipeline' && (
          <>
            {board && visible.length > 0 && (
              <KanbanBoard
                className="h-[max(29rem,calc(100dvh-19rem))] xl:[&_[data-slot=kanban-column]]:w-auto xl:[&_[data-slot=kanban-column]]:flex-1"
                columns={lanes}
                getId={getId}
                getLabel={(deal) => deal.company}
                renderColumnHeader={(lane) => (
                  <>
                    <span
                      className={
                        'size-2 rounded-full ' +
                        stages.find((s) => s.id === lane.id)!.color
                      }
                    />
                    {lane.title}{' '}
                    <span className="text-muted-foreground text-xs">
                      {lane.items.length}
                    </span>
                  </>
                )}
                renderColumnCount={(lane) => usd(sum(lane.items))}
                renderCard={(deal) => (
                  <div>
                    {company(deal)}
                    <div className="text-muted-foreground mt-3 text-xs">
                      {deal.project}
                    </div>
                    <div className="mt-1 text-lg font-semibold tracking-tight">
                      {usd(deal.amount)}
                    </div>
                    <div className="text-muted-foreground mt-3 flex items-center gap-1.5 border-t pt-2 text-xs">
                      <span className="grid size-6 place-items-center rounded-full bg-indigo-500/10 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                        {deal.owner
                          .split(' ')
                          .map((s) => s[0])
                          .join('')}
                      </span>
                      {deal.owner}
                      <span className="ms-auto">
                        {dateLabel.format(new Date(deal.close))}
                      </span>
                    </div>
                  </div>
                )}
                onMove={async (move) => {
                  const moved = deals.find((d) => d.id === move.id)!;
                  const next = deals.filter((d) => d.id !== move.id);

                  const index =
                    move.beforeId === null
                      ? next.length
                      : next.findIndex((d) => d.id === move.beforeId);

                  if (index < 0) return 'rejected';
                  next.splice(index, 0, { ...moved, stage: move.to });
                  setDeals(next);
                  return 'accepted';
                }}
              />
            )}
            {board && !visible.length && (
              <div className="text-muted-foreground grid justify-items-center gap-3 rounded-xl border border-dashed py-20 text-sm">
                <CircleDashed />
                No matching deals
              </div>
            )}
            {!board && (
              <DataTable
                caption="Sales pipeline"
                preferences={{
                  defaults: { columnPinning: { left: ['company'] } },
                }}
                getRowId={getId}
                columns={columns}
                data={visible}
                pagination={false}
                layout="auto"
              />
            )}
          </>
        )}
        <Dialog
          open={!!current}
          onOpenChange={(value) => {
            if (!value) open(undefined);
          }}
        >
          {current && (
            <DialogContent key={current.id}>
              <DialogTitle>{current.company}</DialogTitle>
              <PropertyList>
                <EditableProperty
                  label="Stage"
                  type="select"
                  required
                  options={stages.map(({ id }) => ({ label: id, value: id }))}
                  value={current.stage}
                  commit="immediate"
                  onSave={(stage) => update(current.id, { stage })}
                />
                <EditableProperty
                  label="Close date"
                  type="date"
                  required
                  value={current.close}
                  onSave={(close) => update(current.id, { close })}
                />
                <Property label="Owner">{current.owner}</Property>
                <EditableProperty
                  label="Opportunity"
                  type="text"
                  required
                  value={current.project}
                  onSave={(project) => update(current.id, { project })}
                />
                <EditableProperty
                  label="Value"
                  type="currency"
                  currency="USD"
                  units="major"
                  min={0}
                  integer
                  required
                  value={current.amount}
                  onSave={(amount) => update(current.id, { amount })}
                />
              </PropertyList>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </Workspace>
  );
}
