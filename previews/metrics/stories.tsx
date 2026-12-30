'use client';
import type { ComponentType } from 'react';

import Builder from './builder';
import Sales from './crm';
import Dispatch from './dispatch';
import { SaaS, Booking, Custom, Internal, Lab } from './examples';
import Usage from './usage';
function story(name: string, Example: ComponentType, prompt: string) {
  return {
    name,
    href: '/metrics?example=' + encodeURIComponent(name),
    prompt:
      'Use @kit/metrics and public @kit/ui/chart with Recharts. ' +
      prompt +
      ' Validate authorized catalogs and scoped filters before aggregation. Keep persistence, access checks, request IDs and revision checks in my application. Preserve missing values, exact totals, customer edits and accessible tables.',
    render: () => (
      <main className="mx-auto grid w-full max-w-7xl min-w-0 grid-cols-1 gap-5 px-3 py-5 sm:px-6">
        <Example />
      </main>
    ),
  };
}
export default [
  story(
    'Sales overview',
    Sales,
    'Build selectable KPI cards for my CRM. Use @kit/calendar/scheduling for inclusive ranges, @kit/entity-picker for owners, @kit/data-table and @kit/filters for matching records, @kit/properties and @kit/money-input for USD cents, @kit/timeline for activity and @kit/importer for filtered exports. Separate dated stage events from open pipeline.',
  ),
  story(
    'Dispatch SLA',
    Dispatch,
    'Compute the share of tickets completed within 30 minutes with weightedAverage. Exclude open tickets. Use MetricTable.onSelect to drill into authorized tickets with @kit/data-table. Clear the selection when the site or access changes.',
  ),
  story(
    'Subscription business',
    SaaS,
    'Aggregate active contracts per month and show recurring revenue separately from setup fees. Use starting active subscribers as churn denominator.',
  ),
  // This story needs the local development database and worker.
  ...(process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE === 'true'
    ? []
    : [
        story(
          'Usage and plan',
          Usage,
          'Use @makerkit/usage-metering UTC daily totals and corrections, @makerkit/entitlements policy, @makerkit/limits reservations and @makerkit/data-exports via @kit/importer for snapshot CSV. Serialize bigint quantities as strings.',
        ),
      ]),
  story(
    'Booking analytics',
    Booking,
    'Use @kit/calendar Agenda and @makerkit/booking records. Show confirmed occupied hours per resource divided by available working hours.',
  ),
  story(
    'Report builder',
    Builder,
    'Use @kit/filters saved views and conditions, @kit/calendar/scheduling and @kit/importer with an authorized report catalog. Keep edits separate from the last applied report. Show the overall trend and a selectable group ranking. Scope both exports and the table to the active group. Persist versioned definitions separately from results. Subscribe only to declared weekly reports.',
  ),
  story(
    'Custom dashboard',
    Custom,
    'Store validated ordered widget IDs, visibility and spans per user and team. Keep movement, resize and visibility controls in an edit mode with Save and Cancel. Provide keyboard move actions that skip hidden widgets.',
  ),
  story(
    'Internal Tools',
    Internal,
    'Adapt already authorized readMetricView lines with fromInternal. Preserve translated labels, null averages, truncation, weighted totals and weekly delivery.',
  ),
  story(
    'Playground',
    Lab,
    'Use @kit/calendar/scheduling for time zones and inclusive ranges. Supply typed accessors, native Recharts annotations and exact tables. Exercise denied, failed and partial states.',
  ),
];
