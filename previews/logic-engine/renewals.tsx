'use client';
import { useState } from 'react';

import { defineFilters, Picker } from '@kit/filters';
import { LogicEngine, type LogicDefinition } from '@kit/logic-engine';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

const fields = defineFilters<{ renewal: string; usage: number }>([
  {
    id: 'renewal',
    label: 'Renewal date',
    type: 'date',
    operators: ['during', 'before', 'after'],
  },
  {
    id: 'usage',
    label: 'Seats used (%)',
    type: 'number',
    operators: ['lt', 'gte'],
  },
]);

const outcomes = [
  { value: 'call', label: 'Schedule a call' },
  { value: 'email', label: 'Send a reminder' },
  { value: 'wait', label: 'No outreach' },
];

const initial: LogicDefinition = {
  version: 1,
  fallback: 'wait',
  rules: [
    {
      id: 'risk',
      name: 'Low adoption',
      enabled: true,
      outcome: 'call',
      when: {
        match: 'all',
        rules: [
          { field: 'renewal', operator: 'during', values: ['next30Days'] },
          { field: 'usage', operator: 'lt', values: ['50'] },
        ],
      },
    },
    {
      id: 'soon',
      name: 'Renewing this week',
      enabled: true,
      outcome: 'email',
      when: {
        match: 'all',
        rules: [
          { field: 'renewal', operator: 'during', values: ['next7Days'] },
        ],
      },
    },
  ],
};

const dates = [
  { value: '2027-04-01', label: 'April 1' },
  { value: '2027-04-16', label: 'April 16' },
  { value: '2027-04-21', label: 'April 21' },
];

const account = { renewal: '2027-04-20', usage: 35 };
export default function Renewals() {
  const [value, change] = useState(initial);
  const [day, advance] = useState(dates[0]!.value);
  const [record, set] = useState(account);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Renewal outreach
        </h1>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            change(initial);
            set(account);
            advance(dates[0]!.value);
          }}
        >
          Reset example
        </Button>
      </header>
      <p className="text-muted-foreground text-sm">
        Northstar renews on April 20, 2027. Move the test date forward to
        compare overlapping outreach windows.
      </p>
      <LogicEngine
        fields={fields}
        outcomes={outcomes}
        value={value}
        onChange={change}
        sample={{
          record,
          clock: { now: new Date(day + 'T12:00:00Z'), zone: 'UTC' },
          controls: (
            <div className="grid gap-4">
              <div className="grid gap-1.5 text-xs font-medium">
                Test date (UTC)
                <Picker
                  label="Test date (UTC)"
                  items={dates}
                  value={day}
                  change={advance}
                />
              </div>
              <label className="grid gap-1.5 text-xs font-medium">
                Seats used · {record.usage}%
                <Input
                  aria-label="Seats used"
                  type="range"
                  min={0}
                  max={100}
                  value={record.usage}
                  onChange={(event) =>
                    set({ ...record, usage: Number(event.target.value) })
                  }
                />
              </label>
            </div>
          ),
        }}
      />
    </div>
  );
}
