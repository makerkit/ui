'use client';
import { useState } from 'react';

import { defineFilters } from '@kit/filters';
import { LogicEngine, type LogicDefinition } from '@kit/logic-engine';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

const fields = defineFilters<{ amount: string; receipt: boolean }>([
  {
    id: 'amount',
    label: 'Amount (USD)',
    type: 'currency',
    operators: ['gte', 'lt', 'between'],
  },
  { id: 'receipt', label: 'Receipt attached', type: 'boolean' },
]);

const outcomes = [
  { value: 'request', label: 'Request receipt' },
  { value: 'finance', label: 'Finance review' },
  { value: 'manager', label: 'Manager review' },
];

const initial: LogicDefinition = {
  version: 1,
  fallback: 'manager',
  rules: [
    {
      id: 'receipt',
      name: 'Missing receipt',
      enabled: true,
      outcome: 'request',
      when: {
        match: 'all',
        rules: [
          { field: 'receipt', operator: 'false', values: [] },
          { field: 'amount', operator: 'gte', values: ['75'] },
        ],
      },
    },
    {
      id: 'finance',
      name: 'Large expense',
      enabled: true,
      outcome: 'finance',
      when: {
        match: 'all',
        rules: [{ field: 'amount', operator: 'gte', values: ['1000'] }],
      },
    },
  ],
};

const claim = { amount: '1250.00', receipt: false };
export default function Expenses() {
  const [value, change] = useState(initial);
  const [record, set] = useState(claim);
  const valid = /^\d{1,9}(\.\d{1,2})?$/.test(record.amount);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Expense approvals
        </h1>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            change(initial);
            set(claim);
          }}
        >
          Reset example
        </Button>
      </header>
      <p className="text-muted-foreground text-sm">
        Check for a receipt before assigning a reviewer. Try the $75 and $1,000
        boundaries.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-xs font-medium">
          Expense (USD)
          <Input
            aria-invalid={!valid}
            inputMode="decimal"
            value={record.amount}
            onChange={(event) => set({ ...record, amount: event.target.value })}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={() => set({ ...record, receipt: !record.receipt })}
        >
          {record.receipt ? 'Remove receipt' : 'Attach sample receipt'}
        </Button>
      </div>
      {!valid && (
        <p role="alert" className="text-destructive text-sm">
          Enter a USD amount up to 999999999.99 with up to two decimal places.
        </p>
      )}
      <LogicEngine
        fields={fields}
        outcomes={outcomes}
        value={value}
        onChange={change}
        {...(valid && {
          sample: {
            record,
            clock: { now: new Date() },
            controls: (
              <div className="text-sm">
                <p className="font-medium">${record.amount}</p>
                <p className="text-muted-foreground">
                  {record.receipt ? 'Receipt attached' : 'No receipt'}
                </p>
              </div>
            ),
          },
        })}
      />
    </div>
  );
}
