'use client';
import { useState } from 'react';

import { ApprovalReview, type ApprovalItem } from '@kit/approvals';
import { defineProperties } from '@kit/properties';

type Account = { limit: number };

const fields = defineProperties<Account>()({
  limit: {
    type: 'currency',
    currency: 'USD',
    units: 'major',
    label: 'Monthly allowance',
  },
});

export default function SpendingLimit() {
  const [item, setItem] = useState<ApprovalItem<Account>>({
    id: 'req-1',
    type: 'allowance',
    subjectId: 'FIN-52',
    subjectVersion: 'v1',
    revision: 0,
    title: 'Increase team allowance',
    requester: 'Sam Lee',
    submitted: 'Monday',
    decision: null,
    actions: [
      { value: 'approved', label: 'Approve', intent: 'approve' },
      { value: 'declined', label: 'Reject', intent: 'reject' },
    ],
    changes: { fields, before: { limit: 500 }, after: { limit: 800 } },
    history: [
      {
        actor: 'Sam Lee',
        label: 'requested an increase',
        time: 'Monday',
        revision: 0,
      },
    ],
  });

  return (
    <ApprovalReview
      scopeKey="demo:finance:1"
      item={item}
      onDecide={async (write) => {
        const label = write.decision === 'approved' ? 'Approved' : 'Rejected';

        setItem({
          ...item,
          revision: 1,
          decision: write.decision,
          decisionLabel: label,
          history: [
            ...item.history,
            {
              actor: 'You',
              label,
              time: 'Just now',
              revision: 1,
              note: write.note,
            },
          ],
        });

        return 'applied';
      }}
    />
  );
}
