'use client';
import { useState } from 'react';

import { MoneyInput } from '@kit/money-input';

export default function InvoiceAmount() {
  const [amount, setAmount] = useState<number | null>(1250000);
  const [currency, setCurrency] = useState('USD');

  return (
    <div className="grid gap-2">
      <MoneyInput
        label="Invoice amount"
        currency={currency}
        value={amount}
        onValueChange={setAmount}
        name="amount"
        currencyName="currency"
        required
        currencies={['USD', 'EUR', 'JPY', 'KWD']}
        onCurrencyChange={(code, value) => {
          setCurrency(code);
          setAmount(value);
        }}
      />
      <output className="text-muted-foreground text-xs">
        {amount ?? '—'} minor units · {currency}
      </output>
    </div>
  );
}
