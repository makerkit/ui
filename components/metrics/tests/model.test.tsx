import { renderToStaticMarkup as render } from 'react-dom/server';
import { it, expect } from 'vite-plus/test';

import { bounds } from '@kit/calendar/model';
import { moneyFormat } from '@kit/money-input/model';

import { reportStore } from '../../../examples/metrics/report-store';
import {
  catalog,
  deals,
  initial,
  measure,
  money,
  runReport,
  sum,
} from '../../../previews/metrics/sales';
import {
  Leaderboard,
  MetricCard,
  MetricDelta,
  MetricTable,
  UsageMeter,
} from '../src';
import {
  changeOf,
  compare,
  formatMetricValue as fmt,
  comparisonRange,
  previousRange,
  bucketStart,
  bucketsOf,
  reportBuckets,
  resolveReportCombination,
  formatBucket,
  metricBuckets,
  reportError,
  seriesColor,
  fromInternal,
  moveWidget,
  readLayout,
  ratio,
  coordinate,
  weightedAverage,
  type InternalMetric,
  type Placement,
} from '../src/model';
import { ReportBuilder } from '../src/reports';

it('keeps minor units exact and matches Money Input across currencies', () => {
  for (const currency of ['JPY', 'USD', 'KWD'])
    for (const v of [0, -1, 12465, Number.MAX_SAFE_INTEGER]) {
      expect(fmt(v, { ...money, currency })).toBe(
        moneyFormat(currency).display(v),
      );
    }

  expect(fmt(900719925474099399n, money)).toBe('$9,007,199,254,740,993.99');
  expect(coordinate(9007199254740993n)).toBeNull();
  expect(() => fmt(0.5, money)).toThrow();
  expect(fmt(24567, { type: 'integer' }, 'de-DE')).toBe('24.567');
});

it('formats units without conflating zero, missing and invalid', () => {
  expect(fmt(0)).toBe('0');
  for (const n of [null, undefined, NaN, Infinity]) expect(fmt(n)).toBe('—');
  expect(fmt(8040, { type: 'duration' })).toBe('2h 14m');
  expect(fmt(1.5e9, { type: 'bytes' })).toBe('1.5 GB');
  expect(fmt(0.184, { type: 'percent' })).toBe('18.4%');
  expect(fmt(24200, { type: 'compact' })).toBe('24.2K');
  expect(fmt(320, { type: 'unit', suffix: ' requests' })).toBe('320 requests');
  expect(fmt(2, (v) => String(v) + ' seats')).toBe('2 seats');
});

it('distinguishes absolute, points and relative comparisons and direction', () => {
  const result = { previous: 0.2, value: 0.25 };
  expect(compare(result)?.amount).toBeCloseTo(0.25);
  expect(compare(result, 'points')?.amount).toBeCloseTo(5);
  expect(compare(result, 'absolute', 'lower')?.desirability).toBe(-1);
  expect(compare(result, 'relative', 'neutral')?.desirability).toBe(0);
  expect(changeOf({ value: -4, previous: -8 })).toBe(0.5);
  expect(changeOf({ value: 0, previous: 0 })).toBeNull();
  expect(compare({ value: 0, previous: 0 })?.trend).toBe(0);
  expect(compare({ value: 1, previous: 0 })).toBeNull();
  expect(compare({ value: 1 })).toBeNull();
  expect(compare({ value: null, previous: 2 })).toBeNull();

  expect(render(<MetricDelta value={1.00001} previous={1} />)).toContain(
    '&lt;0.1%',
  );
});

it('preserves Monday buckets, leap days and incomplete calendar comparisons', () => {
  const range = { from: '2024-02-26', to: '2024-02-28' };

  expect(
    comparisonRange({
      range,
      compare: 'previous',
      zone: 'UTC',
      calendar: 'week',
    }),
  ).toEqual({ from: '2024-02-19', to: '2024-02-21' });

  expect(comparisonRange({ range, compare: 'previous', zone: 'UTC' })).toEqual({
    from: '2024-02-23',
    to: '2024-02-25',
  });

  expect(
    comparisonRange({
      range: { from: '2024-03-01', to: '2024-03-31' },
      compare: 'previous',
      zone: 'UTC',
      calendar: 'month',
    })?.to,
  ).toBe('2024-02-29');

  expect(bucketsOf({ from: '2024-02-28', to: '2024-03-01' }, 'day')).toContain(
    '2024-02-29',
  );

  expect(bucketsOf({ from: '2024-03-03', to: '2024-03-04' }, 'week')).toEqual([
    '2024-02-26',
    '2024-03-04',
  ]);

  expect(formatBucket('2024-02-29', 'day')).toBe('Feb 29');
  const { end, start } = bounds('2024-03-10', 'America/New_York');
  expect(end - start).toBe(23 * 3600000);
  expect(() => bucketsOf(range, 'day', 2)).toThrow();
});

