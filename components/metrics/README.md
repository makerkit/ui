# Metrics and reporting

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** Recharts (`recharts`) renders the charts with the chart helpers from `@kit/ui/chart`. React and `@kit/ui` render the metric cards and dashboard controls.

Build a dashboard from authorized aggregates. MakerKit UI supplies editable presentation and controls. Your application chooses the meaning of each number and owns data access, queries, writes and delivery. Recharts draws the visualizations inside the host's shadcn chart container. Stack can supply event history, policy, capacity and background exports.

Try the full-page [growth dashboard example](https://ui.makerkit.dev/screens/analytics). Change the date range and compare the daily report with the dashboard totals.

The [email marketing dashboard](https://ui.makerkit.dev/screens/email-marketing) calculates open and click rates from delivery totals for the selected campaigns.

## Installation

If `packages/ui/src/plugins/metrics` is missing, run `npx @makerkit/cli plugins add metrics`. Keep customer edits and review upgrades against the installed base. This package requires React 19, the host `@kit/ui` exports and its Recharts 3 catalog entry. Keep a single copy of each runtime.

Use `@kit/metrics/model` in loaders, jobs and server actions. The other entries are client components. Pass plain results across the boundary and construct callbacks and JSX on the client. Calendar, Filters, Importer, Data Table, Properties, Money Input, Entity Picker, Timeline and Stack are optional integrations.

## Start with a KPI row

```tsx
'use client';
import { MetricCard, MetricGroup } from '@kit/metrics';

export function Summary() {
  return (
    <MetricGroup comparisonLabel="vs last month">
      <MetricCard label="Customers" value={1240} previous={1120} />
      <MetricCard
        label="Churn"
        value={0.024}
        previous={0.031}
        mode="points"
        direction="lower"
        format={{ type: 'percent', precision: 1 }}
      />
    </MetricGroup>
  );
}
```

Use `relative` for proportional change, `absolute` for a difference in original units and `points` for percentage points. A drop from 3.1% to 2.4% is −0.7 pp. Set `direction` to `lower` for costs or `neutral` for context. Both zeroes show a flat result. A missing baseline or a move from zero to a nonzero value has no relative delta. The Internal Tools `changeOf` helper returns null for every zero baseline.

Use `<MetricGroup separators borderless>` for a shared outline with thin dividers. The group draws the outline and `borderless` removes each card’s own border.

Pass `state` for loading, empty, inactive, failed, unavailable, restricted or stale data. Only a stale result can stay visible alongside a warning. Use `retry` to refresh. Put supplementary actions beside a selectable label. Use `help` for calculation details and `description` for context people need without hovering.

### Units and precision

- Percent inputs are fractions. Ratio inputs represent x to one. Duration uses seconds and bytes use decimal powers of 1000. Set locale explicitly when server and client defaults can differ.
- Currency defaults to major units. With `minor: true` supply an integer or bigint in the currency's minor unit. USD 12345 displays as $123.45. JPY has no fractional digits and KWD has three. Group by currency before summing. Round a weighted monetary average once according to your accounting policy.
- Use `compact` for summaries. Pass a function accepting value, locale and compact for custom units. Use a full formatter for tables. Missing values render as an em dash. Never parse a formatted label back into a quantity.
- Transport bigint as a decimal string, restore with `BigInt` and call `coordinate` before charting. It returns null outside the safe range. Preserve the original value in a table or download and explain any omitted coordinates.

## Sales dashboard

Supply the total across all permitted groups and a separately bucketed result. In this example the server has already selected won deals in USD. Each row carries the current and previous bucket labels. Click a point or open View data and select a value to recover the same date.

```tsx
'use client';
import { useState } from 'react';

import { MetricCard } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { DashboardGrid, DashboardWidget } from '@kit/metrics/dashboard';

const usd = { type: 'currency', currency: 'USD', minor: true } as const;
const closed = [
  { day: '2026-05-01', prior: '2026-04-29', won: 35000, baseline: 24000 },
  { day: '2026-05-02', prior: '2026-04-30', won: 15000, baseline: 20000 },
];
export function Sales() {
  const [day, select] = useState('');
  return (
    <DashboardGrid>
      <DashboardWidget span={4}>
        <MetricCard
          label="Closed revenue"
          value={50000}
          previous={44000}
          format={usd}
        />
      </DashboardWidget>
      <DashboardWidget
        span={8}
        title="Won deals"
        footer={day && 'Inspect ' + day}
      >
        <TimeSeriesChart
          data={closed}
          x="day"
          label="Closed revenue"
          rowLabel={(r) => r.day + ' vs ' + r.prior}
          series={[
            {
              key: 'won',
              label: 'Current',
              format: usd,
              color: 'var(--chart-3)',
            },
            { key: 'baseline', label: 'Prior', format: usd, dash: '4 4' },
          ]}
          onPointSelect={({ row, seriesId }) =>
            select(seriesId === 'won' ? row.day : row.prior)
          }
        />
      </DashboardWidget>
    </DashboardGrid>
  );
}
```

For a real drill-down, combine the selected series and bucket with the report's date bounds, dimension ID and applied filters. Reauthorize them and fetch matching records into `@kit/data-table` with stable row IDs. Preserve the original filter when adding detail conditions. Use a server page for incomplete lists. After a write with the captured revision, invalidate both the detail and affected totals. Refetch uncertain writes before retrying.

### Charts and grouping

Use stable IDs for series even when translated labels or sort order change. Numeric property names infer their IDs. Functions need an explicit `id`. Keep colors tied to IDs with a fixed palette for known categories. Automatic colors hash into five theme slots and can collide. Supply trusted hex or CSS variable tokens. The host generates styles from internal keys. Never accept raw chart configuration from a saved report.

Choose line or area for continuous observations, bar for discrete totals and `ComparisonChart` for category rankings. Use `stacked` for additive series sharing a unit, `percent` for complete nonnegative bar or area shares, and `ComposedChart` for mixed series. Label both axes when units differ. Use `DistributionChart` for a small complete whole. It falls back to a table on truncated, negative or oversized results. Feed `FunnelChart` ordered counts of the same cohort reaching each stage. Today's stage distribution cannot establish historical conversion.

Control `visible` and `onVisibleChange` together, or let the legend manage visibility. Preserve a table alternative to hovering. Use `target`, `highlight`, `brush` and native child annotations as needed. The default plot leaves null gaps open. Only enable `connectNulls` when continuity is defensible.

### Periods and server aggregates

Store `Period` as inclusive civil dates, an IANA zone and a comparison mode. Supply Calendar DateRangePicker through `DateComparisonPicker.renderRange` and TimezonePicker through `zone`. At the query boundary use Calendar's zoned bounds to convert both periods into half-open instant ranges. A local day need not last 24 hours. Bucket by the reporting date after conversion. UTC daily rollups cannot recover another zone's boundaries.

`comparisonRange` moves rolling windows back by their day count. Set `calendar` on an aligned week, month, quarter or year preset for elapsed-day comparisons capped at the previous boundary. Clear it on manual edits. Explicit week, month and year comparisons shift both endpoints, clamping invalid month days. Label partial periods and retain both dates when aligning by ordinal position.

`bucketsOf` returns day, Monday or month starts with a default limit of 500. Fill known empty counts and sums with zero. Preserve unknown observations and empty averages as null. Aggregate sums and counts before dividing. Use `weightedAverage` or `ratio` and retain numerators and denominators. Apply authorized filters before counting and paging. Compute all-group totals before limiting groups, and flag `truncated`. Downsample only with an explicit policy preserving extremes, original totals and a path to exact data.

In **Dispatch SLA**, crews handle different ticket volumes. Pass each crew's on-time and completed counts as `{ sum, count }` to `weightedAverage` from `@kit/metrics/model`. Reuse that result in `MetricCard` and the rate column's `total`. Open tickets count toward neither number. Only enable `MetricTable.onSelect` for supervisors. Scope the matching ticket query on the server and clear the detail selection when the site or access changes.

## Customer usage

```tsx
'use client';
import { UsageMeter } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';

export function Usage() {
  return (
    <>
      <UsageMeter
        label="API capacity"
        used={8250}
        reserved={100}
        limit={10000}
        resetsAt="Feb 1 UTC"
      />
      <UsageMeter label="Seats" used={4} limit={null} />
      <TimeSeriesChart
        x="day"
        label="Recorded requests"
        type="area"
        data={[
          { day: 'Jan 1', requests: 3900 },
          { day: 'Jan 2', requests: 4350 },
        ]}
        series={[{ key: 'requests', label: 'Requests' }]}
      />
    </>
  );
}
```

Use `null` for an explicitly unlimited allowance. A zero cap is exhausted at zero. Pass the settled amount and outstanding reservations separately. Default warning threshold is 80%. Only the progress indicator clamps to its range. Overages remain visible. Use `ProgressMetric` for goals without allowance policy.

### Stack Usage Metering

This complete server test requires the Stack SDK with its testing dependencies. For a live application inject the production store, derive the tenant from the session and use a stable source event key.

```ts
import { toJsonSafe } from '@makerkit/usage-metering';
import { createTestUsageMeter } from '@makerkit/usage-metering/testing';

export async function exampleUsage() {
  const db = await createTestUsageMeter();
  try {
    const usage = db.meter.forTenant('studio');
    const range = {
      meter: 'api',
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-02T00:00:00Z',
    };
    const event = {
      meter: range.meter,
      key: 'request-1',
      occurredAt: range.from,
      quantity: 25n,
    };
    await usage.record(event);
    await usage.record(event);
    return toJsonSafe(await usage.total(range));
  } finally {
    await db.close();
  }
}
```

Read `totals` grouped by day for history and `total` for the full interval. Corrections reference the original key with `adjustmentOf`. Resolve plan features and overrides with Entitlements. Reserve capacity before work with Limits and settle actual use. A usage correction does not automatically reverse a settled capacity charge. Refetch after a refusal. Billing and upgrades are application decisions.

## Build and run a report

Pass `translate` to `DateComparisonPicker` to localize field names and comparison options in both layouts. The selected `compare` key stays stable. Localize your own `renderRange` and `zone` controls separately.

Use the optional `buckets` array on each metric to set its allowed intervals in menu order. Omit it for day, week and month. For example, `buckets: ['month']` limits a revenue report to monthly totals. Changing metrics preserves a compatible interval or selects the first allowed one. An empty array leaves no valid interval. A restored report with an unsupported interval stays unchanged and displays an error until someone repairs it. The builder disables its run and save actions in that state.

Use `metricBuckets(metric)` from `@kit/metrics/model` in custom controls and `reportError(definition, catalog)` with the authorized catalog on the server. `maxBuckets` still limits the number of buckets for the current and comparison ranges.

Keep a draft and an applied definition. The builder places the metric, aggregation, grouping and interval together. Use `DateComparisonPicker` with `layout="fields"` in the period slot to align the labeled date controls with the chart type. A metric change preserves the current aggregation, chart and dimension wherever the catalog allows them. The chart menu lists only supported types. Validate restored definitions independently with `reportError`. Open Options for sort order, the group limit and number format. When ReportViewer provides the table alternative, set `tableToggle={false}` on its TimeSeriesChart to keep one table switch. This small example uses one supported grouping, a fixed UTC period, and a complete local result. Supply an interactive Calendar picker and a Filters owner through the two render functions in a real app.

```tsx
'use client';
import { useState } from 'react';

import { ComparisonChart } from '@kit/metrics/charts';
import {
  reportError,
  type Catalog,
  type ReportDefinition,
} from '@kit/metrics/model';
import { ReportBuilder } from '@kit/metrics/reports';

const catalog: Catalog = {
  metrics: [
    {
      id: 'orders',
      label: 'Orders',
      aggregations: ['count'],
      charts: ['bar'],
      buckets: ['day', 'month'],
      dimensions: ['region'],
    },
  ],
  dimensions: [{ id: 'region', label: 'Region' }],
  zones: ['UTC'],
  maxRows: 2,
  maxBuckets: 31,
  validateFilters: (f) => f === null,
};
const initial: ReportDefinition<string, string, null> = {
  version: 1,
  metric: 'orders',
  dimension: 'region',
  aggregation: 'count',
  period: {
    range: { from: '2026-05-01', to: '2026-05-31' },
    zone: 'UTC',
    compare: 'none',
  },
  bucket: 'day',
  filters: null,
  chart: 'bar',
  sort: 'desc',
  limit: 2,
  format: 'full',
};
export function Orders() {
  const [draft, edit] = useState(initial);
  const [applied, run] = useState(initial);
  const rows = [
    { region: 'East', orders: 1550 },
    { region: 'West', orders: 930 },
  ];
  if (applied.sort === 'asc') rows.reverse();
  return (
    <>
      <ReportBuilder
        value={draft}
        catalog={catalog}
        selectTrigger={<button type="button" className="font-medium" />}
        onChange={edit}
        onRun={(next) => {
          if (!reportError(next, catalog)) run(next);
        }}
        onReset={() => edit(initial)}
        period={(p) => (
          <p>
            {p.range.from} – {p.range.to} UTC
          </p>
        )}
        filters={() => <p>All orders</p>}
      />
      <ComparisonChart
        data={rows}
        x="region"
        limit={applied.limit}
        series={[
          {
            key: 'orders',
            label: 'Orders',
            format: {
              type: applied.format === 'compact' ? 'compact' : 'integer',
            },
          },
        ]}
      />
    </>
  );
}
```

### Reporting weeks and permitted combinations

Set `period.weekStart` on a report and pass it to `bucketStart(day, bucket, weekStart)` and `bucketsOf(range, bucket, limit, weekStart)`. The ISO numbering matches Calendar, Monday 1 through Sunday 7. Filters uses 0 for Sunday, so pass `weekStart === 7 ? 0 : weekStart`. The comparison range and the primary range use the same boundaries. A missing week start means Monday, including in older saved reports. To require Sunday weeks, set `catalog.weekStart = 7`. The validator rejects a saved weekly report using a different start until the application explicitly updates the definition. Keep the original for review.

Use `catalog.validateCombination` for a rule across metric, dimension, aggregation, bucket and chart. For example, `validateCombination: ({ dimension, bucket }) => dimension === 'employee' && bucket !== 'month' ? 'Choose monthly totals for employees.' : undefined`. Keep this check pure. `reportBuckets(candidate, catalog)` resolves the intervals for these choices. The builder preserves a compatible interval when the grouping changes or chooses the first compatible interval. An invalid restored combination stays visible for repair. Run `reportError` with the same authorized catalog before reading or saving a report.

For policies that tie multiple fields together, `resolveReportCombination(candidate, catalog, fixed?)` finds a permitted combination after a deliberate edit. It keeps the metric and the explicitly edited dimension, aggregation or chart fixed. It tries the current grouping, aggregation, chart and interval first, in that order, then uses catalog order. It returns undefined if no authorized combination exists. Interval edits stay within the current grouping. In the Monthly revenue example, choosing Region also switches the chart to a line. Check the whole definition with `reportError` on the server. Loading a saved report never silently changes it.

### Customize the controls

Metric and Group by use popovers. Set `metricSelector` or `dimensionSelector` on `ReportBuilder` to customize their `trigger`, `icon` or `renderOption`. The standalone `MetricSelector` and `DimensionSelector` support the same props. The trigger follows the host PopoverTrigger render contract. Forward its props, children and ref to a single button. The selector retains search, eligibility, selected state, keyboard navigation and focus return. Option content goes inside a button.

Choose which commands to display with `renderActions`. It receives the prewired `reset`, `save`, `saveAs` and `run` controls plus `defaultActions`. For example, `renderActions={({ run, saveAs }) => <div>{run}{saveAs}</div>}` offers Run and Save as while keeping pending and validation guards. Return `undefined` for the normal action group or `null` to omit it. Omit `onRun` if the application refreshes valid reports itself. Filters, Options and the validation alert remain in the builder. The **Report builder** preview shows Reset only for changes since the last run.

`ReportBuilder.selectTrigger` and standalone `MetricSelect.trigger` accept the host SelectTrigger's Base UI `render` element or callback. Forward the supplied props, children and ref to a single button to keep the value, accessible name and keyboard behavior. The builder's `translate` callback receives its control labels, option keys, actions and validation messages. Return the input label as the fallback. Supply localized metric and dimension labels in the catalog and translate content rendered by your period and filter controls separately.

`MetricCard` and `ReportBuilder` append `className` to their default styles. Target the card's `metric-card`, `metric-label` and `metric-value` data slots or the builder's `report-builder`, `report-controls` and `report-actions` slots with selectors such as `[data-slot="metric-value"]`. A restricted card renders only its status.

### Save and authorize

1. Derive actor, tenant, access revision, metrics, dimensions, zones and bounds on the server. Map IDs to predefined queries. Use `reportError` with the current authorized catalog and validate filters with `@kit/filters/model`. Bound raw requests and aggregate cost. Never interpret configuration as SQL, a database identifier, JavaScript or a formatter.
2. Validate again before saving, running, exporting and delivering. Scope every query to permitted records and fields. A disabled option, hidden series or restricted state cannot authorize data sent to a client.
3. Use `@kit/filters` SavedViews with a versioned presentation for personal reports, managed team reports and read-only presets. Keep one query owner. Compare revisions transactionally on rename, update and delete. Duplicate to a fresh ID. Preserve retired definitions for recovery. Return a generic unavailable state without exposing private labels.
4. Key client state and caches by tenant, actor, access revision and applied definition. Discard stale responses, unmount old results and revoke links when scope changes. Avoid storing sensitive results in browser storage. Local preferences should contain only validated IDs, order, visibility and spans.
5. Render `ReportViewer` with the applied period, filters and result slots. Set `locale` for date ranges. Dates retain their civil day in the report zone. Keep the last run visible while editing and mark unapplied changes. If readers focus on a group, use that same group for the summary, trend, table and exports. Calculate overall values from all authorized records before limiting the ranking. Pass `partial` and `truncated` independently. Supply refresh, edit and export actions according to permissions. `ReportBuilder` is optional for read-only views.

### Export and subscribe

Give Importer's ExportDialog a scoped adapter with a stable request ID and approved columns. Export full numeric values with explicit units, both dates and the applied filters. Use its CSV encoder for small complete datasets. For large results use Stack Data Exports against a fixed snapshot, advance by bounded pages and reauthorize at download. Require a separate grant for underlying records.

Use `ReportSchedule` for an existing declared report. Pass `subscribed` from the backend and persist an idempotent opt-in in `onChange`. Refresh uncertain writes. The Internal Tools weekly report covers the preceding week and runs Monday at 07:00 UTC. Recheck membership, opt-in, recipient and readable fields at delivery. Deduplicate by subscription and reporting week. Use `reportEmailRows` from the model for plain text and escape text in HTML templates. Other adapters can supply their own schedule, next delivery and recipient controls.

## Replace Internal Tools presentation

Keep declarations, permissions, range parsing, previous-period logic and totals in Internal Tools. Pass authorized `readMetricView` results and localize line keys. Existing dates stay in UTC. For a parsed range, `previousRange` accepts the original token, bucket, UTC start and exclusive end as Date objects and returns a range with a null token. The adapter checks vector lengths, unique keys, ten lines and the day/week/month limits of 92/104/36. No migration is needed.

```tsx
'use client';
import { MetricCard, MetricTable } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { fromInternal } from '@kit/metrics/model';

export function Ranking() {
  const view = fromInternal(
    {
      bucket: 'week',
      buckets: ['2026-05-04', '2026-05-11'],
      lines: [{ key: 'north', values: [9, null], total: 9 }],
      total: 12,
      previous: 15,
      truncated: true,
    },
    (key) => (key === 'north' ? 'North' : key),
  );
  type Row = (typeof view.rows)[number];
  const columns = view.series.map((s, i) => ({
    ...s,
    value: (r: Row) => r.values[i],
  }));
  return (
    <>
      <MetricCard
        label="Average rank"
        direction="lower"
        value={view.total}
        previous={view.previous}
      />
      <TimeSeriesChart
        data={view.rows}
        x="day"
        tableToggle={false}
        truncated={view.truncated}
        series={columns.map((c) => ({ ...c, key: c.value }))}
      />
      <MetricTable
        data={view.rows}
        label={(r) => r.day}
        columns={columns}
        totalLabel="Average"
      />
    </>
  );
}
```

## Guidance for developers and agents

- Choose `MetricCard` for one number, `MetricGroup` for related KPIs, and `UsageMeter` for consumption against a known policy. Leave chart imports out of simple KPI screens.
- Choose `TimeSeriesChart` for dated buckets, `ComparisonChart` for ranked categories and `DistributionChart` for complete shares. Choose `MetricTable` for exact aggregate inspection. Set `totalLabel` for a non-additive summary such as an average. Use Data Table for operational records.
- Use `Leaderboard` for ordered values. Equal values share a rank. In compact mode, an avatar replaces the visible rank, and the rank and result count remain available to screen readers. Label the metric and time period above the list.
- Compose `DashboardGrid` with `DashboardWidget` spans of 4, 6, 8 or 12. Widgets collapse by container width. Use `readLayout` against the permitted widget list and `moveWidget` for keyboard reordering. Keep a separate draft during layout editing, move across visible widgets and persist only when the user saves.
- Use `ReportBuilder` when people can choose from an approved catalog. Single-purpose charts can use a `ChartToolbar` and controlled selectors. Use the optional selector `id` to connect a visible label. Menus with more than six choices include search.
- Give charts meaningful labels, visible units and a keyboard path to the same data and actions. Pair a sparkline with its KPI. Keep essential comparisons available outside color and hover. Check narrow, dark, hidden and expanded containers.
- Keep data and accessors stable between pointer events. Mount only visible dashboards, cap bucket and series counts on the server and lazy-load chart sections. Never silently drop peaks or financially significant rows.

## Native Recharts and custom tooltips

Pass a native tooltip content function or children such as ReferenceLine to a time series. For full control over data keys or additional visual encodings, use `ChartFrame` with Recharts directly. It waits for a positive measurement and supplies the host ChartContainer. Use simple alphanumeric configuration keys starting with a letter. Use CSS variables for light and dark colors. Do not nest a second responsive container.

```tsx
'use client';
import { Line, LineChart, ReferenceLine, XAxis } from 'recharts';

import { MetricTable } from '@kit/metrics';
import { ChartFrame } from '@kit/metrics/charts';
import { ChartTooltip } from '@kit/ui/chart';

export function NativeOrders() {
  const data = [
    { day: 'Mon', orders: 11 },
    { day: 'Tue', orders: 19 },
  ];
  return (
    <>
      <ChartFrame
        label="Orders against goal"
        config={{ orders: { label: 'Orders', color: 'var(--chart-2)' } }}
      >
        <LineChart data={data} accessibilityLayer>
          <XAxis dataKey="day" />
          <Line
            dataKey="orders"
            stroke="var(--color-orders)"
            isAnimationActive={false}
          />
          <ReferenceLine y={15} stroke="var(--foreground)" />
          <ChartTooltip
            content={({ active, label, payload }) =>
              active ? (
                <span>
                  {label} · {String(payload[0]?.value)} orders
                </span>
              ) : null
            }
          />
        </LineChart>
      </ChartFrame>
      <MetricTable
        data={data}
        label={(r) => r.day}
        caption="Orders · goal 15"
        columns={[{ id: 'orders', label: 'Orders', value: (r) => r.orders }]}
      />
    </>
  );
}
```

## Public API reference

- `@kit/metrics` exports MetricCard, MetricDelta, MetricGroup, MetricStatus, MetricHelp, ProgressMetric, UsageMeter, MetricTable and Leaderboard.
- `@kit/metrics/model` exports formatting, comparisons, ratios, periods, bucket labels, layout validation, report validation and email text, Internal Tools translation and portable types. It has no client imports.
- `@kit/metrics/charts` exports ChartFrame, TimeSeriesChart, ComparisonChart, ComposedChart, Sparkline, DistributionChart, FunnelChart, ScatterChart, RadialMetric and Heatmap. See `PlotProps<T>` and `Series<T>` for typed accessors, presentation, interaction and native options.
- `@kit/metrics/dashboard` exports DashboardGrid, DashboardWidget, ChartToolbar, MetricSelect, MetricSelector, DimensionSelector and DateComparisonPicker.
- `@kit/metrics/reports` exports ReportBuilder, ReportViewer, ReportSchedule and reportEmailRows. The app owns the catalog, definition, result, version, storage and subscription.
