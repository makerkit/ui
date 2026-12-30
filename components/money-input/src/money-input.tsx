import {
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';

import { Input } from '@kit/ui/input';
import { PopoverTrigger } from '@kit/ui/popover';

import { CurrencyMenu } from './currency-menu';
import {
  currencyChangeRequest,
  type CurrencyChangeRequest,
  type MoneyTranslate,
  moneyFormat,
  validateAmount,
  type MoneyLimits,
} from './model';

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
  renderControl?: (
    parts: MoneyControls,
    defaults: ReactElement,
  ) => ReactElement | undefined;
  /** Decorate only the unfocused value. Parsing, stepping and submission stay exact. */
  formatDisplay?: (formatted: string, minor: number) => string | undefined;
  /** Adapt an edit before localized parsing. The visible draft keeps its exact text. */
  normalizeDraft?: (text: string) => string | undefined;
  /** Return undefined to keep the built-in code, name and symbol match. */
  matchCurrency?: (
    option: CurrencyChoice,
    query: string,
    matches: boolean,
  ) => boolean | undefined;
  /** Custom non-interactive content inside the option. The reason and check stay outside. */
  renderCurrencyOption?: (
    option: CurrencyChoice & {
      active: boolean;
      selected: boolean;
      disabledReason: string | undefined;
    },
    defaults: ReactNode,
  ) => ReactNode;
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

export function MoneyInput({
  ref: forwarded,
  currency,
  locale = 'en-US',
  ...props
}: MoneyInputProps) {
  const {
    value,
    label,
    onValueChange,
    onCurrencyChange,
    onCurrencyChangeRequest,
    disabled,
    readOnly,
    required,
  } = props;

  const canChangeCurrency =
    (onCurrencyChange || onCurrencyChangeRequest) && !readOnly;

  function t(label: string, count?: number) {
    return props.translate?.(label, count) || label;
  }

  const format = useMemo(
    () => moneyFormat(currency, locale),
    [currency, locale],
  );

  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(forwarded, () => input.current!, []);
  const errorId = useId();
  const [focused, focus] = useState(false);

  const [draft, setDraft] = useState<{
    value: number | null;
    text: string;
    format: typeof format;
  }>();

  const [notice, notify] = useState('');
  const [touched, touch] = useState(false);

  const raw =
    draft?.format === format && draft.value === value ? draft.text : undefined;

  if (draft && raw === undefined) {
    setDraft(undefined);
  }

  const invalid = raw !== undefined && raw !== '' && draft?.value === null;

  const precisionError = format.digits
    ? t(
        'Enter a valid {currency} amount with up to {count} decimal places.',
        format.digits,
      )
        .replace('{currency}', currency)
        .replace('{count}', String(format.digits))
    : t('Enter a whole amount in {currency}.').replace('{currency}', currency);

  const amountError = () => {
    if (invalid) {
      return precisionError;
    }

    if (value === null) {
      if (required) {
        return t('Enter an amount.');
      }

      return null;
    }

    return validateAmount(value, props, format.display, props.translate);
  };

  const error = props.error || amountError();

  const message =
    props.error ||
    ((touched || (!focused && invalid)) && error ? error : notice);

  useLayoutEffect(() => {
    input.current?.setCustomValidity(error ?? '');
  }, [error]);

  useLayoutEffect(() => {
    if (focused && !readOnly) {
      input.current?.select();
    }
  }, [focused, readOnly]);

  function update(text: string, fromInput = false) {
    notify('');

    if (required && text === '') {
      touch(true);
    }

    const source =
      fromInput && text ? (props.normalizeDraft?.(text) ?? text) : text;

    const next = format.parse(source);
    setDraft({ text, value: next, format });
    props.onDraftChange?.(text);

    if (next === null && text !== '') {
      onValueChange(null, precisionError);
    } else {
      onValueChange(next);
    }
  }

  const invalidStoredText =
    value === null && props.error && raw === undefined
      ? props.invalidText
      : undefined;

  const blockCurrency =
    !!disabled || invalid || invalidStoredText !== undefined;

  function choose(code: string) {
    if (readOnly || blockCurrency) {
      return;
    }

    const request = currencyChangeRequest(value, currency, code);

    if (onCurrencyChangeRequest) {
      notify('');
      onCurrencyChangeRequest(request);
      return;
    }

    if (!request.exact) {
      notify(
        t(
          'Adjust the amount first. It cannot be represented exactly in {currency}.',
        ).replace('{currency}', code),
      );

      return;
    }

    notify('');
    setDraft(undefined);
    onCurrencyChange?.(code, request.rescaled);
  }

  let text: string;

  if (invalidStoredText !== undefined) {
    text = invalidStoredText;
  } else if ((focused && !readOnly) || invalid) {
    text = raw ?? (value === null ? '' : format.edit(value));
  } else if (value === null) {
    text = '';
  } else {
    const formatted = format.display(value);
    text = props.formatDisplay?.(formatted, value) ?? formatted;
  }

  const showCode = !text.includes(currency);

  const currencyPadding = () => {
    if (canChangeCurrency) {
      return 'pe-20';
    }

    if (showCode) {
      return 'pe-14';
    }

    return '';
  };

  function amountInput(floating: boolean) {
    return (
      <Input
        ref={input}
        id={props.id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={props.autoFocus}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        aria-invalid={!!(error && message)}
        aria-describedby={
          [props['aria-describedby'], message && errorId]
            .filter(Boolean)
            .join(' ') || undefined
        }
        className={'tabular-nums ' + (floating ? currencyPadding() : '')}
        placeholder={props.placeholder ?? format.edit(0)}
        value={text}
        onFocus={(e) => {
          focus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          focus(false);
          touch(true);

          if (!invalid) {
            setDraft(undefined);
          }

          props.onBlur?.(e);
        }}
        onInvalid={() => touch(true)}
        onChange={(e) => update(e.target.value, true)}
        onKeyDown={(e) => {
          props.onKeyDown?.(e);

          if (
            e.defaultPrevented ||
            readOnly ||
            e.nativeEvent.isComposing ||
            !['ArrowUp', 'ArrowDown'].includes(e.key)
          ) {
            return;
          }

          e.preventDefault();

          if (invalid || invalidStoredText !== undefined) {
            return;
          }

          const step = props.step ?? 1;

          const next =
            value === null
              ? (props.min ?? 0)
              : value + (e.key === 'ArrowUp' ? step : -step);

          if (
            Number.isSafeInteger(next) &&
            !validateAmount(next, props, format.display)
          ) {
            update(format.edit(next));
          }
        }}
      />
    );
  }

  function currencyControl(floating: boolean) {
    return canChangeCurrency ? (
      <CurrencyMenu
        floating={floating}
        matchCurrency={props.matchCurrency}
        renderCurrencyOption={props.renderCurrencyOption}
        triggerRender={props.currencyTriggerRender}
        getCurrencyDisabled={props.getCurrencyDisabled}
        value={value}
        currency={currency}
        label={label}
        locale={locale}
        currencies={props.currencies}
        translate={t}
        disabled={blockCurrency}
        choose={choose}
      />
    ) : (
      showCode && (
        <span
          className={
            'text-muted-foreground pointer-events-none flex items-center text-xs font-medium' +
            (floating ? ' absolute inset-y-0 end-3' : '')
          }
        >
          {currency}
        </span>
      )
    );
  }

  const defaults = (
    <div className="relative">
      {amountInput(true)}
      {currencyControl(true)}
    </div>
  );

  const control = props.renderControl?.(
    {
      input: amountInput(false),
      currency: currencyControl(false),
      focused,
      invalid: !!error,
    },
    defaults,
  );

  return (
    <div
      data-slot="money-input"
      className={'min-w-0 ' + (props.className ?? '')}
    >
      {control ?? defaults}
      {message && (
        <p
          data-slot="money-message"
          role="alert"
          id={errorId}
          className="text-destructive mt-1.5 text-xs"
        >
          {message}
        </p>
      )}
      {props.name && (
        <input
          type="hidden"
          disabled={disabled || !!error}
          name={props.name}
          value={value ?? ''}
        />
      )}
      {props.currencyName && (
        <input
          type="hidden"
          disabled={disabled || !!error}
          name={props.currencyName}
          value={currency}
        />
      )}
    </div>
  );
}
