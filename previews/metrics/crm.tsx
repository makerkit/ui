'use client';
import { useState, useMemo, useRef, useEffect } from 'react';

import { DataTable } from '@kit/data-table';
import { EntityPicker, entityOption } from '@kit/entity-picker';
import { useFilters, ActiveFilters, FilterBuilder } from '@kit/filters';
import { emptyQuery, compileFilters } from '@kit/filters/model';
import { MetricCard, MetricGroup, Leaderboard } from '@kit/metrics';
import {
  TimeSeriesChart,
  DistributionChart,
  FunnelChart,
  Sparkline,
} from '@kit/metrics/charts';
import {
  DashboardGrid,
  DashboardWidget,
  MetricSelect,
} from '@kit/metrics/dashboard';
import {
  comparisonRange,
  formatMetricValue as fmt,
  formatBucket,
  type Bucket,
  type ChartKind,
} from '@kit/metrics/model';
import { MoneyInput } from '@kit/money-input';
import { PropertyValue } from '@kit/properties';
import { ActivityFeed, ActivityItem } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@kit/ui/sheet';

import { Weekly } from './builder';
import {
  sum,
  measure,
  wins,
  within,
  deals,
  fields,
  money,
  pct,
  people,
  stages,
  period,
  byBucket,
  today,
  type Deal,
} from './sales';
import { Dates, Export, ExportDeals, Header } from './shared';

const labels = {
  revenue: 'Closed revenue',
  count: 'Deals won',
  rate: 'Win rate',
  average: 'Average deal size',
};

type Key = keyof typeof labels;

function format(k: Key) {
  if (k === 'count') return { type: 'integer' } as const;
  return k === 'rate' ? pct : money;
}

