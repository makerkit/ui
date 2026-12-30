'use client';
import { useState } from 'react';

import { MoneyInput, moneyFormat } from '@kit/money-input';
import { Button } from '@kit/ui/button';

const usd = moneyFormat('USD', 'en-US');

export default function Statement() {
  const [amount, setAmount] = useState<number | null>(null);
  const [posted, post] = useState<number>();

  return (
    <form
      aria-label="Statement adjustment"
      className="mx-auto w-full max-w-xl space-y-4 rounded-xl border p-5 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const entry = new FormData(event.currentTarget).get('adjustment');
        if (amount && entry === String(amount)) post(amount);
      }}
    >
      <div>
        <h2 className="font-semibold">Reconcile a statement</h2>
        <p className="text-muted-foreground mt-1" id="statement-help">
          Enter a charge or paste a credit in parentheses, such as ($1,234.50).
        </p>
      </div>
      <div className="space-y-2">
        <label className="font-medium" htmlFor="statement-entry">
          Statement amount
        </label>
        <MoneyInput
          id="statement-entry"
          label="Statement amount"
          aria-describedby="statement-help"
          currency="USD"
          name="adjustment"
          required
          allowNegative
          value={amount}
          normalizeDraft={(raw) => {
            const credit = /^\(([^()]+)\)$/.exec(raw.trim());
            return credit ? '-' + credit[1] : undefined;
          }}
          formatDisplay={(text, minor) =>
            minor < 0 ? '(' + usd.display(-minor) + ')' : text
          }
          error={
            amount === 0 ? 'Enter a non-zero charge or credit.' : undefined
          }
          onValueChange={(minor) => {
            setAmount(minor);
            post(undefined);
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="tabular-nums">
          {amount
            ? (amount < 0 ? 'Credit ' : 'Charge ') +
              usd.display(Math.abs(amount))
            : 'No entry'}
        </span>
        <Button type="submit" size="sm">
          Record adjustment
        </Button>
      </div>
      {posted !== undefined && <p role="status">Recorded {posted} cents</p>}
    </form>
  );
}
