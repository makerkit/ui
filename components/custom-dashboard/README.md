# Custom Dashboard

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Give each team its own arrangement of charts, totals and operational widgets. Use Metrics for a fixed report or inside a widget. Custom Dashboard owns the editing draft and uses `react-grid-layout` 2.3.0 for drag, resize and vertical compaction. Your app supplies authorized content, filters and persistence.

Try the full-page [growth dashboard example](https://ui.makerkit.dev/screens/analytics). Rearrange the metrics and chart, save the layout and switch to the daily report.

## Installation

Run `npx @makerkit/cli plugins add custom-dashboard` if the package is missing. Use the host React 19, Lucide and UI controls. The handles and placeholder use Tailwind utilities, so no global stylesheet is required.

## Start with a personal dashboard

This client example keeps changes until the page reloads. Omit `onSave` for a read-only dashboard.

```tsx
'use client';
import { useState } from 'react';

import { CustomDashboard, type DashboardSnapshot } from '@kit/custom-dashboard';

export default function TeamDashboard() {
  const [value, setValue] = useState<DashboardSnapshot>({
    revision: '1',
    widgets: [
      {
        id: 'open',
        type: 'tickets',
        title: 'Open tickets',
        settings: {},
        x: 0,
        y: 0,
        w: 6,
        h: 2,
      },
    ],
  });
  return (
    <CustomDashboard
      title="Today"
      value={value}
      catalog={[
        {
          type: 'tickets',
          label: 'Open tickets',
          size: { w: 6, h: 2 },
          render: () => <strong className="text-3xl">32</strong>,
        },
        {
          type: 'agents',
          label: 'Agents online',
          size: { w: 6, h: 2 },
          render: () => <strong className="text-3xl">8</strong>,
        },
      ]}
      onSave={async ({ widgets, requestId }) => {
        setValue({ widgets, revision: requestId });
        return 'saved';
      }}
    />
  );
}
```

## Arrange widgets

Choose Customize. Drag the grip to move a widget or its lower right corner to resize it. Arrow keys on the same handles move or resize by one grid unit. Settings also supports exact coordinates, renaming, duplication and removal. Apply updates the draft. Save changes submits the entire layout once. Discard restores the current snapshot.

The grid uses 12 columns and zero-based `x` and `y`. Settings displays one-based positions. Rows are 84 pixels with 12-pixel gaps. Widths range from 3 to 12 columns and heights from 2 to 12 rows. Set `size` for new widgets and optionally narrow these bounds with `min` and `max`. Collisions reflow vertically and unused space closes upward. Below 760 pixels of container width, widgets stack in reading order. Use settings to edit the desktop layout on small screens.

## Supply team widgets

Open [Traffic sources](https://ui.makerkit.dev/examples/custom-dashboard-traffic-sources) and request a source in widget settings. Returning the result updates only the current settings draft. A callback expires when the selection or draft changes, editing is locked, or the panel closes. Discard late results from your own picker as well. Pass `translate` to localize controls, errors and movement announcements. Preserve placeholders such as `{title}` and `{column}`.

Give each catalog entry a unique stable `type`. Each instance gets its own `id`. Return JSX from `render(widget)` and keep hooks in the component it returns. Pass the same authorized aggregates to all widgets that share a filter. Provide toolbar controls as children. Scope styles with `className` and the `custom-dashboard`, `dashboard-grid` and `dashboard-widget` data slots.

See [Sales workspace](https://ui.makerkit.dev/examples/custom-dashboard-sales-workspace) for a chart with two presentations. Supply string settings through `defaults`, update them with `renderSettings(settings, change)` and allow only known keys and values in `validate`. Without a validator only empty settings are accepted. Missing widget types stay visible as unavailable until restored or explicitly removed.

## Persist a layout

Key the component by dashboard, tenant, actor and access revision. Keep the layout revision in `value.revision` so a competing update blocks a stale save. Validate decoded input with `isDashboard(widgets, authorizedRules)` from `@kit/custom-dashboard/model` before rendering or storing it. This checks bounds, unique IDs, overlap, settings and a maximum of 100 widgets. Keep data and query text outside the saved layout.

In one transaction, reauthorize the dashboard and every referenced resource, check for a previous result by scoped request ID and payload, compare the captured revision and store the new snapshot and result. Update `value` with the accepted revision before returning `'saved'`. Return `'rejected'` for a known failure and refresh current data on conflict. For uncertain writes, refetch and reconcile by request ID. Returning `'unknown'` or throwing freezes the draft for retry with the same payload and ID. [Support shift](https://ui.makerkit.dev/examples/custom-dashboard-support-shift) simulates a lost acknowledgement and a competing team update.
