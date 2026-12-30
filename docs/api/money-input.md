# @kit/money-input

Generated with pnpm api-report.

```ts
export { MoneyInput, type MoneyInputProps, type MoneyControls, type CurrencyChoice, } from './money-input';
export { currencyDigits, moneyFormat, changeCurrency, currencyChangeRequest, type CurrencyChangeRequest, type MoneyTranslate, validateAmount, type MoneyLimits, } from './model';

export declare function currencyDigits(currency: string): number;
export declare function toMinorUnits(text: string, currency: string): number | null;
export declare function fromMinorUnits(minor: number, currency: string): string;
export declare function currencyChoices(locale?: string, currencies?: ReadonlyArray<string>, ...[preferred, currencyDisplay,]: [
    preferred?: ReadonlyArray<string>,
    currencyDisplay?: 'symbol' | 'narrowSymbol'
]): {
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
export type CurrencyChangeRequest = {
    from: string;
    to: string;
} & ({
    value: null;
    rescaled: null;
    exact: true;
} | {
    value: number;
    rescaled: number;
    exact: true;
} | {
    value: number;
    rescaled: null;
    exact: false;
});
/** Never rounds. An empty amount stays empty and can change currency exactly. */
export declare function currencyChangeRequest(value: number | null, from: string, to: string): CurrencyChangeRequest;
export type MoneyTranslate = (label: string, count?: number) => string;
export interface MoneyLimits {
    min?: number;
    max?: number;
    step?: number;
    allowNegative?: boolean;
}
export declare function validateAmount(value: number, limits: MoneyLimits, ...[display, translate]: [
    display: (n: number) => string,
    translate?: MoneyTranslate
]): string | null;

import { type ComponentProps, type ReactElement, type ReactNode, type Ref } from 'react';
import { PopoverTrigger } from '@kit/ui/popover';
import { type CurrencyChangeRequest, type MoneyTranslate, type MoneyLimits } from './model';
export type CurrencyChoice = Readonly<{
    code: string;
    name: string;
    symbol: string;
}>;
export type MoneyControls = {
    input: ReactElement<ComponentProps<'input'>>;
    currency: ReactNode;
    focused: boolean;
    invalid: boolean;
};
export interface MoneyInputProps extends MoneyLimits {
    /** Place the supplied unpositioned controls together. Render the input exactly once. */
    renderControl?: (parts: MoneyControls, defaults: ReactElement) => ReactElement | undefined;
    /** Decorate only the unfocused value. Parsing, stepping and submission stay exact. */
    formatDisplay?: (formatted: string, minor: number) => string | undefined;
    /** Adapt an edit before localized parsing. The visible draft keeps its exact text. */
    normalizeDraft?: (text: string) => string | undefined;
    /** Return undefined to keep the built-in code, name and symbol match. */
    matchCurrency?: (option: CurrencyChoice, query: string, matches: boolean) => boolean | undefined;
    /** Custom non-interactive content inside the option. The reason and check stay outside. */
    renderCurrencyOption?: (option: CurrencyChoice & {
        active: boolean;
        selected: boolean;
        disabledReason: string | undefined;
    }, defaults: ReactNode) => ReactNode;
    /** The visible decimal input, not the submitted minor-unit field. */
    ref?: Ref<HTMLInputElement>;
    onFocus?: ComponentProps<'input'>['onFocus'];
    onBlur?: ComponentProps<'input'>['onBlur'];
    onKeyDown?: ComponentProps<'input'>['onKeyDown'];
    currencyTriggerRender?: ComponentProps<typeof PopoverTrigger>['render'];
    /** Integer minor units, or null for an empty field. */
    value: number | null;
    /** Observe the exact edit text, including incomplete input, before onValueChange. */
    onDraftChange?: (text: string) => void;
    onValueChange: (value: number | null, parseError?: string) => void;
    error?: string | undefined;
    /** Original text to correct when the stored value cannot be represented in this currency. */
    invalidText?: string | undefined;
    placeholder?: string | undefined;
    'aria-describedby'?: string | undefined;
    currency: string;
    /** Supply this callback to enable currency search. Update currency and value together. */
    onCurrencyChange?: (currency: string, value: number | null) => void;
    /** Takes precedence over onCurrencyChange. Commit both controlled props to confirm, or leave them unchanged to cancel. */
    onCurrencyChangeRequest?: (request: CurrencyChangeRequest) => void;
    /** Return a localized reason to keep a currency visible but unavailable. */
    getCurrencyDisabled?: (request: CurrencyChangeRequest) => string | undefined;
    translate?: MoneyTranslate;
    currencies?: ReadonlyArray<string>;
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
export declare function MoneyInput({ ref: forwarded, currency, locale, ...props }: MoneyInputProps): import("react").JSX.Element;
```
