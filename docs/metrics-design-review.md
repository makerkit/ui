# Metrics interface review

The biggest reading problem was the default revenue report. Eight similarly colored bars per week made a simple question hard to answer. Did sales rise, and who contributed? The [revised report](metrics/reports.jpg) shows one comparison over time, plus a ranking with exact amounts and changes. In the sample data, revenue rose 14.8% overall while Sara Bell’s fell 49.4%. Both are visible without opening a tooltip.

I reviewed all eight explorer stories on the existing Next.js Supabase host. The review applied the [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) to control labels, feedback, focus, keyboard access and layout. These findings come from inspection and scripted interactions. Customer usability research is still open.

## Findings and changes

### Report builder

- `components/metrics/src/report.tsx:23` — Switching metrics discarded valid choices and offered unsupported charts. Preserve compatible choices, list only allowed charts and associate field labels and validation messages with their controls.
- `components/metrics/src/controls.tsx:73` — Searching two or three options added an unnecessary step. Show short lists immediately, keep search for longer menus and announce empty results.
- `previews/metrics/builder.tsx:104` — An old success message could appear beside new edits. Explain when results and downloads still reflect the last run.
- `previews/metrics/builder.tsx:171` — Separate the time comparison from the group ranking. Selecting a group updates the heading, amount, chart, table and both downloads. Show all clears the selection. The table retains side-by-side values.
- `previews/metrics/sales.ts:198` — A week could appear to begin before the selected dates. Clip labels and exported boundaries to the actual range. Calculate overall averages and rates from underlying records before limiting the displayed groups.

### Dashboards

- `components/metrics/src/cards.tsx:183` — Long currency values squeezed sparklines. Give the figure its own line and put the trend next to the change. The [sales overview](metrics/sales.jpg) fits four KPIs in two rows at 360 and 390 pixels.
- `previews/metrics/crm.tsx:86` — Editing a deal opened a field below the table. Move the editor above the rows, focus the amount and return focus on Save or Cancel.
- `previews/metrics/examples.tsx:205` — Seven equally prominent subscription cards obscured the main numbers. Group revenue, MRR, customers and churn first. Put account changes and revenue per account in a secondary row.
- `previews/metrics/examples.tsx:339` — Selecting a room affected a distant agenda. Place them together, show dates and scale occupancy to 100%.
- `previews/metrics/examples.tsx:462` — Twenty editing controls competed with five widgets. During Edit layout, give each widget one menu for movement, sizing and visibility. Save commits the draft, Cancel discards it and Restore defaults remains reversible until saved.
- `components/metrics/src/table.tsx:115` — The compact leaderboard repeated three identical ranks and treated the count as an extra row. Use account marks, right-aligned recurring amounts and accessible ranks. The sample contracts now include variable seat charges.
- `previews/metrics/examples.tsx:712` — Playground selectors changed their labels without changing a result. Bind them to a chart and table and separate unrelated examples.
- `components/metrics/src/plots.tsx:492` — A single observed point after a gap disappeared. Draw points for sparse series. The Internal Tools table labels the aggregate as an average.
- `previews/metrics/usage.tsx:86` — Repeated totals and simulation controls distracted from plan limits. Show prior usage alongside the change, distinguish near-limit and exhausted states with words and color, and group test actions under a disclosure. See the [usage dashboard](metrics/usage.jpg).

## What still needs observation

Ask a first-time reader to export one representative’s records, then restore the full report. Check whether the ranking looks actionable and whether the active scope is clear before download. On a phone, check whether people discover the ranking below the chart. Test the same workflow with a screen reader and a physical touch device. The [browser checks](../tests/metrics.spec.ts) cover keyboard operation, selected export contents and scoped Axe scans.
