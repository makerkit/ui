'use client';
import { ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  ApprovalReview,
  type ApprovalItem,
  type ApprovalWrite,
} from '@kit/approvals';
import { isApprovalWrite } from '@kit/approvals/model';
import { defineProperties } from '@kit/properties';
import { Button } from '@kit/ui/button';

type Access = { role: string; duration: string };
type Decision = 'granted' | 'needs_context';
type Request = ApprovalItem<Access, Decision>;

const fields = defineProperties<Access>()({
  role: { type: 'text', label: 'Workspace role' },
  duration: { type: 'text', label: 'Access window' },
});

const initial: Request = {
  id: 'req-79',
  type: 'dataset_access',
  subjectId: 'SEC-079',
  subjectVersion: 'r9',
  revision: 0,
  title: 'Export production audit logs',
  requester: 'Priya Shah',
  submitted: 'Today at 11:05',
  decision: null,
  description: 'Priya needs a temporary export to prepare the quarterly audit.',
  actions: [
    { value: 'granted', intent: 'approve', label: 'Grant access' },
    { value: 'needs_context', intent: 'changes', label: 'Ask for context' },
  ],
  changes: {
    fields,
    before: { role: 'Viewer', duration: 'No export access' },
    after: { role: 'Auditor', duration: '24 hours' },
  },
  history: [
    {
      revision: 0,
      actor: 'Priya Shah',
      label: 'requested temporary access',
      time: '11:05 AM',
    },
  ],
};
export default function AccessExceptions() {
  const [item, setItem] = useState(initial);
  const [conflict, setConflict] = useState(false);
  const lost = useRef<ApprovalWrite<Decision> | null>(null);

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <h2 className="text-xl font-semibold tracking-tight">
        Access exceptions
      </h2>
      <div className="bg-muted flex flex-wrap items-center justify-between gap-2 rounded-lg p-3 text-sm">
        <span>
          {conflict
            ? 'A teammate will reassign this request.'
            : 'First attempt loses its confirmation. Retry with the same key.'}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            lost.current = null;
            setConflict(!conflict);
            setItem(initial);
          }}
        >
          {conflict ? 'Simulate lost response' : 'Simulate reassignment'}
        </Button>
      </div>
      <ApprovalReview
        scopeKey={conflict ? 'demo:conflict' : 'demo:retry'}
        item={item}
        renderContext={() => (
          <p className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
            Export permission expires automatically after 24 hours.
          </p>
        )}
        onDecide={async (write) => {
          if (!isApprovalWrite(write, item)) return 'stale';

          if (conflict) {
            setItem({
              ...item,
              revision: 1,
              assignee: 'Alex Lee',
              actions: [],
              readOnlyReason: 'Alex Lee now owns this review.',
              history: [
                ...item.history,
                {
                  revision: 1,
                  actor: 'Sam Patel',
                  label: 'assigned to Alex Lee',
                  time: 'Just now',
                },
              ],
            });

            return 'stale';
          }

          if (!lost.current) {
            lost.current = write;
            return 'unknown';
          }

          if (
            lost.current.key !== write.key ||
            lost.current.note !== write.note ||
            lost.current.decision !== write.decision
          )
            return 'forbidden';

          const label =
            write.decision === 'granted'
              ? 'Access granted'
              : 'Context requested';

          setItem({
            ...item,
            revision: 1,
            actions: [],
            decision: write.decision,
            decisionLabel: label,
            history: [
              ...item.history,
              {
                revision: 1,
                actor: 'You',
                label,
                time: 'Just now',
                note: write.note,
              },
            ],
          });

          return 'duplicate';
        }}
      />
    </div>
  );
}