it('uses original weighted numerators and denominators', () => {
  expect(
    weightedAverage([
      { sum: 100, count: 1 },
      { sum: 90, count: 9 },
    ]),
  ).toBe(19);

  expect(weightedAverage([])).toBeNull();
  expect(ratio(1, 0)).toBeNull();
  expect(ratio(3, 12)).toBe(0.25);
});

it('preserves Internal Tools identifiers, translated labels, nulls and authoritative totals', () => {
  const fixture: InternalMetric = {
    bucket: 'day',
    buckets: ['2026-01-01', '2026-01-02'],
    lines: [{ key: '', values: [0, null], total: 0 }],
    truncated: true,
    total: 27,
    previous: 13,
  };

  const result = fromInternal(fixture, () => 'All');
  expect(result.rows[1]?.values).toEqual([null]);
  expect(result.series[0]).toMatchObject({ id: '', total: 0, label: 'All' });
  expect(result.total).toBe(27);
  expect(result.truncated).toBe(true);

  expect(() =>
    fromInternal(
      { ...fixture, buckets: Array.from({ length: 93 }, () => ''), lines: [] },
      String,
    ),
  ).toThrow();

  expect(() =>
    fromInternal(
      {
        ...fixture,
        lines: Array.from({ length: 11 }, (_, i) => ({
          ...fixture.lines[0]!,
          key: String(i),
        })),
      },
      String,
    ),
  ).toThrow();

  expect(() =>
    fromInternal(
      { ...fixture, lines: [...fixture.lines, ...fixture.lines] },
      String,
    ),
  ).toThrow();
});

it('never uses raw IDs or color fragments in CSS', () => {
  const id = '</style><script>';

  expect(seriesColor(id, 'var(--chart-1);color:red')).toMatch(
    /^var\(--chart-[1-5]\)$/,
  );

  expect(seriesColor(id)).toBe(seriesColor(id, 'url(https://example.com)'));
  expect(seriesColor('stable', '#123abc')).toBe('#123abc');
});

it('fails closed on invalid configurations and unauthorized choices', () => {
  expect(reportError(initial, catalog)).toBeNull();

  for (const invalid of [
    { limit: 20 },
    { metric: 'sql' },
    { version: 2 },
    { filters: { sql: 'raw' } },
    { dimension: 'hidden' },
    { aggregation: 'exec' },
    { sql: 'raw' },
    { chart: 'pie' },
    { metric: 'count', aggregation: 'count', chart: 'area' },
    { period: { ...initial.period, zone: 'Mars' } },
    { period: { ...initial.period, compare: 'custom' } },
  ])
    expect(reportError({ ...initial, ...invalid }, catalog)).toBeTruthy();
});

it('shares ordered metric intervals between builders and authorized report validation', () => {
  const metric = catalog.metrics[0]!;
  expect(metricBuckets(metric)).toEqual(['day', 'week', 'month']);

  expect(
    metricBuckets({ ...metric, buckets: ['month', 'day', 'month'] }),
  ).toEqual(['month', 'day']);

  for (const bucket of metricBuckets(metric))
    expect(reportError({ ...initial, bucket }, catalog)).toBeNull();

  const monthly = {
    ...initial,
    metric: 'monthly-won',
    bucket: 'month' as const,
  };

  expect(reportError(monthly, catalog)).toBeNull();
  expect(reportError(monthly, { ...catalog, maxBuckets: 0 })).toBeTruthy();

  for (const bucket of ['week', 'day'])
    expect(reportError({ ...monthly, bucket }, catalog)).toBe(
      'Unsupported interval for this metric',
    );

  expect(
    reportError(initial, { ...catalog, metrics: [{ ...metric, buckets: [] }] }),
  ).toBe('Unsupported interval for this metric');

  expect(reportError({ ...initial, bucket: 'year' }, catalog)).toBe(
    'Invalid period',
  );

  const result = runReport(deals(), monthly);
  expect(result.total).toBe(sum(result.rows));
});

