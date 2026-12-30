'use client';
import { useEffect, useState } from 'react';

import {
  ActivityTimeline,
  ActivityFilters,
  type Activity,
} from '@kit/timeline';

const entries: Activity[] = [
  {
    id: '1',
    kind: 'comment',
    actor: { kind: 'person', name: 'Mei Lin' },
    createdAt: '2026-04-21T12:00Z',
    body: 'The signed order is ready.\nPlease share it with Legal.',
  },
  {
    id: '2',
    kind: 'status',
    from: 'Review',
    to: 'Approved',
    createdAt: '2026-04-20T11:00Z',
  },
  {
    id: '3',
    kind: 'created',
    subject: 'the renewal',
    createdAt: '2026-04-20T10:00Z',
  },
];
export default function Minimal() {
  const [category, set] = useState('all');
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <main data-timeline-ready={ready} className="mx-auto max-w-lg p-5">
      <h1 className="mb-4 text-xl font-semibold">Renewal history</h1>
      <ActivityFilters
        value={category}
        onChange={set}
        options={[
          { value: 'all', label: 'All activity' },
          { value: 'comment', label: 'Comments' },
        ]}
      />
      <ActivityTimeline
        items={entries.filter(
          (item) => category === 'all' || item.kind === category,
        )}
      />
    </main>
  );
}
