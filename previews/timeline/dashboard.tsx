import { useState } from 'react';

import { ActivityFeed, ActivityTimeline, type Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';

const events: Activity[] = [
  'Fjord Labs',
  'Orbit Systems',
  'Northstar',
  'Capsule',
  'Relay',
  'Common Ground',
].map((subject, i) => ({
  id: String(i),
  subject,
  actor:
    i === 2
      ? { kind: 'automation', name: 'Billing' }
      : { kind: 'person', name: i % 2 ? 'Ada Lin' : 'Mei Lin' },
  createdAt: Date.UTC(2026, 3, 21, 11, 56 - i * 9),
  kind: 'custom',
  description: [
    'recorded a call',
    'scheduled a meeting',
    'received a payment',
    'ran an automation',
    'added an internal note',
    'received an email',
  ][i]!,
}));
export function Dashboard() {
  const [all, expand] = useState(false);
  const [record, open] = useState('Fjord Labs');

  return (
    <section className="mx-auto max-w-md rounded-xl border p-5">
      <h1 className="mb-4 font-semibold">Team activity</h1>
      <ActivityFeed
        items={events}
        now="2026-04-21T12:00Z"
        limit={all ? events.length : 4}
        renderSubject={(event) => (
          <a
            href="#selected-account"
            className="hover:underline"
            onClick={(e) => {
              e.preventDefault();
              open(event.subject!);
            }}
          >
            {event.subject}
          </a>
        )}
        viewAll={
          <Button
            size="sm"
            variant="ghost"
            className="mt-3 w-full"
            onClick={() => expand(!all)}
          >
            {all ? 'Show fewer' : 'View all activity'}
          </Button>
        }
      />
      <div
        id="selected-account"
        className="text-muted-foreground mt-3 border-t pt-3 text-xs"
      >
        Selected account · {record}
      </div>
    </section>
  );
}

export function Months() {
  const [earlier, load] = useState(false);
  const [open, change] = useState<Record<string, boolean>>({});
  const months = earlier ? [0, 1, 2, 3] : [1, 2, 3];

  const items = months.flatMap((month) =>
    events.map((event, i) => ({
      ...event,
      id: month + '-' + event.id,
      createdAt: Date.UTC(2026, month, 1 + i * 4, 11),
    })),
  );

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-lg font-semibold">Monthly activity</h1>
      <Button variant="outline" disabled={earlier} onClick={() => load(true)}>
        Load January
      </Button>
      <div
        className="h-80 overflow-y-auto rounded-xl border px-4"
        role="region"
        aria-label="Account activity"
        tabIndex={0}
      >
        <ActivityTimeline
          items={items}
          groupBy="month"
          renderDescription={(event, { subject, description }) => {
            if (event.kind === 'custom')
              return (
                <>
                  <strong>{subject}</strong> · {description}
                </>
              );
          }}
          groupProps={({ key }) => ({
            collapsible: true,
            trigger: (
              <Button
                type="button"
                data-month={key}
                size="sm"
                variant="outline"
                className="group"
              />
            ),
            open: open[key] ?? key === '2026-04',
            onOpenChange: (value) =>
              change((current) => ({ ...current, [key]: value })),
          })}
        />
      </div>
    </section>
  );
}
