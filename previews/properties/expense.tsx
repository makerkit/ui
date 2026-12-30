'use client';
import { useState } from 'react';

import { defineProperties, PropertyForm } from '@kit/properties';
import { Button } from '@kit/ui/button';

const meal = {
  receipt: 14200,
  diners: 2,
  claim: 9000,
  costCenter: 'Field operations',
};

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const amount = {
  type: 'currency',
  currency: 'USD',
  units: 'minor',
  min: 1,
  max: 1000000,
} as const;

const fields = defineProperties<typeof meal>()({
  receipt: { ...amount, label: 'Receipt total' },
  diners: {
    label: 'Attendees',
    type: 'number',
    integer: true,
    min: 1,
    max: 100,
  },
  claim: { ...amount, label: 'Reimbursement' },
  costCenter: { label: 'Cost center', type: 'text', readOnly: true },
});

const allowance = (total: number, diners: number) =>
  Math.min(total, diners * 5000);

export default function Expense() {
  const [record, save] = useState(meal);
  const [receipt, confirm] = useState('');

  return (
    <section
      aria-label="Team meal"
      className="mx-auto w-full max-w-xl space-y-5 p-6 text-sm"
    >
      <div>
        <h2 className="text-lg font-semibold">Team meal</h2>
        <p className="text-muted-foreground">
          Reimburse up to $50 per attendee, including tax and tip.
        </p>
      </div>
      <PropertyForm
        scopeKey="expense:482"
        value={record}
        fields={fields}
        review
        renderFields={(rows) => {
          const total = rows.find((row) => row.key === 'receipt');
          const diners = rows.find((row) => row.key === 'diners');
          const claim = rows.find((row) => row.key === 'claim');
          if (!total || !diners || !claim) return undefined;

          const cap =
            total.error || diners.error
              ? undefined
              : allowance(total.value, diners.value);

          return (
            <>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {total.element}
                {diners.element}
              </div>
              <div className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-3">
                <span className="font-medium tabular-nums" aria-live="polite">
                  {cap === undefined
                    ? 'Check receipt and attendees'
                    : 'Eligible ' + usd.format(cap / 100)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    cap === undefined ||
                    !claim.setValue ||
                    (!claim.error && claim.value === cap)
                  }
                  onClick={() => {
                    if (cap !== undefined) claim.setValue?.(cap);
                  }}
                >
                  Use eligible amount
                </Button>
              </div>
              {claim.element}
              {rows.find((row) => row.key === 'costCenter')?.element}
            </>
          );
        }}
        validate={(draft) =>
          draft.claim > allowance(draft.receipt, draft.diners)
            ? {
                ok: false,
                fields: { claim: 'Claim exceeds the eligible amount.' },
              }
            : undefined
        }
        onSave={(changes) => {
          const next = { ...record, ...changes };
          save(next);

          confirm(
            'Saved ' +
              usd.format(next.claim / 100) +
              ' for ' +
              next.diners +
              ' attendees',
          );
        }}
      />
      {receipt && <p role="status">{receipt}</p>}
    </section>
  );
}
