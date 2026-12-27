"use client";
import { useEffect, useState } from "react";
import { MoneyInput, moneyFormat } from "@kit/money-input";
import { Button } from "@kit/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kit/ui/select";

const locales = {
  "en-US": "United States",
  "de-DE": "Germany",
  "fr-FR": "France",
  "ja-JP": "Japan",
  "ar-KW": "Kuwait",
};
export default function Example() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [amount, setAmount] = useState<number | null>(1250000);
  const [currency, setCurrency] = useState("USD");
  const [locale, setLocale] = useState("en-US");
  const [fee, setFee] = useState<number | null>(2500);
  const [credit, setCredit] = useState<number | null>(-4500);
  const [receipt, save] = useState("");
  return (
    <section
      data-money=""
      data-money-ready={ready}
      className="mx-auto w-full max-w-xl space-y-8 px-5 py-8 text-sm text-foreground"
    >
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Money Input</h1>
        <p className="mt-1 text-muted-foreground">
          Enter an amount, then switch currencies or regional formats.
        </p>
      </header>
      <form
        className="space-y-5 rounded-xl border bg-card p-5 shadow-xs"
        onChange={() => save("")}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const minor = data.get("amount");
          const code = data.get("currency");
          if (typeof minor === "string" && typeof code === "string")
            save("Submitted " + minor + " minor units · " + code);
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
              <SelectValue>{locales[locale as keyof typeof locales]}</SelectValue>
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
              save("");
            }}
          />
          <p className="text-xs text-muted-foreground">
            Changing currency keeps the amount. No exchange rate is applied.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Minor units</p>
            <output className="font-mono text-sm">
              {amount ?? "—"} {currency}
            </output>
          </div>
          <Button type="submit">Save amount</Button>
        </div>
        {receipt && <p role="status">{receipt}</p>}
      </form>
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
            <p className="text-xs text-muted-foreground">
              Steps of {moneyFormat("JPY", locale).display(100)}, up to{" "}
              {moneyFormat("JPY", locale).display(50000)}.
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
            <p className="text-xs text-muted-foreground">Three decimals, including credits.</p>
          </div>
        </div>
      </section>
    </section>
  );
}
