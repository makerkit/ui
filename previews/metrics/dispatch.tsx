'use client';
import { useState } from 'react';

import { DataTable, TableSelect } from '@kit/data-table';
import { MetricCard, MetricGroup, MetricTable } from '@kit/metrics';
import { ratio, weightedAverage } from '@kit/metrics/model';
import { Button } from '@kit/ui/button';

const percent = { type: 'percent', precision: 1 } as const;
const target = 30;

function result(duration: number | null) {
  if (duration === null) return 'open';
  return duration <= target ? 'on-time' : 'late';
}

// Simulate one scoped report response. Only supervisors receive the underlying rows.
function report(site: string, supervisor: boolean) {
  const tickets = [
    { site: 'Harbor', crew: 'East', minutes: [5, 12, 28, 29, 42] },
    { site: 'Harbor', crew: 'West', minutes: [55] },
    { site: 'Hill', crew: 'East', minutes: [21, 33] },
    { site: 'Hill', crew: 'West', minutes: [null] },
  ]
    .flatMap(({ site, crew, minutes }) =>
      minutes.map((duration, i) => ({
        site,
        crew,
        id: site + '-' + crew + '-' + String(i + 1),
        duration,
        result: result(duration),
      })),
    )
    .filter((t) => site === 'All sites' || t.site === site);

  const closed = tickets.filter((t) => t.result !== 'open');

  const groups = ['East', 'West'].map((crew) => {
    const rows = closed.filter((t) => t.crew === crew);

    return {
      crew,
      sum: rows.filter((t) => t.result === 'on-time').length,
      count: rows.length,
    };
  });

  return {
    groups,
    closed: closed.length,
    open: tickets.length - closed.length,
    details: supervisor ? closed : null,
  };
}

function Performance({
  groups,
  closed,
  open,
  details,
}: ReturnType<typeof report>) {
  const [selection, select] = useState<{ crew: string; column: string }>();
  const success = weightedAverage(groups);

  const matches =
    selection &&
    details?.filter(
      (t) =>
        t.crew === selection.crew &&
        (selection.column === 'rate' || t.result === selection.column),
    );

  return (
    <>
      <MetricGroup>
        <MetricCard
          label="Within 30 minutes"
          value={success}
          format={percent}
          description="Across completed tickets"
        />
        <MetricCard label="Completed" value={closed} />
        <MetricCard
          label="Open"
          value={open}
          description="Excluded from the rate"
        />
      </MetricGroup>
      <p className="text-muted-foreground text-sm">
        {details
          ? 'Select a count for matching tickets or a percentage for all completed tickets.'
          : 'Summary only. Ticket details require supervisor access.'}
      </p>
      <MetricTable
        caption="Crew performance"
        data={groups}
        label={(g) => g.crew}
        heading="Crew"
        columns={[
          {
            id: 'on-time',
            label: 'On time',
            value: (g) => g.sum,
            total: groups.reduce((n, g) => n + g.sum, 0),
          },
          {
            id: 'late',
            label: 'Late',
            value: (g) => g.count - g.sum,
            total: groups.reduce((n, g) => n + g.count - g.sum, 0),
          },
          {
            id: 'rate',
            label: 'Rate',
            format: percent,
            value: (g) => ratio(g.sum, g.count),
            total: success,
          },
        ]}
        onSelect={
          details ? (g, column) => select({ crew: g.crew, column }) : undefined
        }
      />
      {selection && matches && (
        <section aria-label="Matching tickets" className="grid min-w-0 gap-3">
          <h3 className="font-medium" aria-live="polite">
            {selection.crew} crew ·{' '}
            {selection.column === 'rate' ? 'completed' : selection.column} ·{' '}
            {matches.length}
          </h3>
          <DataTable
            caption="Dispatch tickets"
            data={matches}
            getRowId={(t) => t.id}
            controls={false}
            pagination={false}
            columns={[
              { accessorKey: 'id', header: 'Ticket' },
              { accessorKey: 'site', header: 'Site' },
              { accessorKey: 'duration', header: 'Minutes' },
            ]}
          />
        </section>
      )}
    </>
  );
}

export default function Dispatch() {
  const [site, setSite] = useState('All sites');
  const [supervisor, setSupervisor] = useState(true);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-semibold">Dispatch SLA</h2>
        <TableSelect
          label="Dispatch site"
          value={site}
          onChange={setSite}
          options={['All sites', 'Harbor', 'Hill']}
        />
        <Button variant="outline" onClick={() => setSupervisor(!supervisor)}>
          {supervisor ? 'Use summary access' : 'Use supervisor access'}
        </Button>
      </div>
      <Performance
        key={site + '/' + String(supervisor)}
        {...report(site, supervisor)}
      />
    </>
  );
}
