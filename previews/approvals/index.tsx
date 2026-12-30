'use client';
import { useState } from 'react';

import { ApprovalQueue, type ApprovalItem } from '@kit/approvals';
import { isApprovalWrite } from '@kit/approvals/model';
import { defineProperties } from '@kit/properties';
import { Button } from '@kit/ui/button';

type Refund = { amount: number; status: string };
type Decision = 'approved' | 'declined' | 'needs_changes';
type Request = ApprovalItem<Refund, Decision>;

const fields = defineProperties<Refund>()({
  amount: {
    type: 'currency',
    label: 'Refund amount',
    currency: 'USD',
    units: 'minor',
    locale: 'en-US',
  },
  status: { type: 'text', label: 'Invoice status' },
});

const results = {
  approved: 'Approved',
  declined: 'Rejected',
  needs_changes: 'Changes requested',
};

function refund(
  id: string,
  title: string,
  requester: string,
  submitted: string,
  amount: number,
  description: string,
  reviewer = 'You',
): Request {
  return {
    id,
    type: 'refund',
    subjectId: id,
    subjectVersion: 'v2',
    revision: 1,
    title,
    requester,
    submitted,
    description,
    summary: new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount / 100),
    assignee: reviewer,
    decision: null,
    readOnlyReason: 'Assigned to another reviewer.',
    actions:
      reviewer === 'You'
        ? [
            { value: 'approved', intent: 'approve', label: 'Approve' },
            {
              value: 'needs_changes',
              intent: 'changes',
              label: 'Request changes',
            },
            { value: 'declined', intent: 'reject', label: 'Reject' },
          ]
        : [],
    changes: {
      fields,
      before: { amount: 0, status: 'Paid' },
      after: { amount, status: 'Refunded' },
    },
    history: [
      {
        revision: 0,
        actor: requester,
        label: 'requested a refund',
        time: submitted,
      },
      {
        revision: 1,
        actor: 'Sam Patel',
        label: 'assigned this review to ' + reviewer.toLowerCase(),
        time: 'Today',
      },
    ],
  };
}

const initial = [
  refund(
    'INV-1048',
    'Northstar Studio',
    'Maya Chen',
    '10:32 AM',
    128000,
    'A duplicate renewal was charged after the customer switched plans. Finance verified both receipts.',
  ),
  refund(
    'INV-1041',
    'Orbit Supply',
    'Theo Grant',
    '9:15 AM',
    39500,
    'The customer cancelled within the trial window. Verify the subscription end date.',
  ),
  refund(
    'INV-1039',
    'Harbor & Co.',
    'Iris Bell',
    '8:45 AM',
    240000,
    'The annual contract was voided before activation.',
    'Avery Lee',
  ),
  refund(
    'INV-1027',
    'Summit Labs',
    'Maya Chen',
    'Yesterday',
    14900,
    'The workspace was billed twice for the same seat.',
  ),
];

export default function RefundRequests() {
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState(initial[0]!.id);
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Decided'>('All');

  const visible = items.filter(
    (item) =>
      filter === 'All' || (filter === 'Pending') === (item.decision === null),
  );

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <ApprovalQueue
        scopeKey="acme:reviewer:3"
        items={visible}
        selectedId={
          visible.some((item) => item.id === selected)
            ? selected
            : (visible[0]?.id ?? null)
        }
        onSelect={setSelected}
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                Refund requests
              </h2>
              <p className="text-muted-foreground text-sm">
                {
                  items.filter(
                    (item) => !item.decision && item.actions.length > 0,
                  ).length
                }{' '}
                awaiting your review
              </p>
            </div>
            <div className="bg-muted flex gap-1 rounded-lg p-1">
              {(['All', 'Pending', 'Decided'] as const).map((label) => (
                <Button
                  key={label}
                  type="button"
                  variant={label === filter ? 'secondary' : 'ghost'}
                  className={label === filter ? 'bg-background shadow-xs' : ''}
                  aria-pressed={label === filter}
                  size="sm"
                  onClick={() => setFilter(label)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        }
        onDecide={async (write) => {
          const current = items.find((item) => item.id === write.approvalId);
          if (!current || !isApprovalWrite(write, current)) return 'stale';
          await new Promise((resolve) => setTimeout(resolve, 650));
          const revision = current.revision + 1;
          const label = results[write.decision];

          const updated: Request = {
            ...current,
            revision,
            actions: [],
            decision: write.decision,
            decisionLabel: label,
            history: [
              ...current.history,
              {
                actor: 'You',
                revision,
                label,
                time: 'Just now',
                note: write.note,
              },
            ],
          };

          setItems((rows) =>
            rows.map((row) => (row.id === current.id ? updated : row)),
          );

          return 'applied';
        }}
      />
    </div>
  );
}
