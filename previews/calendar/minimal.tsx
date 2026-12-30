'use client';
import { useState } from 'react';

import { Calendar, type EventData } from '@kit/calendar';
import { addDays } from '@kit/calendar/model';
import { Button } from '@kit/ui/button';

const names = [
  'Publish field guide',
  'Review launch film',
  'Editorial standup',
  'Finalize storyboards',
  'Send newsletter',
  'Record voiceover',
  'Edit case study',
  'Approve campaign',
  'Schedule trailer',
  'Launch day',
  'Partner briefing',
  'Research deadline',
];
export default function Editorial() {
  const [items, set] = useState(() =>
    names.map((title, i) => ({
      id: String(i),
      title,
      date: addDays('2027-01-04', i * 2),
      owner: i % 2 ? 'Maya' : 'Ada',
      status: i % 3 ? 'In review' : 'Ready',
    })),
  );

  const [selected, open] = useState('');

  return (
    <>
      <h2 className="text-xl font-semibold">Editorial schedule</h2>
      <Calendar
        events={items}
        now="2027-01-11T10:00:00Z"
        getEvent={(r): EventData => ({
          ...r,
          kind: 'date',
          color: r.status === 'Ready' ? 'positive' : 'accent',
        })}
        renderEvent={(r) => (
          <span className="truncate">
            {r.owner} · {r.title}
          </span>
        )}
        onMove={async ({ record, next }) => {
          if (next.kind !== 'date') return 'rejected';

          set((rows) =>
            rows.map((r) =>
              r.id === record.id ? { ...r, date: next.date } : r,
            ),
          );

          return 'accepted';
        }}
        onEventClick={(r) => open(r.title + ' · ' + r.owner + ' · ' + r.status)}
      />
      {selected && (
        <Button variant="ghost" onClick={() => open('')}>
          {selected} ×
        </Button>
      )}
    </>
  );
}
