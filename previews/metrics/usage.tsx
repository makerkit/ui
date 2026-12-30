'use client';
import { useState, useEffect, useMemo } from 'react';

import { ExportDialog, type ExportAdapter } from '@kit/importer';
import { MetricCard, UsageMeter, MetricStatus } from '@kit/metrics';
import { TimeSeriesChart } from '@kit/metrics/charts';
import { DashboardWidget, DashboardGrid } from '@kit/metrics/dashboard';
import {
  coordinate,
  formatBucket,
  formatMetricValue,
} from '@kit/metrics/model';
import { Button } from '@kit/ui/button';

import { Header } from './shared';

type Capacity = {
  used: number;
  cap: number;
  left: number;
  source: string;
  resetsAt: string;
};

type Usage = {
  token: string;
  status: string;
  api: Capacity;
  ai: Capacity;
  seats: { cap: null };
  daily: readonly { day: string; y: number | null; quantity: string }[];
  total: { quantity: string };
  previous: { quantity: string };
};

async function request(
  op: string,
  token?: string,
  id?: string,
  columns?: readonly string[],
) {
  const res = await fetch('/api/metrics-demo', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op, token, id, columns }),
  });

  if (!res.ok) throw Error('Session unavailable');
  return res;
}

function BackgroundExport({ token }: { token: string }) {
  const adapter = useMemo<ExportAdapter>(
    () => ({
      scope: token,
      scopes: [{ mode: 'all', label: 'All 14 UTC days', count: 14 }],
      formats: ['CSV'],
      requestId: () => crypto.randomUUID(),
      async request({ columns }, { requestId }) {
        const res = await request('export', token, requestId, columns);
        return { ok: true, value: await res.json() };
      },
      async status(id) {
        return (await request('advance', token, id)).json();
      },
      async download(id) {
        const file = await (await request('download', token, id)).blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = 'usage.csv';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    }),
    [token],
  );

  return (
    <ExportDialog
      title="Export usage"
      pollMs={400}
      adapter={adapter}
      columns={[
        { id: 'day', label: 'UTC day', required: true },
        { id: 'quantity', label: 'Requests' },
        { id: 'events', label: 'Events' },
      ]}
    />
  );
}
export default function Usage() {
  const [data, set] = useState<Usage>();
  const [error, fail] = useState(false);
  const [pending, busy] = useState(false);
  const [upgrade, offer] = useState(false);
  const [step, move] = useState(0);

  async function action(op: string) {
    busy(true);
    fail(false);

    try {
      const next: Usage = await (await request(op, data?.token)).json();
      set(next);
      if (op === 'open') move(0);
      if (op === 'record') move(1);
      if (op === 'correct') move(2);
    } catch {
      fail(true);
    } finally {
      busy(false);
    }
  }

  useEffect(() => {
    void action('open');
  }, []);

  if (!data || error)
    return (
      <MetricStatus
        state={error ? 'failed' : 'loading'}
        retry={() => void action('open')}
      >
        {null}
      </MetricStatus>
    );

  const { api, ai, daily, total, previous } = data;

  return (
    <>
      <Header title="Usage & plan" description="Pro · January 1–14, 2026 · UTC">
        <BackgroundExport token={data.token} />
        <Button
          variant="outline"
          aria-expanded={upgrade}
          onClick={() => offer(!upgrade)}
        >
          Explore upgrade
        </Button>
      </Header>
      {upgrade && (
        <div className="rounded-xl border p-4 text-sm">
          Business · 50,000 requests per month. Contact your workspace owner to
          change plans.
        </div>
      )}
      <DashboardGrid>
        <DashboardWidget span={8}>
          <MetricCard
            borderless
            label="Recorded API requests"
            value={coordinate(BigInt(total.quantity)) ?? BigInt(total.quantity)}
            previous={coordinate(BigInt(previous.quantity))}
            comparisonLabel={
              'vs ' +
              formatMetricValue(BigInt(previous.quantity)) +
              ' on Dec 18–31'
            }
          />
          <TimeSeriesChart
            data={daily}
            x={(r) => r.day.slice(0, 10)}
            tick={(x) => formatBucket(String(x), 'day')}
            series={[
              { key: 'y', label: 'API requests', color: 'var(--chart-3)' },
            ]}
            type="area"
          />
        </DashboardWidget>
        <DashboardWidget
          span={4}
          title="Monthly allowances"
          description={api.source === 'plan' ? 'Pro plan' : 'Tenant override'}
        >
          <UsageMeter
            label="API capacity"
            used={api.used}
            limit={api.cap}
            resetsAt={formatBucket(api.resetsAt.slice(0, 10), 'day')}
          />
          <UsageMeter label="AI credits" used={ai.used} limit={ai.cap} />
          <UsageMeter label="Team seats" used={4} limit={data.seats.cap} />
          <p className="text-muted-foreground mt-auto text-xs">
            Correcting recorded usage won’t restore capacity already used. Check
            billing for invoice amounts.
          </p>
        </DashboardWidget>
      </DashboardGrid>
      <details className="space-y-3 rounded-xl border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Test usage events
        </summary>
        <p className="text-muted-foreground text-xs">
          This isolated Stack session leaves your plan and billing unchanged.
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            ['record', 'New event +250'],
            ['duplicate', 'Replay event'],
            ['correct', 'Correct −50'],
            ['refuse', 'Test refusal'],
            ['override', 'Change allowance'],
            ['open', 'Reset session'],
          ].map(([op, label]) => (
            <Button
              variant="outline"
              size="sm"
              key={op}
              disabled={
                pending ||
                (op === 'record' && step !== 0) ||
                (op === 'duplicate' && !step) ||
                (op === 'correct' && step !== 1)
              }
              onClick={() => void action(op!)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div role="status" className="text-sm">
          {pending ? 'Checking…' : data.status} ·{' '}
          {api.left.toLocaleString('en-US')} available
          {step === 2 && ' · Jan 13 corrected by −50'}
        </div>
      </details>
    </>
  );
}