it('preserves stale daily reports for repair and disables writes until valid', () => {
  const saved = Object.freeze({
    ...initial,
    metric: 'monthly-won',
    bucket: 'day' as const,
  });

  const fail = () => {
    throw Error('Unexpected update');
  };

  const markup = render(
    <ReportBuilder
      className="sales-report"
      selectTrigger={<button type="button" className="sales-picker" />}
      value={saved}
      catalog={catalog}
      translate={(label) => 'Translated ' + label}
      period={() => null}
      filters={() => null}
      dirty
      onChange={fail}
      onSave={fail}
      onRun={fail}
    />,
  );

  expect(markup).toContain('data-slot="report-builder"');
  expect(markup).toContain('sales-report');
  expect(markup).toContain('sales-picker');
  expect(markup).toContain('aria-label="Translated Interval"');
  expect(markup).toContain('Translated Unavailable');
  expect(markup).toContain('Translated Unsupported interval for this metric');

  for (const action of ['Save', 'Save as', 'Run report'])
    expect(markup).toMatch(
      new RegExp(
        '<button[^>]*disabled[^>]*>Translated ' + action + '</button>',
      ),
    );
});

it('keeps validation on reordered actions and separates selector presentation from options', () => {
  const builder = {
    value: { ...initial, limit: 0 },
    catalog,
    onChange: () => {},
    onSave: () => {},
    filters: () => null,
    period: () => null,
    dirty: true,
  };

  const html = render(
    <ReportBuilder
      {...builder}
      metricSelector={{
        trigger: (props) => <button {...props} type="button" data-metric="" />,
      }}
      dimensionSelector={{
        trigger: <button type="button" data-dimension="" />,
      }}
      renderActions={({ saveAs }) => <footer>{saveAs}</footer>}
    />,
  );

  expect(html).toContain('data-metric');
  expect(html).toContain('data-dimension');
  expect(html).toMatch(/<footer><button[^>]*disabled[^>]*>Save as/);
  expect(html).not.toMatch(/>Save<|>Run report</);

  const hidden = render(
    <ReportBuilder {...builder} renderActions={() => null} />,
  );

  expect(hidden).not.toContain('Save as');

  const defaults = render(
    <ReportBuilder
      {...builder}
      value={initial}
      pending
      renderActions={() => undefined}
    />,
  );

  expect(defaults).toMatch(/<button[^>]*disabled[^>]*>Save as/);
});

it('agrees with CRM records before truncation, preserves missing averages', () => {
  const result = runReport(deals(), { ...initial, limit: 1 });
  expect(result.total).toBe(sum(result.rows));
  expect(result.truncated).toBe(true);

  expect(measure([])).toEqual({
    rate: null,
    count: 0,
    average: null,
    revenue: 0,
  });

  const single = runReport(deals(), {
    ...initial,
    period: { ...initial.period, compare: 'none' },
  });

  expect(single.table[0]?.values.length).toBe(single.series.length);
});

it('keeps overall bucket values independent of ranking and clips partial weeks', () => {
  const all = deals();

  const result = runReport(all, {
    ...initial,
    limit: 1,
    aggregation: 'average',
  });

  expect(result.ranking).toHaveLength(1);
  expect(result.partial).toBe(true);
  expect(result.table[0]?.day).toBe(initial.period.range.from);
  expect(result.table.at(-1)?.end).toBe(initial.period.range.to);
  expect(result.previous).not.toBeNull();

  for (const row of result.table) {
    const items = all.filter((d) => d.close >= row.day && d.close <= row.end!);
    expect(row.total).toBe(measure(items).average);

    expect(row.values[0]).toBe(
      measure(items.filter((d) => d.owner === result.ranking[0]?.id)).average,
    );
  }

  const full = runReport(all, {
    ...initial,
    period: {
      ...initial.period,
      range: { from: '2027-01-04', to: '2027-01-10' },
    },
  });

  expect(full.partial).toBe(false);
  expect(runReport([], initial).ranking).toEqual([]);
});

it('round trips only authorized widget IDs', () => {
  const layout: Placement[] = [
    { id: 'one', span: 4, hidden: false },
    { id: 'two', span: 8, hidden: true },
  ];

  const moved = moveWidget(layout, 'one', 1);
  expect(readLayout(JSON.parse(JSON.stringify(moved)), layout)).toEqual(moved);
  expect(readLayout([layout[0], layout[0]], layout)).toEqual(layout);
});

