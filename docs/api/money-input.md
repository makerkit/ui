# @kit/money-input

Generated with pnpm api-report.

```ts
export { MoneyInput, type MoneyInputProps } from "./money-input";
export { currencyDigits, moneyFormat, changeCurrency, validateAmount, type MoneyLimits, } from "./model";

export declare function currencyDigits(currency: string): number;
export declare function toMinorUnits(text: string, currency: string): number | null;
export declare function fromMinorUnits(minor: number, currency: string): string;
export declare function currencyChoices(locale?: string, currencies?: readonly string[], preferred?: readonly string[], currencyDisplay?: "symbol" | "narrowSymbol"): {
    code: string;
    name: string;
    symbol: string;
}[];
export declare function moneyFormat(currency: string, locale?: string): {
    digits: number;
    symbol: string;
    display: (value: number) => string;
    edit: (value: number) => string;
    parse: (raw: string) => number | null;
};
export declare function changeCurrency(value: number, from: string, to: string): number | null;
export interface MoneyLimits {
    min?: number;
    max?: number;
    step?: number;
    allowNegative?: boolean;
}
export declare function validateAmount(value: number, limits: MoneyLimits, display: (n: number) => string): string | null;

import { type MoneyLimits } from "./model";
export interface MoneyInputProps extends MoneyLimits {
    /** Integer minor units, or null for an empty field. */
    value: number | null;
    onValueChange: (value: number | null, parseError?: string) => void;
    error?: string | undefined;
    /** Original text to correct when the stored value cannot be represented in this currency. */
    invalidText?: string | undefined;
    placeholder?: string | undefined;
    "aria-describedby"?: string | undefined;
    currency: string;
    /** Supply this callback to enable currency search. Update currency and value together. */
    onCurrencyChange?: (currency: string, value: number | null) => void;
    currencies?: readonly string[];
    locale?: string;
    label: string;
    id?: string;
    name?: string;
    currencyName?: string;
    autoFocus?: boolean;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    className?: string;
}
export declare function MoneyInput(props: MoneyInputProps): import("react").JSX.Element;
```
