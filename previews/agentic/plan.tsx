'use client';

import { useState } from 'react';

import { AgentPlan, type AgentPlanStep } from '@kit/agentic';
import { Button } from '@kit/ui/button';

const proposed: AgentPlanStep[] = [
  { id: 'keys', title: 'Collect the keys' },
  { id: 'sound', title: 'Test the microphones', dependsOn: ['keys'] },
  { id: 'posters', title: 'Hang the posters' },
  { id: 'entry', title: 'Open the doors', dependsOn: ['sound', 'posters'] },
];

export default function EditablePlan() {
  const [draft, edit] = useState(proposed);
  const [approved, setApproved] = useState<AgentPlanStep[] | null>(null);
  const next = approved?.find((step) => step.status !== 'completed');

  if (approved) {
    return (
      <AgentPlan
        title="Opening checklist"
        steps={approved}
        className="bg-card mx-auto max-w-xl shadow-xs"
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setApproved(null)}
            >
              Back to plan
            </Button>
            {next ? (
              <Button
                type="button"
                size="sm"
                className="h-auto max-w-full whitespace-normal"
                onClick={() =>
                  setApproved(
                    approved.map((step) =>
                      step.id === next.id
                        ? { ...step, status: 'completed' }
                        : step,
                    ),
                  )
                }
              >
                Complete next step
              </Button>
            ) : (
              <span
                role="status"
                className="text-sm text-emerald-700 dark:text-emerald-400"
              >
                Checklist complete
              </span>
            )}
          </>
        }
      />
    );
  }

  return (
    <AgentPlan
      title="Venue opening plan"
      description="Set the order before the crew starts. A step must follow its prerequisites."
      steps={draft}
      onChange={edit}
      className="bg-card mx-auto max-w-xl shadow-xs"
      actions={({ canApprove }) => (
        <Button
          type="button"
          size="sm"
          disabled={!canApprove}
          onClick={() => setApproved(draft.map((step) => ({ ...step })))}
        >
          Approve checklist
        </Button>
      )}
    />
  );
}
