import { useState } from 'react';

import { DataTable } from '@kit/data-table';
import { DeliveryIndicator, type Delivery } from '@kit/inbox';
import { Button } from '@kit/ui/button';
export function Recovery() {
  const [data, set] = useState<
    { id: string; customer: string; delivery: Delivery }[]
  >([
    {
      id: 'A',
      customer: 'North Studio',
      delivery: { status: 'failed', retryable: true, attempt: 1, revision: 1 },
    },
    {
      id: 'B',
      customer: 'Fieldwork',
      delivery: { status: 'unknown', revision: 2, attempt: 2 },
    },
    {
      id: 'C',
      customer: 'Bento',
      delivery: { status: 'failed', retryable: false, revision: 1, attempt: 1 },
    },
  ]);

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">Email delivery · Simulated provider</h2>
      <p>
        Check uncertain sends with the provider. Permanent failures need a
        corrected address.
      </p>
      <DataTable
        controls={false}
        pagination={false}
        data={data}
        getRowId={(r) => r.id}
        columns={[
          { header: 'Customer', accessorKey: 'customer' },
          {
            header: 'Delivery',
            cell: ({ row: { original: r } }) => (
              <DeliveryIndicator
                value={r.delivery}
                onRecover={(action, revision) =>
                  set((all) =>
                    all.map((item) =>
                      item.id === r.id && item.delivery.revision === revision
                        ? {
                            ...item,
                            delivery: {
                              status:
                                action === 'retry' ? 'queued' : 'delivered',
                              revision: revision + 1,
                              attempt:
                                (item.delivery.attempt ?? 0) +
                                (action === 'retry' ? 1 : 0),
                            },
                          }
                        : item,
                    ),
                  )
                }
              />
            ),
          },
        ]}
      />
    </section>
  );
}
const reports = [
  ['Website', 42, 13, 4, 22, 38, 21, 94],
  ['Email', 27, 11, 37, 180, 12, 46, 88],
  ['Messaging', 18, 7, 6, 39, 28, 32, 92],
].map(([channel, open, waiting, first, resolution, ai, handoff, csat]) => ({
  channel,
  open,
  waiting,
  first,
  resolution,
  ai,
  handoff,
  csat,
}));
export function Analytics() {
  const [filter, set] = useState('All');
  const data = reports.filter((r) => filter === 'All' || filter === r.channel);

  return (
    <section className="space-y-6">
      <h2 className="font-semibold">Support performance · Last 30 days</h2>
      <select
        aria-label="Channel breakdown"
        className="bg-background rounded-md border p-2"
        value={filter}
        onChange={(e) => set(e.target.value)}
      >
        {['All', 'Website', 'Email', 'Messaging'].map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      {data.map((r) => (
        <div key={r.channel} className="flex items-center gap-3">
          <span className="w-24">{r.channel}</span>
          <meter
            className="h-5 w-full"
            value={Number(r.open)}
            max={87}
            aria-label={r.channel + ' open'}
          />
          {r.open}
        </div>
      ))}
      <DataTable
        controls={false}
        pagination={false}
        data={data}
        getRowId={(r) => String(r.channel)}
        columns={[
          'Channel',
          'Open',
          'Waiting',
          'First reply (m)',
          'Resolution (m)',
          'AI resolved %',
          'Handoff %',
          'CSAT %',
        ].map((header, i) => ({
          header,
          accessorKey: Object.keys(reports[0]!)[i]!,
        }))}
      />
      <p className="text-xs">
        Fixture data. Open and waiting are current counts. Times are medians for
        completed tickets. AI resolution and handoff use bot-started tickets.
        CSAT is the share of positive survey responses.
      </p>
    </section>
  );
}
export function Automation() {
  const [queue, set] = useState('Billing'),
    [paused, pause] = useState(true),
    [result, show] = useState('');

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">Routing simulation</h2>
      <p>When a billing question arrives</p>
      <label>
        Assign to{' '}
        <select
          className="bg-background rounded-md border p-2"
          value={queue}
          onChange={(e) => set(e.target.value)}
        >
          <option>Billing</option>
          <option>General support</option>
        </select>
      </label>
      <label className="block">
        <input
          type="checkbox"
          checked={paused}
          onChange={() => pause(!paused)}
        />{' '}
        Escalate to a human after 15 minutes
      </label>
      <Button
        onClick={() =>
          show(
            queue +
              ' · ' +
              (paused
                ? 'Handoff requested, automation paused'
                : 'Automation active'),
          )
        }
      >
        Simulate 16 minutes
      </Button>
      <p role="status">{result}</p>
    </section>
  );
}
