'use client';
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { MetricStatus, type MetricState } from './cards';
import {
  MetricSelect,
  MetricSelector,
  DimensionSelector,
  ChartToolbar,
  type SelectorPresentation,
} from './controls';
import {
  metricBuckets,
  reportBuckets,
  resolveReportCombination,
  type ReportCombination,
  type MetricDefinition,
  reportError,
  type ReportDefinition,
  type Catalog,
  type Period,
  comparisonRange,
  validRange,
} from './model';
type Control<T> = (value: T, update: (v: T) => void) => ReactNode;

/** Already wired to the current report, permissions, validation and pending state. */
export type ReportActions = {
  reset: ReactNode;
  save: ReactNode;
  saveAs: ReactNode;
  run: ReactNode;
  defaultActions: ReactNode;
};

export function ReportBuilder<F>({
  value,
  catalog,
  onChange,
  onRun,
  period,
  filters,
  dirty,
  onSave,
  onReset,
  pending,
  children,
  className,
  selectTrigger,
  metricSelector,
  dimensionSelector,
  renderActions,
  translate: t = (label) => label,
}: {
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
}) {
  const metric = catalog.metrics.find((m) => m.id === value.metric);
  const select = { trigger: selectTrigger, translate: t, disabled: !!pending };

  const update = (patch: Partial<typeof value>) =>
    onChange({ ...value, ...patch });

  const intervals = (next: ReportCombination) =>
    catalog.validateCombination
      ? reportBuckets(next, catalog)
      : metricBuckets(catalog.metrics.find((m) => m.id === next.metric)!);

  function candidate(patch: Partial<ReportCombination>) {
    const next = { ...value, ...patch };

    if (catalog.validateCombination) {
      const fixed =
        patch.metric !== undefined
          ? undefined
          : (['dimension', 'aggregation', 'chart'] as const).find(
              (key) => patch[key] !== undefined,
            );

      const resolved = resolveReportCombination(next, catalog, fixed);
      return resolved && { ...next, ...resolved };
    }

    const allowed = intervals(next);

    return {
      ...next,
      bucket: allowed.includes(next.bucket)
        ? next.bucket
        : (allowed[0] ?? next.bucket),
    };
  }

  function change(patch: Partial<ReportCombination>) {
    const next = candidate(patch);

    if (next) {
      onChange(next);
    }
  }

  function forMetric(m: MetricDefinition) {
    const dimension =
      [value.dimension, ...m.dimensions].find(
        (key) =>
          m.dimensions.includes(key) &&
          catalog.dimensions.some((d) => d.id === key && !d.disabled),
      ) ?? m.dimensions[0]!;

    return candidate({
      metric: m.id,
      dimension,
      aggregation: m.aggregations.includes(value.aggregation)
        ? value.aggregation
        : m.aggregations[0]!,
      chart: m.charts.includes(value.chart) ? value.chart : m.charts[0]!,
    });
  }

  const error = reportError(value, catalog);
  const [expanded, setExpanded] = useState(false);
  const optionsId = useId();
  const errorId = optionsId + '-error';
  const panel = useRef<HTMLDivElement>(null);

  const invalidLimit =
    !Number.isInteger(value.limit) ||
    value.limit < 1 ||
    value.limit > catalog.maxRows;

  const showOptions = expanded || invalidLimit;

  const reset = onReset && (
    <Button
      type="button"
      variant="ghost"
      onClick={onReset}
      disabled={!!pending}
    >
      {t('Reset')}
    </Button>
  );

  const save = onSave && (
    <Button
      type="button"
      variant="outline"
      disabled={!!pending || !!error || !dirty}
      onClick={() => onSave(false)}
    >
      {t('Save')}
    </Button>
  );

  const saveAs = onSave && (
    <Button
      type="button"
      variant="outline"
      disabled={!!pending || !!error}
      onClick={() => onSave(true)}
    >
      {t('Save as')}
    </Button>
  );

  const run = onRun && (
    <Button
      type="button"
      className="px-4"
      disabled={!!pending || !!error}
      onClick={() => onRun(value)}
    >
      {t('Run report')}
    </Button>
  );

  const defaultActions = (
    <>
      {reset}
      {save}
      {saveAs}
      {run}
    </>
  );

  const actions = renderActions?.({ reset, save, saveAs, run, defaultActions });

  return (
    <fieldset
      data-slot="report-builder"
      disabled={!!pending}
      className={'@container min-w-0 text-sm print:hidden ' + (className ?? '')}
    >
      <legend className="sr-only">{t('Report settings')}</legend>
      <div
        data-slot="report-controls"
        className="grid min-w-0 gap-3 @min-[17rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] @2xl:gap-4"
      >
        <Field label={t('Metric')}>
          {(id) => (
            <MetricSelector
              {...metricSelector}
              id={id}
              disabled={!!pending}
              label={t('Metric')}
              translate={t}
              options={
                catalog.validateCombination
                  ? catalog.metrics.map((m) => ({
                      ...m,
                      disabled: !!m.disabled || !forMetric(m),
                    }))
                  : catalog.metrics
              }
              value={value.metric}
              onChange={(id) => {
                const selected = catalog.metrics.find(
                  (m) => m.id === id && !m.disabled,
                );

                const next = selected && forMetric(selected);

                if (next) {
                  onChange(next);
                }
              }}
            />
          )}
        </Field>
        <Field label={t('Aggregation')}>
          {(id) => (
            <MetricSelect
              {...select}
              id={id}
              label={t('Aggregation')}
              options={
                metric?.aggregations.filter(
                  (aggregation) =>
                    !catalog.validateCombination || candidate({ aggregation }),
                ) ?? []
              }
              value={value.aggregation}
              onChange={(aggregation) =>
                catalog.validateCombination
                  ? change({ aggregation })
                  : update({ aggregation })
              }
            />
          )}
        </Field>
        <Field label={t('Group by')}>
          {(id) => (
            <DimensionSelector
              {...dimensionSelector}
              id={id}
              disabled={!!pending}
              label={t('Group by')}
              translate={t}
              options={catalog.dimensions.map((d) => ({
                ...d,
                disabled:
                  !!d.disabled ||
                  !metric?.dimensions.includes(d.id) ||
                  (!!catalog.validateCombination &&
                    !candidate({ dimension: d.id })),
              }))}
              value={value.dimension}
              onChange={(dimension) =>
                catalog.validateCombination
                  ? change({ dimension })
                  : update({ dimension })
              }
            />
          )}
        </Field>
        <Field label={t('Interval')}>
          {(id) => (
            <MetricSelect
              {...select}
              id={id}
              label={t('Interval')}
              value={value.bucket}
              options={metric ? intervals(value) : []}
              onChange={(bucket) => update({ bucket })}
            />
          )}
        </Field>
        <div className="contents [&>*]:col-span-full @2xl:[&>*]:col-span-3">
          {period(value.period, (p) => update({ period: p }))}
        </div>
        <Field label={t('Chart type')}>
          {(id) => (
            <MetricSelect
              {...select}
              id={id}
              label={t('Chart type')}
              value={value.chart}
              options={
                metric?.charts.filter(
                  (chart) =>
                    !catalog.validateCombination || candidate({ chart }),
                ) ?? []
              }
              onChange={(chart) =>
                catalog.validateCombination
                  ? change({ chart })
                  : update({ chart })
              }
            />
          )}
        </Field>
      </div>
      <div ref={panel} id={optionsId} hidden={!showOptions} className="mt-4">
        <div className="grid gap-3 @lg:grid-cols-3 @2xl:gap-4">
          <Field label={t('Sort by value')}>
            {(id) => (
              <MetricSelect
                {...select}
                id={id}
                label={t('Sort by value')}
                options={['asc', 'desc']}
                display={(k) =>
                  t(k === 'asc' ? 'Lowest first' : 'Highest first')
                }
                value={value.sort}
                onChange={(sort) => update({ sort })}
              />
            )}
          </Field>
          <Field label={t('Top groups')}>
            {(id) => (
              <Input
                id={id}
                aria-label={t('Top groups')}
                name="limit"
                autoComplete="off"
                aria-invalid={invalidLimit}
                aria-describedby={invalidLimit ? errorId : undefined}
                type="number"
                min={1}
                max={catalog.maxRows}
                value={value.limit || ''}
                onChange={(e) => update({ limit: Number(e.target.value) })}
              />
            )}
          </Field>
          <Field label={t('Number format')}>
            {(id) => (
              <MetricSelect
                {...select}
                id={id}
                label={t('Number format')}
                options={['full', 'compact']}
                display={(k) =>
                  t(k === 'full' ? 'Full numbers' : 'Compact numbers')
                }
                value={value.format}
                onChange={(format) => update({ format })}
              />
            )}
          </Field>
        </div>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-destructive mt-3 text-sm">
          {invalidLimit
            ? t(
                'Enter a whole number between 1 and ' +
                  String(catalog.maxRows) +
                  ' for Top groups.',
                catalog.maxRows,
              )
            : t(error)}
        </p>
      )}
      <div
        data-slot="report-actions"
        className="mt-4 flex min-w-0 flex-wrap items-center gap-2 border-t pt-3"
      >
        {filters(value.filters, (f) => update({ filters: f }))}
        <Button
          type="button"
          variant="ghost"
          aria-expanded={showOptions}
          aria-controls={optionsId}
          onClick={(event) => {
            setExpanded(!showOptions);

            if (!showOptions && event.detail === 0) {
              requestAnimationFrame(() =>
                panel.current
                  ?.querySelector<HTMLElement>('[role="combobox"]')
                  ?.focus(),
              );
            }
          }}
          disabled={invalidLimit}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="text-muted-foreground size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M3 7h4m4 0h10M3 17h10m4 0h4" />
            <circle cx="9" cy="7" r="2" />
            <circle cx="15" cy="17" r="2" />
          </svg>
          {t('Options')}
        </Button>
        <div className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          {dirty && (
            <span className="text-muted-foreground me-1 text-xs @max-lg:sr-only">
              {t('Unsaved changes')}
            </span>
          )}
          {actions === undefined ? defaultActions : actions}
        </div>
      </div>
      {children}
    </fieldset>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();

  return (
    <div className="grid min-w-0 content-end gap-1.5 [&>button]:h-9! [&>button]:w-full [&>button]:justify-between [&>button]:text-sm [&>button]:font-normal [&>input]:h-9">
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      {children(id)}
    </div>
  );
}
export function ReportViewer({
  title,
  description,
  period,
  filters,
  summary,
  chart,
  table,
  actions,
  state = 'ready',
  updated,
  locale = 'en-US',
  partial,
  truncated,
}: {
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
}) {
  const [show, set] = useState(false);

  if (state === 'restricted') {
    return <MetricStatus state={state}>{null}</MetricStatus>;
  }

  const before = comparisonRange(period);

  const date = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const range = ({ from, to }: Period['range']) =>
    validRange({ from, to })
      ? date.formatRange(new Date(from), new Date(to))
      : 'Invalid dates';

  return (
    <section className="grid min-w-0 grid-cols-1 gap-3">
      <ChartToolbar title={title} description={description}>
        <div className="flex max-w-full flex-wrap gap-2 print:hidden max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs">
          {(state === 'ready' || state === 'stale') && (
            <Button type="button" variant="outline" onClick={() => set(!show)}>
              {show ? 'Chart view' : 'Table view'}
            </Button>
          )}
          {actions}
        </div>
      </ChartToolbar>
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span>
          <span className="whitespace-nowrap">
            {range(period.range)} {period.zone}
          </span>{' '}
          {before && (
            <span className="whitespace-nowrap">vs {range(before)}</span>
          )}{' '}
          {partial && '· Partial periods included'}{' '}
          {truncated && '· Additional groups omitted'}{' '}
          {updated && '· Updated ' + updated}
        </span>
        {filters}
      </div>
      <MetricStatus state={state}>
        {summary}
        {show ? table : chart}
      </MetricStatus>
    </section>
  );
}
export function ReportSchedule({
  description,
  subscribed,
  onChange,
  schedule = 'Mondays at 07:00 UTC · preceding week',
  next,
  children,
}: {
  description: ReactNode;
  subscribed: boolean;
  onChange: (enabled: boolean) => Promise<void>;
  schedule?: ReactNode;
  next?: ReactNode;
  children?: ReactNode;
}) {
  const action = subscribed ? 'Unsubscribe' : 'Subscribe';

  const [pending, set] = useState(false),
    [failed, error] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm print:hidden">
      <div>
        {description}
        <div className="text-muted-foreground text-xs">
          {schedule} {next}
        </div>
      </div>
      {children}
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={async () => {
          set(true);
          error(false);

          try {
            await onChange(!subscribed);
          } catch {
            error(true);
          } finally {
            set(false);
          }
        }}
      >
        {pending ? 'Saving…' : action}
      </Button>
      {failed && (
        <span role="alert">
          Could not confirm. Check subscription and retry.
        </span>
      )}
    </div>
  );
}
export { reportEmailRows } from './model';
