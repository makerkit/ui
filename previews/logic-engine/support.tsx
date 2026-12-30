'use client';
import { useState } from 'react';

import { defineFilters, Picker } from '@kit/filters';
import { LogicEngine, type LogicDefinition } from '@kit/logic-engine';
import { Button } from '@kit/ui/button';

const plans = [
  { value: 'standard', label: 'Standard' },
  { value: 'priority', label: 'Priority' },
];

const issues = [
  { value: 'outage', label: 'Service outage' },
  { value: 'payment', label: 'Payment failed' },
  { value: 'question', label: 'How-to question' },
];

const fields = defineFilters<{ plan: string; issue: string; blocked: boolean }>(
  [
    { id: 'issue', label: 'Issue', type: 'select', options: issues },
    { id: 'plan', label: 'Plan', type: 'select', options: plans },
    { id: 'blocked', label: 'Work blocked', type: 'boolean' },
  ],
);

const outcomes = [
  { value: 'incident', label: 'Incident response' },
  { value: 'billing', label: 'Billing support' },
  { value: 'queue', label: 'General support' },
];

const initial: LogicDefinition = {
  version: 1,
  fallback: 'queue',
  rules: [
    {
      id: 'urgent',
      name: 'Urgent incidents',
      enabled: true,
      outcome: 'incident',
      when: {
        match: 'any',
        rules: [
          { field: 'issue', operator: 'eq', values: ['outage'] },
          {
            match: 'all',
            rules: [
              { field: 'plan', operator: 'eq', values: ['priority'] },
              { field: 'blocked', operator: 'true', values: [] },
            ],
          },
        ],
      },
    },
    {
      id: 'billing',
      name: 'Payment issues',
      enabled: true,
      outcome: 'billing',
      when: {
        match: 'all',
        rules: [{ field: 'issue', operator: 'eq', values: ['payment'] }],
      },
    },
  ],
};

const ticket = { plan: 'priority', issue: 'payment', blocked: true };

export default function Support() {
  const [value, change] = useState(initial);
  const [record, set] = useState(ticket);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Support triage</h1>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            change(initial);
            set(ticket);
          }}
        >
          Reset example
        </Button>
      </header>
      <p className="text-muted-foreground text-sm">
        Escalate outages for everyone. Priority customers also qualify when
        their work is blocked.
      </p>
      <LogicEngine
        fields={fields}
        outcomes={outcomes}
        value={value}
        onChange={change}
        sample={{
          record,
          clock: { now: new Date() },
          controls: (
            <div className="grid gap-3">
              <div className="grid gap-1.5 text-xs font-medium">
                Issue
                <Picker
                  label="Issue"
                  items={issues}
                  value={record.issue}
                  change={(issue) => set({ ...record, issue })}
                />
              </div>
              <div className="grid gap-1.5 text-xs font-medium">
                Plan
                <Picker
                  label="Plan"
                  items={plans}
                  value={record.plan}
                  change={(plan) => set({ ...record, plan })}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                aria-pressed={record.blocked}
                onClick={() => set({ ...record, blocked: !record.blocked })}
              >
                {record.blocked ? 'Work blocked' : 'Work can continue'}
              </Button>
            </div>
          ),
        }}
      />
    </div>
  );
}
