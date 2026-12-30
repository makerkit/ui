'use client';
import { useState } from 'react';

import { defineFilters } from '@kit/filters';
import { LogicEngine, type LogicDefinition } from '@kit/logic-engine';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

type Lead = { seats: number; budget: number };

const fields = defineFilters<Lead>([
  {
    id: 'budget',
    label: 'Budget (USD)',
    type: 'number',
    operators: ['gte', 'lt', 'between'],
  },
  {
    id: 'seats',
    label: 'Seats',
    type: 'number',
    operators: ['gte', 'lt', 'between'],
  },
]);

const outcomes = [
  { value: 'sales', label: 'Sales team' },
  { value: 'enterprise', label: 'Enterprise team' },
  { value: 'self', label: 'Self-service' },
];

const initial: LogicDefinition = {
  version: 1,
  fallback: 'self',
  rules: [
    {
      id: 'budget',
      name: 'High budget',
      enabled: true,
      when: {
        match: 'all',
        rules: [{ field: 'budget', operator: 'gte', values: ['5000'] }],
      },
      outcome: 'sales',
    },
    {
      id: 'company',
      name: 'Enterprise',
      enabled: true,
      when: {
        match: 'all',
        rules: [{ field: 'seats', operator: 'gte', values: ['100'] }],
      },
      outcome: 'enterprise',
    },
  ],
};

const example = { budget: 7500, seats: 120 };

export default function Routing() {
  const [value, change] = useState(initial);
  const [record, set] = useState(example);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Lead routing</h1>
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => {
            change(initial);
            set(example);
          }}
        >
          Reset example
        </Button>
      </div>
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
              {(['budget', 'seats'] as const).map((key) => (
                <label className="grid gap-1.5 text-xs font-medium" key={key}>
                  {key === 'budget' ? 'Budget (USD)' : 'Seats'}
                  <Input
                    type="number"
                    min={0}
                    value={record[key]}
                    onChange={(event) =>
                      set({ ...record, [key]: Number(event.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
          ),
        }}
      />
    </div>
  );
}
