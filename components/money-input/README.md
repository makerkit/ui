# Money Input

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and the Input and Popover controls from `@kit/ui`. The built-in JavaScript `Intl.NumberFormat` and `Intl.DisplayNames` APIs supply locale-specific formatting and currency names.

Run `npx @makerkit/cli plugins add money-input` from your project root for a standalone field. If you only use the field inside Properties, the Properties plugin includes it.

Try the full-page [budget requests example](https://ui.makerkit.dev/screens/budgets). Enter an allocation in whole dollars, approve it and check the remaining reserve.

Try [Daybook](https://ui.makerkit.dev/screens/accounting) to add invoice lines, apply partial payments and reconcile the bank feed. Amounts stay in USD cents through entry, settlement and reporting.

## Build an invoice amount field

Use `@kit/money-input` in client forms. The controlled value is a safe integer in minor units, or null for an empty or malformed draft. USD 12.50 is 1250, JPY 1250 is 1250 and KWD 1.250 is 1250. Amounts never pass through decimal multiplication. The `@kit/properties` adapter uses this same input and retains its major or minor unit contract. The optional second argument of onValueChange reports a parsing error so a form can distinguish malformed text from an empty field. Pass error for application validation and aria-describedby for help text.

```tsx
'use client';
import { useState } from 'react';

import { MoneyInput } from '@kit/money-input';

export function InvoiceAmount() {
  const [amount, setAmount] = useState<number | null>(1250000);
  const [currency, setCurrency] = useState('USD');
  return (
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
  );
}

export function QuoteAmount() {
  const [amount, setAmount] = useState<number | null>(1234);
  const [currency, setCurrency] = useState('USD');
  return (
    <MoneyInput
      label="Proposed price"
      currency={currency}
      value={amount}
      onValueChange={setAmount}
      onCurrencyChangeRequest={(request) => {
        if (
          !request.exact &&
          !window.confirm('Clear the price and change currency?')
        )
          return;
        setCurrency(request.to);
        setAmount(request.rescaled);
      }}
    />
  );
}
```

## Change the currency

Use `renderControl({ input, currency, focused, invalid }, defaults)` to move the live currency control before the amount, build a grid or wrap the standard control. Render the supplied input once and keep its ref, value, events and accessible name. The separate parts have no overlay positioning. Returning `undefined` keeps the default inset picker. The message and submitted fields stay outside the layout.

```tsx
<MoneyInput
  label="Seat price"
  currency={currency}
  value={amount}
  onValueChange={setAmount}
  onCurrencyChange={(code, next) => {
    setCurrency(code);
    setAmount(next);
  }}
  renderControl={({ input, currency }) => (
    <div className="flex items-center gap-2">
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
        <span>Tokyo</span>
      </>
    ) : undefined
  }
/>
```

`formatDisplay(formatted, minor)` changes the unfocused display. Focus restores the editable amount. `matchCurrency(choice, term, matches)` receives the trimmed search and standard match result. Return a boolean to override matching or `undefined` for the standard result. The option renderer receives the localized code, name, symbol, active and selected states and disabled reason. Keep content non-interactive. The list owns selection, arrow navigation, disabled reasons and focus.

Omit both currency callbacks for fixed currency. With `onCurrencyChange`, a change preserves the major amount without conversion or rounding. A precision loss or unsafe result leaves the current currency in place. The caller updates both values together. Set locale explicitly for consistent server and client output (default en-US). Search by ISO code, localized name or symbol. Arrow keys and Enter navigate the list. Focus an amount to edit ungrouped digits and use Up or Down to step.

### Confirm, clear or request a quote

Use `getCurrencyDisabled(request)` to return a localized reason for an unavailable choice, or `undefined` to allow it. The Quote example checks the rescaled amount against a GBP minimum. Disabled options stay searchable and cannot be selected with the keyboard or pointer. Stepping preserves malformed input and stored text that needs correction.

The React 19 `ref` targets the visible input. `onFocus` and `onBlur` run alongside draft handling. Call `preventDefault()` in `onKeyDown` or an ancestor capture handler to reserve arrow keys for a grid. Composition keystrokes never step the amount. The optional `currencyTriggerRender` accepts a host PopoverTrigger render element or function. Forward its props and ref to one button to keep currency search, disabled state and focus return. The Quote example uses Alt+Down to open currency search.

Use `onCurrencyChangeRequest` to decide every currency change in the app. It takes precedence over `onCurrencyChange`. For USD 12.34 to JPY the request contains `{ from: 'USD', to: 'JPY', value: 1234, rescaled: null, exact: false }`. For an empty amount both values are null and `exact` is true. A malformed draft blocks the menu. The pure helper `currencyChangeRequest(value, from, to)` produces the same result.

Cancel by leaving both props unchanged. For an asynchronous quote, retain the request in the form owner, prevent edits and submission while waiting, and discard stale responses. The Quote example uses inline confirmation. `locale` controls number and currency formatting. Supply `translate(label, count?)` for menu text, accessible names and validation messages. Return the English label for unknown text and preserve `{currency}`, `{label}`, `{amount}` and `{count}`. The root appends `className`. Style the `data-slot` values `money-input`, `money-message` and the portalled `money-currencies` list.

## Validate and submit

### Accept credits from a bank statement

The **Statement adjustment** example recognizes parenthesized USD credits. Use `normalizeDraft` to adapt nonempty typed or pasted text before the normal locale parser runs. Return `undefined` to parse the original. The field keeps the original text while editing and `onDraftChange` receives it unchanged. Empty input, arrow steps and stored values bypass this hook. The parser still checks grouping, currency, precision and safe integers. Limits apply to the signed result.

```tsx
const usd = moneyFormat('USD', 'en-US');

<MoneyInput
  label="Statement amount"
  name="adjustment"
  currency="USD"
  allowNegative
  required
  value={amount}
  onValueChange={setAmount}
  normalizeDraft={(text) => {
    const credit = /^\(([^()]+)\)$/.exec(text.trim());
    return credit ? '-' + credit[1] : undefined;
  }}
  formatDisplay={(text, minor) =>
    minor < 0 ? '(' + usd.display(-minor) + ')' : text
  }
/>;
```

Import `moneyFormat` and `MoneyInput` from `@kit/money-input`. The entry `($1,234.50)` submits `-123450`. Match only known formats and validate the signed amount in the receiving application.

### Check the draft

`onDraftChange(text)` receives each edit or keyboard step before `onValueChange`. Use it for a draft preview or to retain rejected input when switching currency. An incomplete draft is unsafe to submit.

Use min, max and step in minor units of the active currency. Steps start at min or zero. Negatives require allowNegative. Update limits when currency changes. Native form validation blocks malformed and out-of-range drafts. The visible control is unnamed. Use name and currencyName for the submitted integer and code. Reset controlled state in the form owner and remount with a new key to discard an invalid draft.

Use moneyFormat(currency, locale) from `@kit/money-input/model` for display, edit and parse. Parse returns null for invalid, unsafe or over-precise amounts. Revalidate currency, integer bounds, step and permissions on the server. An integer callback can carry a well-formed amount outside the configured bounds while the user is typing.

## API reference

| Prop                                          | How to use it                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `label`                                       | Give the amount field an accessible name.                                                                 |
| `value`, `currency`                           | Supply an integer in minor units or null, plus the currency code.                                         |
| `onValueChange(value, parseError?)`           | Update the controlled amount. Use the optional error to distinguish an invalid draft from an empty field. |
| `currencies`, `onCurrencyChange(code, value)` | Restrict the choices and update both state values together. The change must be exact.                     |
| `onCurrencyChangeRequest(request)`            | Decide whether to accept, clear, cancel or replace the proposed amount.                                   |
| `name`, `currencyName`                        | Set the form keys for the integer amount and currency code.                                               |
| `locale`                                      | Choose the display and parsing locale. The default is `en-US`.                                            |
