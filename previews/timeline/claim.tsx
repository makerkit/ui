'use client';
import { useState } from 'react';

import {
  ActivityFilters,
  ActivityTimeline,
  type Activity,
} from '@kit/timeline';

const history: Activity[] = [
  {
    id: 'note',
    kind: 'comment',
    createdAt: '2026-03-05T11:30Z',
    actor: { kind: 'person', name: 'Jordan Park' },
    body: 'The carrier received the damage report.',
  },
  {
    id: 'file',
    kind: 'attachment-added',
    createdAt: '2026-03-05T10:44Z',
    actor: { kind: 'external', name: 'Mina Lee', verified: true },
    target: 'parcel.jpg',
  },
  {
    id: 'open',
    kind: 'created',
    subject: 'Claim CL-482',
    createdAt: '2026-03-05T10:41Z',
    actor: { kind: 'service', name: 'Shipping desk' },
  },
];

type Category = 'history' | 'audit' | 'files';

export function ClaimHistory() {
  const [category, select] = useState<Category>('history');
  const [reviewer, setReviewer] = useState(false);
  // A production loader returns the audit page only to a verified reviewer.
  const audit: Activity[] = reviewer
    ? [
        {
          id: 'review',
          kind: 'approval',
          decision: 'approved',
          actor: { kind: 'person', name: 'Sofia Tran' },
          subject: 'replacement shipment',
          createdAt: '2026-03-05T11:50Z',
        },
      ]
    : [];

  const files = history.filter((event) => event.kind === 'attachment-added');

  return (
    <section className="mx-auto max-w-xl space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Parcel claim CL-482</h1>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={reviewer}
            onChange={(e) => {
              setReviewer(e.target.checked);
              if (category === 'audit') select('history');
            }}
          />
          Reviewer access
        </label>
      </div>
      <ActivityTimeline
        items={{ history, files, audit }[category]}
        groupBy={false}
        filters={
          <ActivityFilters<Category>
            value={category}
            label="Claim sections"
            onChange={select}
            options={[
              { value: 'history', label: 'History', count: history.length },
              {
                value: 'audit',
                label: 'Audit',
                disabled: !reviewer,
                render: (props, state) => (
                  <button {...props} type="button" data-claim-audit="">
                    {props.children}
                    {state.disabled && (
                      <span className="rounded border px-1 text-xs">
                        Locked
                      </span>
                    )}
                  </button>
                ),
              },
              {
                value: 'files',
                label: 'Files',
                count: files.length,
                render: <button type="button" data-claim-files="" />,
              },
            ]}
          />
        }
      />
      {!reviewer && (
        <p className="text-muted-foreground text-xs">
          Only reviewers can inspect approval decisions.
        </p>
      )}
    </section>
  );
}
