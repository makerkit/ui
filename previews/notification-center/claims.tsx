'use client';
import { useRef, useState } from 'react';

import { NotificationCenter, type Notice } from '@kit/notification-center';
import { Button } from '@kit/ui/button';

const initial: Notice[] = [
  {
    id: 'carrier',
    topic: 'update',
    title: 'Carrier collected the parcel',
    body: 'Open this update to mark it as read.',
    createdAt: '2026-03-05T13:40Z',
    readAt: null,
  },
  {
    id: 'lead',
    topic: 'escalation',
    title: 'Supervisor review requested',
    body: 'Mark this escalation as read explicitly.',
    createdAt: '2026-03-05T13:12Z',
    readAt: null,
  },
  {
    id: 'decision',
    topic: 'approval',
    title: 'Replacement awaiting approval',
    body: 'The approval workflow records your receipt.',
    createdAt: '2026-03-05T11:50Z',
    readAt: null,
  },
];

export function ClaimAlerts() {
  const [items, setItems] = useState(initial);
  const [opened, open] = useState('');
  const [writes, count] = useState(0);
  const pending = useRef<{ requestId: string; id: string } | null>(null);
  const disconnected = useRef(false);

  function confirm(id: string) {
    const readAt = new Date().toISOString();

    setItems((rows) =>
      rows.map((row) => (row.id === id ? { ...row, readAt } : row)),
    );
  }

  return (
    <div className="space-y-4">
      <NotificationCenter
        heading="Parcel claim CL-482"
        scopeKey="north/lee/1"
        items={items}
        count={items.filter((row) => row.readAt === null).length}
        readOnActivate
        readPolicy={({ topic }) => {
          if (topic === 'approval') return 'external';
          if (topic === 'escalation') return 'manual';
        }}
        onActivate={(row) => open(row.title)}
        slots={(row) => ({
          actions: row.topic === 'approval' && row.readAt === null && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => confirm(row.id)}
            >
              Approve replacement
            </Button>
          ),
        })}
        read={{
          async write(row, { requestId }) {
            count((n) => n + 1);

            if (row.topic === 'escalation') {
              pending.current = { requestId, id: row.id };
              disconnected.current = true;
              return 'unknown';
            }

            confirm(row.id);
            return 'confirmed';
          },
          async refresh({ requestId }) {
            if (disconnected.current) {
              disconnected.current = false;
              throw Error('Offline');
            }

            if (requestId !== pending.current?.requestId)
              throw Error('Unverified receipt');

            confirm(pending.current.id);
            pending.current = null;
            return 'confirmed';
          },
        }}
      />
      <p role="status" className="text-muted-foreground text-sm">
        {opened && 'Opened ' + opened + ' · '}Receipt writes · {writes}
      </p>
      <p className="text-muted-foreground text-xs">
        The escalation simulates a lost response. Refresh its status to confirm
        delivery.
      </p>
    </div>
  );
}
