'use client';
import { useMemo, useState } from 'react';

import {
  FilterBuilder,
  ActiveFilters,
  type SavedView,
  modified,
  SavedViews,
  ViewError,
} from '@kit/filters';
import { MetricDelta, MetricTable } from '@kit/metrics';
import { TimeSeriesChart, type Series } from '@kit/metrics/charts';
import {
  formatBucket,
  reportError,
  formatMetricValue as fmt,
} from '@kit/metrics/model';
import {
  ReportBuilder,
  ReportViewer,
  ReportSchedule,
} from '@kit/metrics/reports';
import { Button } from '@kit/ui/button';

import { builtIn, useCollection } from '../filters-preview/minimal';
import {
  catalog,
  deals,
  fields,
  initial,
  runReport,
  type Report,
} from './sales';
import { Dates, Export, ExportDeals } from './shared';
const preset: SavedView<Report> = {
  ...builtIn('Revenue by representative'),
  definition: { ...builtIn('Sales').definition, presentation: initial },
};

const defaults = [preset];

function parse(value: unknown) {
  if (reportError(value, catalog)) throw Error('Unavailable definition');
  return value as Report;
}
export function Weekly() {
  const [subscribed, set] = useState(false);
  const [failNext, simulate] = useState(false);

  return (
    <ReportSchedule
      description="Weekly team activity"
      subscribed={subscribed}
      onChange={async (enabled) => {
        await new Promise((resolve) => setTimeout(resolve, 250));

        if (failNext) {
          simulate(false);
          throw Error('Retry');
        }

        set(enabled);
      }}
    >
      <details className="text-muted-foreground text-xs">
        <summary className="cursor-pointer">Test delivery</summary>
        <Button
          size="xs"
          variant="ghost"
          aria-pressed={failNext}
          onClick={() => simulate(!failNext)}
        >
          Simulate delivery settings error
        </Button>
      </details>
    </ReportSchedule>
  );
}
export default function Builder() {
  const [allowed, allow] = useState(true);

  return (
    <>
      {allowed ? <Authorized /> : <p role="status">Access restricted</p>}
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
        <span>Demo · Reports are saved in this browser</span>
        <Button size="sm" variant="ghost" onClick={() => allow(!allowed)}>
          {allowed ? 'Revoke access' : 'Restore access'}
        </Button>
      </div>
    </>
  );
}
function Authorized() {
  const state = useCollection('metrics', fields, defaults, { initial, parse });
  const { query, filters, presentation, active } = state;
  const value = { ...(presentation ?? initial), filters: query };
  const [last, run] = useState<{ report: Report; key: string }>();
  const [notice, say] = useState('');

  const saved = useMemo(
    () => ({
      ...(active.definition.presentation ?? initial),
      filters: active.definition.query,
    }),
    [active],
  );

  const report = last?.key === active.id ? last.report : saved;
  const dirty = modified(active.definition, query, value);
  const unapplied = JSON.stringify(value) !== JSON.stringify(report);

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3 max-sm:[&_nav>span]:max-w-[calc(100vw-8rem)]">
        <h2 className="text-xl font-semibold tracking-tight">Report builder</h2>
        <SavedViews
          {...state.viewProps}
          label="Saved reports"
          presentation={value}
          onSelect={(view) => {
            state.viewProps.onSelect(view);
            run(undefined);
            say('');
          }}
          onWrite={async (request) => {
            if (request.action === 'create' || request.action === 'update') {
              const error = reportError(value, catalog);
              if (error) throw new ViewError('invalid', error);
              request.definition.presentation = value;
            }

            await state.viewProps.onWrite(request);
            run(undefined);
            say('Report saved');
          }}
        />
      </header>
      <div className="bg-card rounded-xl border p-4 sm:p-5">
        <ReportBuilder
          value={value}
          catalog={catalog}
          selectTrigger={<button type="button" className="font-medium" />}
          metricSelector={{
            trigger: (props, state) => (
              <Button
                {...props}
                type="button"
                variant={state.open ? 'secondary' : 'outline'}
                data-report-metric=""
              />
            ),
            renderOption: (metric) =>
              metric.id === 'monthly-won' ? (
                <span className="grid text-start">
                  {metric.label}
                  <small className="text-muted-foreground">
                    Calendar months only
                  </small>
                </span>
              ) : undefined,
          }}
          dimensionSelector={{
            trigger: (
              <Button type="button" variant="outline" data-report-group="" />
            ),
          }}
          onChange={state.setPresentation}
          dirty={dirty}
          onReset={() => {
            state.setPresentation(report);
            state.setQuery(report.filters);
          }}
          renderActions={({ run, reset }) => (
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label="Report actions"
            >
              {unapplied && reset}
              {run}
            </div>
          )}
          onRun={(v) => {
            run({ report: v, key: active.id });
            say('Report updated');
          }}
          period={(v, onChange) => (
            <Dates layout="fields" value={v} onChange={onChange} />
          )}
          filters={() => (
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <FilterBuilder filters={filters} />
              <ActiveFilters filters={filters} />
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={value.period.weekStart === 7}
                  onChange={(e) =>
                    state.setPresentation({
                      ...value,
                      period: {
                        ...value.period,
                        weekStart: e.target.checked ? 7 : 1,
                      },
                    })
                  }
                />
                Sunday-first weeks
              </label>
            </div>
          )}
        />
        <p
          role="status"
          className="text-muted-foreground mt-2 text-xs empty:hidden"
        >
          {state.issue ||
            (unapplied
              ? 'Run report to apply your changes. Results and exports still use the last run.'
              : notice)}
        </p>
      </div>
      <Results key={JSON.stringify([active.id, report])} report={report} />
      <Weekly />
    </>
  );
}

