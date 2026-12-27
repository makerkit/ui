# Metrics design

## Audit and mapping

| Reference                                              | Decision                                                                                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Internal Tools · `packages/ui/src/makerkit/metrics`    | Map StatTile to MetricCard and MetricDelta, MetricChart to TimeSeriesChart and MetricTable to the typed aggregate table. Keep metric formatting pure.    |
| Internal Tools · `packages/shared/src/metric-range.ts` | Match the UTC token contract in previousRange. Keep the original server parser and refusal codes.                                                        |
| Private Internal Tools · `modules/scheduled-reports`   | Expose opt-in state and plain-text summaries. Keep authorization, outbox and delivery in the module.                                                     |
| Supadmin · `packages/features/dashboards/src`          | Adapt chart-config-builder's separation of config and transformed data, paired with dashboard-grid's variable sizes. Keep the saved layout serializable. |
| Next.js Supabase · `packages/ui/src/shadcn/chart.tsx`  | Use public ChartContainer, ChartTooltip, ChartLegend and their content renderers. ChartStyle is already mounted by the host.                             |

Internal Tools declares scoped resource aggregates with defineMetric and daily rollups with defineTimeSeries. Keep its authorizeMetric, field visibility, list filters, metricRangeOf, parseMetricRange, readMetricView and defineReport on the server. readMetricTotal covers all groups, including those omitted from readMetric. Never derive it from plotted lines. Adapt the returned vectors and translated labels to MetricTable and TimeSeriesChart. Replace StatTile with MetricCard and MetricDelta. Preserve null averages, empty count/sum zeroes, UTC bucket labels, limits of 92 days, 104 weeks, 36 months and ten series, and changeOf's absent zero baseline. General charts leave gaps open.

Supadmin’s renderer separates transformation, chart config and display. Recover its stacking, trend direction, grid and legend controls, chart preview and template/reset workflow. Replace its schema/table wizard with an authorized catalog. Replace react-grid-layout with responsive CSS spans and explicit movement. Scheduled Reports declares weekly opt-ins per member and team, dispatching the preceding week on Monday at 07:00 UTC. Its outbox deduplicates by subscription and week and rechecks readable metrics. Keep those services and the usage module's distinction between allowance and consumption.

## Boundaries

Ship editable React 19 sources. Model contains civil date ranges, formatting, weighted ratios, chart coordinates, Internal Tools translation, serializable report and layout validation. Reuse Money Input's Intl currency precision and exact minor-unit decimal strategy. Use integers or bigint for authoritative money. Restrict graphical coordinates to representable numbers. Use inclusive civil dates in configuration, converting to half-open instants in the field zone with Calendar at query time. Previous calendar periods cap elapsed days at the previous period boundary. Rolling windows use equal preceding days.

The root contains small KPI, progress and table presentations. Only the charts entry imports Recharts. ChartContainer owns responsiveness and ChartStyle. Generate keys independent of labels, validate colors and preserve series identity. Recharts ComposedChart handles time and categorical axes. Specialized native charts cover part-to-whole, cohorts, scatter, heatmap and radial progress. Expose children and typed callbacks. Dashboard owns optional layout and controls. Reports composes authorized selectors, date and filter slots, configuration, viewer and scheduling. The app owns saved versions, snapshots, queries, mutations, permissions, drill-downs and delivery.

Use Calendar scheduling controls, Filters, Entity Picker, Properties, Data Table and Importer at the application boundary. Stack's PGlite helpers exercise event-time UTC usage, policy overrides, capacity and bounded exports separately. Entitlements uses a fake clock. No SDK reaches the client. Booking occupancy and change-history cohorts require app-specific denominators and history. Notifications are optional. Synthetic previews cannot prove production authorization, delivery, concurrency or cross-kit installation.

## Public entry points

- `@kit/metrics/model` has no React dependencies. It includes MetricSummary, MetricResult, InternalMetric, Period, ReportDefinition, Catalog, Placement and their pure helpers.
- `@kit/metrics` groups KPI and aggregate table displays. Sparkline is passed in as a slot to preserve the lightweight import.
- `@kit/metrics/charts` owns the graphics and their data alternatives. ChartFrame waits for a measurable container before mounting a native chart.
- `@kit/metrics/dashboard` contains the responsive grid, widgets, selectors, toolbar and period control.
- `@kit/metrics/reports` contains the controlled builder, standalone viewer and opt-in settings. Report definitions store versioned IDs and declarative filters. A separate applied definition identifies the active result.

See the [implementation evidence](metrics.md) for measured boundaries, working examples and deferred verification.