it('redacts before formatting and communicates actual overage', () => {
  const card = render(
    <MetricCard className="sales-card" label="Orders" value={12} />,
  );

  expect(card).toContain('data-slot="metric-card"');
  expect(card).toContain('data-slot="metric-value"');
  expect(card).toMatch(/bg-card[^"]*sales-card/);

  expect(
    render(
      <MetricCard
        label="Secret"
        value={1234}
        state="restricted"
        format={() => {
          throw Error('Leak');
        }}
      />,
    ),
  ).not.toContain('Secret');

  expect(render(<UsageMeter label="Seats" used={8} limit={5} />)).toContain(
    '3 over limit',
  );

  expect(render(<UsageMeter label="Seats" used={0} limit={0} />)).toContain(
    'Exhausted',
  );

  expect(render(<UsageMeter label="Seats" used={1} limit={null} />)).toContain(
    'Unlimited',
  );
});

it('exercises a daily year, grouped series, a dense table and a larger in-memory aggregate', () => {
  const days = bucketsOf({ from: '2024-01-01', to: '2024-12-31' }, 'day');
  expect(days).toHaveLength(366);

  const columns = Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    value: (day: string) => Number(day.slice(8)) * i,
    label: 'Series ' + String(i),
  }));

  const html = render(
    <MetricTable data={days} label={String} columns={columns} />,
  );

  expect(html.match(/<td /g)).toHaveLength(2196);

  expect(
    weightedAverage(
      Array.from({ length: 100000 }, (_, i) => ({ sum: i, count: 1 })),
    ),
  ).toBe(49999.5);
});

it('rechecks report owner, tenant, revision and current delivery grants before reading data', () => {
  let reads = 0;

  const scope = {
    tenant: 'north',
    actor: 'author',
    manageTeam: true,
    catalog,
    readDeals: () => {
      reads++;
      return deals();
    },
  };

  const store = reportStore(() => scope);
  const personal = store.create(initial);
  const shared = store.create(initial, true);
  expect(store.update(personal.id, 1, initial)).toBe(2);
  expect(() => store.update(personal.id, 1, initial)).toThrow('Conflict');
  scope.actor = 'recipient';
  scope.manageTeam = false;
  expect(() => store.run(personal.id)).toThrow('Unavailable');
  expect(() => store.update(shared.id, 1, initial)).toThrow('Unavailable');
  scope.tenant = 'south';
  expect(() => store.run(shared.id)).toThrow('Unavailable');
  scope.tenant = 'north';
  scope.catalog = { ...catalog, metrics: [] };
  expect(() => store.run(shared.id)).toThrow('Unavailable');
  expect(reads).toBe(0);
  scope.catalog = catalog;
  expect(store.run(shared.id).total).toBe(runReport(deals(), initial).total);
  expect(reads).toBe(1);

  expect(
    reportError(initial, {
      ...catalog,
      validateFilters() {
        throw Error('Details');
      },
    }),
  ).toBe('Invalid filters');
});

it('does not format a placeholder while loading', () => {
  expect(
    render(
      <MetricCard
        label="Pending"
        state="loading"
        value={1.5}
        format={money}
        renderValue={() => {
          throw Error('Loading');
        }}
      />,
    ),
  ).toContain('Loading');
});

it('maps half-open Internal Tools UTC tokens without changing bucket or source dates', () => {
  const input = {
    start: new Date('2024-03-01'),
    end: new Date('2024-04-01'),
    token: 'lastMonth',
    bucket: 'day',
  } as const;

  expect(previousRange(input)).toEqual({
    start: new Date('2024-02-01'),
    end: new Date('2024-03-01'),
    token: null,
    bucket: 'day',
  });

  expect(previousRange({ ...input, token: null }).start).toEqual(
    new Date('2024-01-30'),
  );

  expect(
    previousRange({
      ...input,
      token: 'thisWeek',
      start: new Date('2024-03-04'),
      end: new Date('2024-03-07'),
    }).end,
  ).toEqual(new Date('2024-02-29'));
});

it('keeps real ties and excludes the result count from ranked rows', () => {
  const data = [10, 40, 40, 20].map((value, i) => ({
    id: String(i),
    label: 'Team ' + String(i),
    value,
  }));

  const html = render(
    <Leaderboard compact avatar={() => <span />} data={data} limit={3} />,
  );

  expect([...html.matchAll(/<li value="(\d+)"/g)].map((m) => m[1])).toEqual([
    '1',
    '1',
    '3',
  ]);

  expect(html).toMatch(/<\/ol><p class="sr-only">Top 3 of 4<\/p>/);
});