function Edit({
  deal,
  onSave,
  cancel,
}: {
  deal: Deal;
  cancel: () => void;
  onSave: (d: Deal) => void;
}) {
  const [draft, set] = useState<number | null>(deal.amount);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector('input')?.focus();
  }, []);

  return (
    <div
      ref={panel}
      className="bg-muted flex flex-wrap items-end gap-2 rounded-lg p-3"
    >
      <strong className="w-full text-sm">{deal.title}</strong>
      <MoneyInput
        label="Deal amount"
        currency="USD"
        value={draft}
        onValueChange={set}
      />
      <Button
        disabled={draft === null || draft < 0 || draft === deal.amount}
        onClick={() => {
          if (draft !== null) onSave({ ...deal, amount: draft });
        }}
      >
        Save amount
      </Button>
      <Button variant="ghost" onClick={cancel}>
        Cancel
      </Button>
    </div>
  );
}
export default function Sales() {
  const [all, set] = useState(deals);
  const [owner, filter] = useState<string | null>(null);
  const [dates, change] = useState(period);
  const [metric, pick] = useState<Key>('revenue');
  const [bucket, group] = useState<Bucket>('day');
  const [kind, style] = useState<ChartKind>('area');
  const [detail, open] = useState<{ ids: string[]; label: string }>();
  const trigger = useRef<HTMLButtonElement | null>(null);

  function closeEditor() {
    modify(undefined);
    trigger.current?.focus();
  }

  const [edit, modify] = useState<Deal>();
  const [expanded, expand] = useState(false);
  const [notice, say] = useState('');

  const rows = useMemo(
    () => all.filter((d) => !owner || d.owner === owner),
    [all, owner],
  );

  const prior = comparisonRange(dates);
  const closed = rows.filter((d) => within(d.close, dates.range));
  const previous = prior ? rows.filter((d) => within(d.close, prior)) : [];

  const pipeline = rows
    .filter((d) => d.close > today)
    .sort((a, b) => a.close.localeCompare(b.close));

  const current = measure(closed);
  const before = measure(previous);

  const risk = pipeline.filter(
    (d) => d.stage !== 'Negotiation' && d.close <= '2027-01-22',
  );

  const currentBuckets = byBucket(closed, dates.range, bucket);
  const priorBuckets = prior ? byBucket(previous, prior, bucket) : [];

  const points = Array.from(
    { length: Math.max(currentBuckets.length, priorBuckets.length) },
    (_, i) => {
      const a = currentBuckets[i],
        b = priorBuckets[i];

      return {
        day: a?.day ?? 'Prior only ' + String(i + 1),
        now: a ? measure(a.rows) : null,
        baseline: b ? measure(b.rows) : null,
        rows: a?.rows ?? [],
        past: b?.rows ?? [],
        prior: b?.day,
      };
    },
  );

  const cohort = rows.filter((d) => within(d.created, dates.range));

  const funnel = [...stages, 'Won'].map((label) => ({
    id: label,
    label,
    value: cohort.filter((d) =>
      d.events.some((e) => e.stage === label && e.day <= dates.range.to),
    ).length,
  }));

  const [query, setQuery] = useState(() => emptyQuery());

  const filters = useFilters({
    fields,
    context: detail?.label ?? 'closed',
    value: query,
    onChange: setQuery,
  });

  const drill = (label: string, items: Deal[]) => {
    setQuery(emptyQuery());
    modify(undefined);
    say('');
    open({ label, ids: items.map((d) => d.id) });
  };

  const ids = new Set(detail?.ids);

  const matching = all
    .filter((d) => ids.has(d.id))
    .filter(
      compileFilters(fields, query, { now: new Date(today), zone: dates.zone }),
    );

  const headline = labels[metric];
  const report = metric === 'rate' ? closed : wins(closed);

  const chart = (
    <TimeSeriesChart
      data={points}
      x="day"
      label={headline}
      type={kind}
      height={expanded ? 390 : 300}
      tick={(v) =>
        String(v).startsWith('Prior')
          ? String(v)
          : formatBucket(String(v), bucket)
      }
      rowLabel={(row) => (row.prior ? row.day + ' vs ' + row.prior : row.day)}
      series={[
        {
          key: (r) => r.now?.[metric],
          id: 'current',
          label: 'Selected period',
          color: 'var(--chart-3)',
          format: format(metric),
        },
        ...(prior
          ? [
              {
                key: (r: (typeof points)[number]) => r.baseline?.[metric],
                id: 'previous',
                label:
                  dates.compare === 'previous'
                    ? 'Previous period'
                    : 'Comparison',
                type: 'line' as const,
                color: 'var(--muted-foreground)',
                dash: '5 4',
                format: format(metric),
              },
            ]
          : []),
      ]}
      onPointSelect={({ row, seriesId }) => {
        const past = seriesId === 'previous';
        const items = past ? row.past : row.rows;

        drill(
          headline + ' · ' + String(past ? row.prior : row.day),
          metric === 'rate' ? items : wins(items),
        );
      }}
    />
  );

  return (
    <>
      <Header
        title="Sales overview"
        description="Northstar · USD · through Jan 15, 2027 UTC"
      >
        <Dates value={dates} onChange={change} />
        <EntityPicker
          {...entityOption}
          label="Owner"
          placeholder="All owners"
          clearable
          options={people}
          value={owner}
          onChange={filter}
        />
        <ExportDeals rows={report} />
      </Header>
      <MetricGroup minWidth={150}>
        {(Object.keys(labels) as Key[]).map((k) => (
          <MetricCard
            key={k}
            label={labels[k]}
            value={current[k]}
            previous={prior ? before[k] : null}
            format={format(k)}
            mode={k === 'rate' ? 'points' : 'relative'}
            selected={k === metric}
            onSelect={() => pick(k)}
            sparkline={
              <Sparkline
                height={30}
                data={points}
                dataKey={(r) => r.now?.[k]}
                type="area"
                label={labels[k]}
                color={
                  k === metric ? 'var(--chart-3)' : 'var(--muted-foreground)'
                }
              />
            }
          />
        ))}
      </MetricGroup>
      <DashboardGrid>
        <DashboardWidget
          span={8}
          title={headline}
          description={
            prior
              ? 'Compared with ' +
                formatBucket(prior.from, 'day') +
                ' – ' +
                formatBucket(prior.to, 'day')
              : 'By close date'
          }
          toolbar={
            <>
              <MetricSelect
                label="Granularity"
                options={['day', 'week', 'month']}
                value={bucket}
                onChange={group}
              />
              <MetricSelect
                label="Chart type"
                options={['area', 'bar', 'line']}
                value={kind}
                onChange={style}
              />
            </>
          }
          actions={
            <Button size="xs" variant="outline" onClick={() => expand(true)}>
              Expand
            </Button>
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="link"
                size="xs"
                onClick={() => drill(headline, report)}
              >
                View underlying deals ({report.length}) →
              </Button>
              <Export
                head={[
                  'Bucket',
                  headline +
                    {
                      rate: ' (fraction)',
                      count: '',
                      revenue: ' (USD cents)',
                      average: ' (USD cents)',
                    }[metric],
                  ...(prior ? ['Prior bucket', 'Previous value'] : []),
                ]}
                rows={points.map((r) => [
                  r.day,
                  r.now?.[metric] ?? null,
                  ...(prior
                    ? [r.prior ?? null, r.baseline?.[metric] ?? null]
                    : []),
                ])}
              />
            </div>
          }
        >
          {!expanded && chart}
        </DashboardWidget>
        <DashboardWidget
          span={4}
          title="Open pipeline"
          description="Current snapshot · all expected dates"
        >
          <Button
            className="h-auto self-start p-0 text-2xl font-semibold tracking-tight tabular-nums"
            variant="link"
            onClick={() => drill('Open pipeline', pipeline)}
          >
            {fmt(sum(pipeline), money)}
          </Button>
          <DistributionChart
            center={
              <>
                {pipeline.length}
                <span className="text-muted-foreground text-xs font-normal">
                  open deals
                </span>
              </>
            }
            data={stages.map((label, i) => ({
              id: label,
              label,
              color: 'var(--chart-' + String(i + 1) + ')',
              value: sum(pipeline.filter((d) => d.stage === label)),
            }))}
            format={money}
            onSelect={(r) =>
              drill(
                r.label,
                pipeline.filter((d) => d.stage === r.id),
              )
            }
          />
        </DashboardWidget>
        <DashboardWidget
          span={6}
          title="Sales performance"
          description="Won revenue by owner"
        >
          <Leaderboard
            data={people
              .filter((p) => !owner || owner === p.id)
              .map((p) => ({
                ...p,
                value: sum(wins(closed).filter((d) => d.owner === p.id)),
                previous: prior
                  ? sum(wins(previous).filter((d) => d.owner === p.id))
                  : null,
              }))}
            format={money}
            avatar={(p) => (
              <span className="bg-muted grid size-7 place-items-center rounded-full text-xs">
                {p.label
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </span>
            )}
            onSelect={(person) =>
              drill(
                person.label,
                wins(closed).filter((d) => d.owner === person.id),
              )
            }
            progress
          />
        </DashboardWidget>
        <DashboardWidget
          span={6}
          title="Conversion funnel"
          description="Created in range · milestones reached by period end"
        >
          <FunnelChart
            stages={funnel}
            onSelect={(s) =>
              drill(
                s.label,
                cohort.filter((d) =>
                  d.events.some(
                    (e) => e.stage === s.id && e.day <= dates.range.to,
                  ),
                ),
              )
            }
          />
        </DashboardWidget>
        {[
          { name: 'Closing next', list: pipeline },
          { name: 'Deals at risk', list: risk },
        ].map(({ name, list }) => (
          <DashboardWidget
            key={name}
            span={4}
            title={name}
            description={
              name === 'Closing next'
                ? 'Open deals by expected date'
                : 'Due in 7 days · before negotiation'
            }
          >
            {list.slice(0, 5).map((d) => (
              <Button
                key={d.id}
                variant="ghost"
                className="justify-between gap-1 px-0"
                onClick={() => drill(d.title, [d])}
              >
                <span className="truncate">{d.title}</span>
                <span className="text-muted-foreground text-xs">
                  {d.close.slice(5)} · {fmt(d.amount, money, undefined, true)}
                </span>
              </Button>
            ))}
            {!list.length && 'No matching deals'}
          </DashboardWidget>
        ))}
        <DashboardWidget title="Recent activity" span={4}>
          <ActivityFeed
            items={closed.sort((a, b) => b.close.localeCompare(a.close))}
            limit={4}
            getId={(d) => d.id}
            getTimestamp={(d) => d.close + 'T12:00:00Z'}
            renderItem={(d) => (
              <ActivityItem timestamp={d.close + 'T12:00:00Z'}>
                {d.owner} · {d.title} · {d.stage}
              </ActivityItem>
            )}
          />
        </DashboardWidget>
      </DashboardGrid>
      <Weekly />
      <Dialog open={expanded} onOpenChange={expand}>
        <DialogContent className="sm:max-w-4xl">
          <DialogTitle>{headline}</DialogTitle>
          <DialogDescription>Close dates · UTC</DialogDescription>
          {expanded && chart}
        </DialogContent>
      </Dialog>
      <Sheet
        open={!!detail}
        onOpenChange={(v) => {
          if (!v) open(undefined);
        }}
      >
        <SheetContent className="w-full overflow-y-auto p-5 sm:max-w-3xl">
          <SheetTitle>{detail?.label}</SheetTitle>
          <SheetDescription>
            {matching.length} deals · {fmt(sum(matching), money)} ·{' '}
            {owner ?? 'All owners'} · UTC
          </SheetDescription>
          {detail && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <FilterBuilder filters={filters} />
                <ActiveFilters filters={filters} />
                <ExportDeals rows={matching} />
              </div>
              {edit && matching.some((d) => d.id === edit.id) && (
                <Edit
                  key={edit.id}
                  deal={edit}
                  cancel={closeEditor}
                  onSave={(d) => {
                    if (
                      all.find((a) => a.id === d.id)?.revision !== d.revision
                    ) {
                      say('Deal changed. Reopen to review.');
                      return;
                    }

                    set(
                      all.map((a) =>
                        a.id === d.id ? { ...d, revision: d.revision + 1 } : a,
                      ),
                    );

                    closeEditor();
                    say('Deal updated');
                  }}
                />
              )}
              <p role="status">{notice}</p>
              {matching.length > 0 && <Comparison data={matching} />}
              <DataTable
                data={matching}
                getRowId={(d) => d.id}
                columns={[
                  { accessorKey: 'title', header: 'Company' },
                  { accessorKey: 'owner', header: 'Owner' },
                  { accessorKey: 'stage', header: 'Stage' },
                  { accessorKey: 'close', header: 'Close' },
                  {
                    accessorKey: 'amount',
                    header: 'Amount',
                    cell: ({ row }) => (
                      <PropertyValue
                        type="currency"
                        currency="USD"
                        units="minor"
                        value={row.original.amount}
                      />
                    ),
                  },
                ]}
                renderRowActions={(d) => (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={(e) => {
                      say('');
                      trigger.current = e.currentTarget;
                      modify(d);
                    }}
                  >
                    Edit {d.title}
                  </Button>
                )}
              />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
function Comparison({ data }: { data: Deal[] }) {
  return (
    <TimeSeriesChart
      data={people.map((p) => ({
        name: p.label,
        value: sum(data.filter((d) => d.owner === p.id)),
      }))}
      x="name"
      type="bar"
      height={135}
      series={[{ key: 'value', label: 'Deal value', format: money }]}
    />
  );
}