function comparisonLabel(compare: Report['period']['compare']) {
  if (compare === 'previous') return 'Previous period';
  if (compare === 'custom') return 'Custom dates';
  return 'Previous ' + compare;
}

function Results({ report }: { report: Report }) {
  const result = useMemo(() => runReport(deals(), report), [report]);
  const [focus, select] = useState<string>();
  const { ranking, series, format, table, truncated } = result;
  const selected = ranking.find((item) => item.id === focus);
  const summary = selected ?? result;

  const rows = selected
    ? result.rows.filter((row) => result.dimension(row) === selected.id)
    : result.rows;

  const compare = report.period.compare !== 'none';
  const compact = report.format === 'compact';
  const mode = report.metric === 'rate' ? 'points' : 'relative';

  const metric =
    report.aggregation === 'average'
      ? 'Average won deal'
      : catalog.metrics.find((m) => m.id === report.metric)!.label;

  const heading =
    report.dimension === 'owner' ? 'Sales representative' : 'Region';

  const title = selected ? metric + ' · ' + selected.id : metric;
  const count = report.filters.where.rules.length;
  type Row = (typeof table)[number];

  const groupColumns = selected
    ? series.filter(
        (s) => s.id === selected.id || s.id === selected.id + '-previous',
      )
    : series;

  const totals = [
    { id: 'total', label: 'Overall', key: (r: Row) => r.total },
    ...(compare
      ? [
          {
            id: 'previous',
            label: 'Overall · previous',
            key: (r: Row) => r.previous,
          },
        ]
      : []),
  ];

  const columns = selected ? groupColumns : [...totals, ...groupColumns];

  const trend: Series<Row>[] = columns
    .slice(0, compare ? 2 : 1)
    .map((s, i) => ({
      id: s.id,
      key: s.key,
      format,
      label: i ? comparisonLabel(report.period.compare) : 'Selected period',
      color: i ? 'var(--muted-foreground)' : 'var(--chart-3)',
      ...(i ? { dash: '4 4' } : {}),
    }));

  function span(from?: string, to?: string) {
    if (!from || !to) return '—';

    return (
      formatBucket(from, 'day') +
      (from === to ? '' : ' – ' + formatBucket(to, 'day'))
    );
  }

  const label = (row: Row) =>
    span(row.day, row.end) +
    (compare ? ' vs ' + span(row.before, row.beforeEnd) : '');

  const peak = Math.max(...ranking.map((g) => g.total ?? 0)) || 1;

  return (
    <div className="bg-card @container min-w-0 rounded-xl border p-4 sm:p-5">
      <ReportViewer
        title={title}
        description={
          <>
            {rows.length} {rows.length === 1 ? 'deal' : 'deals'} ·{' '}
            {{ day: 'Daily', week: 'Weekly', month: 'Monthly' }[report.bucket]}
            {count > 0 && (
              <span>
                {' '}
                ·{' '}
                <span>
                  {count} active {count === 1 ? 'condition' : 'conditions'}
                </span>
              </span>
            )}
          </>
        }
        period={report.period}
        partial={result.partial}
        truncated={truncated}
        state={ranking.length ? 'ready' : 'empty'}
        summary={
          <div
            role="status"
            className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
          >
            <strong
              className="text-2xl tracking-tight tabular-nums"
              title={fmt(summary.total, format)}
            >
              {fmt(summary.total, format, 'en-US', compact)}
            </strong>
            {compare && (
              <MetricDelta
                value={summary.total}
                previous={summary.previous}
                mode={mode}
                format={format}
                comparisonLabel={
                  'vs ' + fmt(summary.previous, format, 'en-US', compact)
                }
              />
            )}
            {selected ? (
              <Button
                size="xs"
                variant="outline"
                onClick={() => select(undefined)}
              >
                Show all
              </Button>
            ) : (
              truncated && (
                <span className="text-muted-foreground text-xs">
                  Includes all groups
                </span>
              )
            )}
          </div>
        }
        actions={
          ranking.length > 0 && (
            <div className="[&>button]:bg-background [&>button]:text-foreground [&>button]:border-border [&>button:hover]:bg-muted contents">
              <Export
                head={[
                  'Bucket',
                  'Bucket end',
                  ...(compare ? ['Prior bucket', 'Prior end'] : []),
                  ...columns.map(
                    (s) =>
                      s.label +
                      (format.type === 'currency' ? ' (USD cents)' : ''),
                  ),
                ]}
                rows={table.map((r) => [
                  r.end ? r.day : null,
                  r.end ?? null,
                  ...(compare ? [r.before ?? null, r.beforeEnd ?? null] : []),
                  ...columns.map((s) => s.key(r) ?? null),
                ])}
              />
              {rows.length > 0 && <ExportDeals rows={rows} />}
            </div>
          )
        }
        chart={
          <div className="grid min-w-0 grid-cols-1 gap-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(16rem,32%)]">
            <TimeSeriesChart
              tableToggle={false}
              x="day"
              data={table}
              rowLabel={label}
              height={218}
              tick={(day) =>
                String(day).startsWith('Prior')
                  ? '—'
                  : formatBucket(String(day), report.bucket)
              }
              type={report.chart}
              series={trend}
              label={title}
              valueTick={(n) => fmt(n, format, 'en-US', true)}
            />
            <div
              role="group"
              aria-label={'Breakdown by ' + heading}
              className="min-w-0 border-t pt-4 @2xl:border-s @2xl:border-t-0 @2xl:ps-5 @2xl:pt-0"
            >
              <div className="text-muted-foreground mb-1 flex justify-between px-2 text-xs font-medium">
                <span>
                  {report.dimension === 'owner'
                    ? 'Select representative'
                    : 'Select region'}
                </span>
                <span>{compare ? 'Value / change' : 'Value'}</span>
              </div>
              {ranking.map((group) => (
                <Button
                  key={group.id}
                  variant="ghost"
                  aria-pressed={focus === group.id}
                  onClick={() =>
                    select(focus === group.id ? undefined : group.id)
                  }
                  className="aria-pressed:bg-muted grid h-auto w-full grid-cols-[minmax(0,1fr)_45%] gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-left text-sm"
                >
                  <span className="truncate">
                    <span className="sr-only">Focus </span>
                    {group.id}
                  </span>
                  <span
                    className="text-end tabular-nums"
                    title={fmt(group.total, format)}
                  >
                    {fmt(group.total, format, 'en-US', compact)}
                  </span>
                  <span className="bg-muted h-1 w-full overflow-hidden rounded-full">
                    <span
                      className="block h-full rounded-full bg-(--chart-3)"
                      style={{
                        width: String(((group.total ?? 0) * 100) / peak) + '%',
                      }}
                    />
                  </span>
                  {compare && (
                    <span className="text-end">
                      <MetricDelta
                        value={group.total}
                        previous={group.previous}
                        mode={mode}
                      />
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </div>
        }
        table={
          <MetricTable
            caption={title}
            data={table}
            label={label}
            columns={columns.map((s) => ({
              id: s.id,
              label: s.label,
              value: s.key,
              format,
            }))}
          />
        }
      />
    </div>
  );
}