it('aligns weekly boundaries and comparison limits without changing old saved reports', () => {
  const range = { from: '2027-01-10', to: '2027-01-16' };
  const period = { ...initial.period, range, weekStart: 7 as const };
  const sunday = { ...catalog, weekStart: 7 as const, maxBuckets: 1 };
  expect(bucketStart(range.from, 'week')).toBe('2027-01-04');
  expect(bucketsOf(range, 'week', 1, 7)).toEqual(['2027-01-10']);

  expect(bucketsOf(comparisonRange(period)!, 'week', 1, 7)).toEqual([
    '2027-01-03',
  ]);

  expect(reportError({ ...initial, period }, sunday)).toBeNull();

  expect(
    reportError({ ...initial, period: { ...initial.period, range } }, sunday),
  ).toMatch(/week start/);

  expect(
    reportError(
      { ...initial, period: { ...initial.period, range } },
      { ...catalog, maxBuckets: 1 },
    ),
  ).toMatch(/range/);

  expect(
    reportError({ ...initial, period: { ...period, weekStart: 0 } }, catalog),
  ).toBe('Invalid period');

  expect(
    reportError(
      {
        ...initial,
        period: {
          ...period,
          compare: 'custom',
          custom: { from: '2027-01-04', to: '2027-01-10' },
        },
      },
      sunday,
    ),
  ).toMatch(/range/);
});

it('reaches disjoint authorized combinations while preserving the explicitly edited field', () => {
  const candidate = Object.freeze({
    ...initial,
    metric: 'monthly-won',
    dimension: 'region',
  });

  const result = resolveReportCombination(candidate, catalog);

  expect(result).toEqual({
    metric: 'monthly-won',
    dimension: 'region',
    bucket: 'month',
    aggregation: 'sum',
    chart: 'line',
  });

  expect(reportError(candidate, catalog)).toBeTruthy();
  expect(reportError({ ...candidate, ...result }, catalog)).toBeNull();

  expect(resolveReportCombination(candidate, catalog, 'chart')).toMatchObject({
    chart: 'bar',
    dimension: 'owner',
  });

  const denied = {
    ...catalog,
    dimensions: catalog.dimensions.filter((d) => d.id !== 'region'),
  };

  expect(
    resolveReportCombination(candidate, denied, 'dimension'),
  ).toBeUndefined();

  expect(resolveReportCombination(candidate, denied)).toMatchObject({
    dimension: 'owner',
    chart: 'bar',
  });

  const stale = { ...initial, dimension: 'retired', aggregation: 'removed' };

  expect(resolveReportCombination(stale, catalog)).toMatchObject({
    dimension: 'owner',
    aggregation: 'sum',
  });

  expect(
    resolveReportCombination(stale, catalog, 'aggregation'),
  ).toBeUndefined();

  expect(
    resolveReportCombination(candidate, {
      ...catalog,
      validateCombination() {
        throw Error('offline');
      },
    }),
  ).toBeUndefined();
});

it('enforces cross-field policies on options, direct requests and restored drafts', () => {
  const saved = Object.freeze({
    ...initial,
    metric: 'count',
    aggregation: 'count',
    bucket: 'day' as const,
  });

  expect(reportBuckets(saved, catalog)).toEqual(['month']);

  expect(reportBuckets({ ...saved, dimension: 'region' }, catalog)).toEqual([
    'day',
    'week',
    'month',
  ]);

  expect(reportError(saved, catalog)).toContain('monthly');
  expect(reportError({ ...saved, bucket: 'month' }, catalog)).toBeNull();

  expect(
    reportError(saved, {
      ...catalog,
      validateCombination() {
        throw Error('internal');
      },
    }),
  ).toBe('Unsupported combination');

  const markup = render(
    <ReportBuilder
      value={saved}
      catalog={catalog}
      onChange={() => {
        throw Error();
      }}
      onRun={() => {}}
      onSave={() => {}}
      period={() => null}
      filters={() => null}
    />,
  );

  expect(markup).toContain('Report individual deal counts monthly.');
  expect(markup).toMatch(/<button[^>]*disabled[^>]*>Run report/);
  expect(markup).toMatch(/<button[^>]*disabled[^>]*>Save as/);
});
