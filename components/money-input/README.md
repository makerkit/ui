# Money Input

Run `npx @makerkit/cli plugins add money-input` from your project root for a standalone field. If you only use the field inside Properties, the Properties plugin includes it.

## Build an invoice amount field

Use `@kit/money-input` in client forms. The controlled value is a safe integer in minor units, or null for an empty or malformed draft. USD 12.50 is 1250, JPY 1250 is 1250 and KWD 1.250 is 1250. Amounts never pass through decimal multiplication. The `@kit/properties` adapter uses this same input and retains its major or minor unit contract. The optional second argument of onValueChange reports a parsing error so a form can distinguish malformed text from an empty field. Pass error for application validation and aria-describedby for help text.

```tsx
"use client";
import { useState } from "react";
import { MoneyInput } from "@kit/money-input";

export function InvoiceAmount() {
  const [amount, setAmount] = useState<number | null>(1250000);
  const [currency, setCurrency] = useState("USD");
  return (
    <MoneyInput
      label="Invoice amount"
      currency={currency}
      value={amount}
      onValueChange={setAmount}
      name="amount"
      currencyName="currency"
      required
      currencies={["USD", "EUR", "JPY", "KWD"]}
      onCurrencyChange={(code, value) => {
        setCurrency(code);
        setAmount(value);
      }}
    />
  );
}
```

## Change the currency

Omit onCurrencyChange for fixed currency. A change preserves the major amount without conversion or rounding. The caller updates both values together. Set locale explicitly for consistent server and client output (default en-US). Search by ISO code, localized name or symbol. Arrow keys and Enter navigate the list. Focus an amount to edit ungrouped digits and use Up or Down to step.

## Validate and submit

Use min, max and step in minor units of the active currency. Steps start at min or zero. Negatives require allowNegative. Update limits when currency changes. Native form validation blocks malformed and out-of-range drafts. The visible control is unnamed. Use name and currencyName for the submitted integer and code. Reset controlled state in the form owner and remount with a new key to discard an invalid draft.

Use moneyFormat(currency, locale) from `@kit/money-input/model` for display, edit and parse. Parse returns null for invalid, unsafe or over-precise amounts. Revalidate currency, integer bounds, step and permissions on the server. An integer callback can carry a well-formed amount outside the configured bounds while the user is typing.

## API reference

| Prop                                          | How to use it                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `label`                                       | Give the amount field an accessible name.                                                                 |
| `value`, `currency`                           | Supply an integer in minor units or null, plus the currency code.                                         |
| `onValueChange(value, parseError?)`           | Update the controlled amount. Use the optional error to distinguish an invalid draft from an empty field. |
| `currencies`, `onCurrencyChange(code, value)` | Restrict the choices and update both state values together. Omit the callback for a fixed currency.       |
| `name`, `currencyName`                        | Set the form keys for the integer amount and currency code.                                               |
| `locale`                                      | Choose the display and parsing locale. The default is `en-US`.                                            |
