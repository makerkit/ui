'use client';
import { useEffect, useRef, useState } from 'react';

import {
  MoneyInput,
  moneyFormat,
  type CurrencyChangeRequest,
} from '@kit/money-input';
import { Button } from '@kit/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import Statement from './statement';

const locales = {
  'en-US': 'United States',
  'de-DE': 'Germany',
  'fr-FR': 'France',
  'ja-JP': 'Japan',
  'ar-KW': 'Kuwait',
};
export default function Example() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [amount, setAmount] = useState<number | null>(1250000);
  const [currency, setCurrency] = useState('USD');
  const [locale, setLocale] = useState('en-US');
  const [fee, setFee] = useState<number | null>(2500);
  const [credit, setCredit] = useState<number | null>(-4500);
  const [receipt, save] = useState('');

  return (
    <section
      data-money=""
      data-money-ready={ready}
      className="text-foreground mx-auto w-full max-w-xl space-y-8 px-5 py-8 text-sm"
    >
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Money Input</h1>
        <p className="text-muted-foreground mt-1">
          Enter an amount, then switch currencies or regional formats.
        </p>
      </header>
      <form
        className="bg-card space-y-5 rounded-xl border p-5 shadow-xs"
        onChange={() => save('')}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const minor = data.get('amount');
          const code = data.get('currency');

          if (typeof minor === 'string' && typeof code === 'string')
            save('Submitted ' + minor + ' minor units · ' + code);
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Invoice</h2>
          <Select
            value={locale}
            onValueChange={(v) => {
              if (v) setLocale(v);
            }}
          >
            <SelectTrigger aria-label="Region">
              <SelectValue>
                {locales[locale as keyof typeof locales]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(locales).map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <label htmlFor="invoice" className="block font-medium">
            Amount
          </label>
          <MoneyInput
            id="invoice"
            label="Amount"
            name="amount"
            currencyName="currency"
            locale={locale}
            currency={currency}
            required
            value={amount}
            onValueChange={setAmount}
            onCurrencyChange={(code, value) => {
              setCurrency(code);
              setAmount(value);
              save('');
            }}
          />
          <p className="text-muted-foreground text-xs">
            Changing currency keeps the amount. No exchange rate is applied.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div>
            <p className="text-muted-foreground text-xs">Minor units</p>
            <output className="font-mono text-sm">
              {amount ?? '—'} {currency}
            </output>
          </div>
          <Button type="submit">Save amount</Button>
        </div>
        {receipt && <p role="status">{receipt}</p>}
      </form>
      <Quote locale={locale} />
      <Statement />
      <section className="space-y-4">
        <h2 className="font-semibold">Fixed currencies</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block font-medium" htmlFor="fee">
              Service fee
            </label>
            <MoneyInput
              id="fee"
              label="Service fee"
              locale={locale}
              currency="JPY"
              value={fee}
              onValueChange={setFee}
              min={0}
              max={50000}
              step={100}
            />
            <p className="text-muted-foreground text-xs">
              Steps of {moneyFormat('JPY', locale).display(100)}, up to{' '}
              {moneyFormat('JPY', locale).display(50000)}.
            </p>
          </div>
          <div className="space-y-2">
            <label className="block font-medium" htmlFor="credit">
              Adjustment
            </label>
            <MoneyInput
              id="credit"
              label="Adjustment"
              locale={locale}
              currency="KWD"
              allowNegative
              value={credit}
              onValueChange={setCredit}
            />
            <p className="text-muted-foreground text-xs">
              Three decimals, including credits.
            </p>
          </div>
        </div>
      </section>
    </section>
  );
}

function Quote({ locale }: { locale: string }) {
  const price = useRef<HTMLInputElement>(null);
  const currencyButton = useRef<HTMLButtonElement>(null);
  const [amount, setAmount] = useState<number | null>(1234);
  const [currency, setCurrency] = useState('USD');
  const [request, confirm] = useState<CurrencyChangeRequest>();
  const [receipt, save] = useState('');

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (request) return;
        const data = new FormData(event.currentTarget);

        const minor = data.get('quoteAmount');
        const code = data.get('quoteCurrency');

        if (typeof minor === 'string' && typeof code === 'string')
          save('Quote saved · ' + (minor || 'Empty') + ' · ' + code);
      }}
    >
      <h2 className="font-semibold">Quote</h2>
      <label htmlFor="quote" className="block font-medium">
        Proposed price
      </label>
      <MoneyInput
        id="quote"
        ref={price}
        renderControl={({ input, currency }) => (
          <div className="flex items-center gap-2" data-quote-controls="">
            {currency}
            {input}
          </div>
        )}
        formatDisplay={(formatted) => formatted + ' / seat'}
        matchCurrency={({ code }, term) =>
          code === 'JPY' && term.toLowerCase() === 'tokyo' ? true : undefined
        }
        renderCurrencyOption={({ code }, defaults) =>
          code === 'JPY' ? (
            <>
              {defaults}
              <span className="text-muted-foreground text-xs">Tokyo</span>
            </>
          ) : undefined
        }
        currencyTriggerRender={
          <Button
            ref={currencyButton}
            type="button"
            variant="ghost"
            size="sm"
          />
        }
        onKeyDown={(event) => {
          if (event.altKey && event.key === 'ArrowDown') {
            event.preventDefault();
            currencyButton.current?.click();
          }
        }}
        label="Proposed price"
        name="quoteAmount"
        currencyName="quoteCurrency"
        locale={locale}
        value={amount}
        currency={currency}
        currencies={['USD', 'GBP', 'JPY', 'EUR']}
        getCurrencyDisabled={({ to, rescaled }) =>
          to === 'GBP' && (rescaled ?? 0) < 10000
            ? 'Minimum quote of £100'
            : undefined
        }
        readOnly={!!request}
        onValueChange={(value) => {
          setAmount(value);
          save('');
        }}
        onCurrencyChangeRequest={confirm}
      />
      {request ? (
        <div className="bg-muted space-y-2 rounded-lg p-3">
          <p role="status">
            {request.exact
              ? 'Keep the amount in ' + request.to + '?'
              : 'This price needs rounding in ' +
                request.to +
                '. Clear it and enter a new price?'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                confirm(undefined);
                requestAnimationFrame(() => price.current?.focus());
              }}
            >
              Keep {request.from}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setAmount(request.rescaled);
                setCurrency(request.to);
                confirm(undefined);
                save('');
              }}
            >
              {request.exact ? 'Switch to ' : 'Clear and switch to '}
              {request.to}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">
            Search for Tokyo to try a JPY quote with fewer decimals.
          </p>
          <Button type="submit" variant="outline" size="sm">
            Save quote
          </Button>
        </div>
      )}
      {receipt && <p role="status">{receipt}</p>}
    </form>
  );
}
