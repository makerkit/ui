'use client';

import {
  CalendarDays,
  ChartColumn,
  Columns3,
  GripVertical,
  Layers,
  Table2,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Calendar } from '@kit/calendar';
import { DataTable, type ColumnDef } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { KanbanBoard } from '@kit/kanban';
import { MetricCard, MetricGroup } from '@kit/metrics';
import { EditableProperty, Property, PropertyList } from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { completeDemo } from './demo-completion';
import { initial, stages, type Deal } from './pipeline/deals';
import { useRecordViews } from './record-views';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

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

  const {
    rows: visible,
    toolbar,
    empty,
  } = useRecordViews(deals, fields, {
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

  const [win, showWin] = useState<Deal>();

  useEffect(() => {
    if (!win) return;
    const timer = window.setTimeout(() => showWin(undefined), 9000);
    return () => window.clearTimeout(timer);
  }, [win]);

  function announceWin(deal: Deal, stage: string) {
    if (stage !== 'Won' || deal.stage === stage) return;
    completeDemo();
    showWin(deal);
  }

  const prior = stages.find((s) => s.id === win?.stage)?.probability ?? 0;

  function update(id: string, patch: Partial<Deal>) {
    if (patch.stage && current) announceWin(current, patch.stage);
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
      {win && (
        <div
          role="status"
          className="bg-card fixed end-3 bottom-3 z-30 max-w-[min(25rem,calc(100%-1.5rem))] rounded-xl border p-3 text-sm shadow-lg"
        >
          <p className="font-medium text-emerald-700 dark:text-emerald-400">
            {win.company} won · +{usd(win.amount * (1 - prior))} weighted
            forecast
          </p>
          <p className="text-muted-foreground my-1 text-xs">
            {win.stage} already counted {prior * 100}% of {usd(win.amount)}. Won
            counts 100%.
          </p>
          <div className="flex gap-2">
            <Button
              size="xs"
              onClick={() => {
                showWin(undefined);
                open(undefined);
                nav.go('Forecast');
              }}
            >
              Forecast
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => showWin(undefined)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}
      <div className="@container mx-auto max-w-[1550px] px-3 pb-4 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
        <div className="bg-card my-3 grid grid-cols-2 gap-y-3 rounded-xl border py-3 sm:grid-cols-4 [@media(min-height:700px)]:sm:gap-y-5 [@media(min-height:700px)]:sm:py-5">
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
        {!visible.length && empty('deals')}
        {visible.length > 0 && nav.page === 'Close calendar' && (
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
        {visible.length > 0 && nav.page === 'Forecast' && (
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
        {visible.length > 0 && nav.page === 'Pipeline' && (
          <>
            {board && (
              <KanbanBoard
                className="h-[max(29rem,calc(100dvh-19rem))] @min-[50rem]:[&_[data-slot=kanban-column]]:w-auto @min-[50rem]:[&_[data-slot=kanban-column]]:flex-1"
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
                    <span className="text-muted-foreground text-xs @min-[50rem]:hidden @min-[60rem]:inline">
                      {lane.items.length}
                    </span>
                  </>
                )}
                renderColumnCount={(lane) => usd(sum(lane.items))}
                renderCard={(deal) => (
                  <div className="text-sm">
                    {company(deal)}
                    <div className="text-muted-foreground mt-2 text-xs">
                      {deal.project}
                    </div>
                    <div className="mt-1 text-lg font-semibold tracking-tight">
                      {usd(deal.amount)}
                    </div>
                    <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-1.5 border-t pt-2 text-xs">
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
                renderCardLayout={(_, { content, handle }) => (
                  <div className="relative p-3">
                    {content}
                    {handle?.((props) => (
                      <button
                        {...props}
                        type="button"
                        className={
                          props.className +
                          ' absolute end-1 top-1.5 gap-0.5 px-1! text-xs'
                        }
                      >
                        <GripVertical className="size-3 @min-[50rem]:@max-[54rem]:hidden" />
                        Move
                      </button>
                    ))}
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
                  announceWin(moved, move.to);
                  return 'accepted';
                }}
              />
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
