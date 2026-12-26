import { useId, useMemo, useRef, useState, useLayoutEffect } from "react";
import { Input } from "@kit/ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "@kit/ui/popover";
import {
  currencyChoices,
  changeCurrency,
  moneyFormat,
  validateAmount,
  type MoneyLimits,
} from "./model";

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

function CurrencyMenu({
  currency,
  currencies,
  locale,
  label,
  choose,
  disabled,
}: {
  currency: string;
  currencies: readonly string[] | undefined;
  locale: string;
  label: string;
  choose: (code: string) => void;
  disabled: boolean;
}) {
  const [open, toggle] = useState(false);
  const [search, query] = useState("");
  const [active, highlight] = useState(0);
  const list = useId();
  const options = useMemo(() => {
    if (!open) return [];
    return currencyChoices(
      locale,
      currencies,
      currencies ? [] : [currency, "USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF"],
      "narrowSymbol",
    );
  }, [currencies, currency, locale, open]);
  const matches = options.filter(({ code, name, symbol }) =>
    (code + " " + name + " " + symbol).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const current = matches[active];
  function select(code: string) {
    toggle(false);
    if (code !== currency) choose(code);
  }
  function move(index: number) {
    if (!matches.length) return;
    const next = (index + matches.length) % matches.length;
    highlight(next);
    document.getElementById(list + next)?.scrollIntoView({ block: "nearest" });
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        toggle(next);
        query("");
        highlight(0);
      }}
    >
      <PopoverTrigger
        type="button"
        disabled={disabled}
        aria-label={label + " currency, " + currency}
        className="absolute inset-y-1 end-1 flex items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring outline-hidden disabled:opacity-50"
      >
        {currency}
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-3.5 text-muted-foreground"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={label + " currency"}
        className="w-80 max-w-[calc(100vw-2rem)] gap-2"
      >
        <Input
          autoFocus
          role="combobox"
          aria-label="Search currencies"
          aria-autocomplete="list"
          aria-controls={list}
          aria-expanded
          aria-activedescendant={current ? list + active : undefined}
          placeholder="Search code, name or symbol"
          value={search}
          onChange={(e) => {
            query(e.target.value);
            highlight(0);
            document.getElementById(list)?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              move(active + (e.key === "ArrowDown" ? 1 : -1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (current) select(current.code);
            }
          }}
        />
        <div
          id={list}
          role="listbox"
          aria-label="Currencies"
          className="max-h-[min(15rem,40dvh)] overflow-auto"
        >
          {matches.map(({ code, name, symbol }, i) => (
            <div
              key={code}
              id={list + i}
              role="option"
              aria-selected={code === currency}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(code)}
              onPointerMove={() => highlight(i)}
              className={
                "flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm " +
                (i === active ? "bg-muted" : "")
              }
            >
              <span className="w-10 shrink-0 font-medium">{code}</span>
              <span className="min-w-0 flex-1 truncate text-foreground/80">{name}</span>
              <span className="text-xs">{symbol}</span>
              {currency === code && (
                <svg
                  aria-hidden="true"
                  className="size-4"
                  viewBox="0 0 16 16"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                >
                  <path d="m3 8 3 3 7-7" />
                </svg>
              )}
            </div>
          ))}
        </div>
        {!current && (
          <p role="status" className="p-2 text-sm text-muted-foreground">
            No currencies found
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function MoneyInput(props: MoneyInputProps) {
  const {
    value,
    currency,
    locale = "en-US",
    label,
    onValueChange,
    onCurrencyChange,
    disabled,
    readOnly,
    required,
  } = props;
  const format = useMemo(() => moneyFormat(currency, locale), [currency, locale]);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [focused, focus] = useState(false);
  const [draft, setDraft] = useState<{
    value: number | null;
    text: string;
    format: typeof format;
  }>();
  const [notice, notify] = useState("");
  const [touched, touch] = useState(false);
  const raw = draft?.format === format && draft.value === value ? draft.text : undefined;
  if (draft && raw === undefined) setDraft(undefined);
  const invalid = raw !== undefined && raw !== "" && format.parse(raw) === null;
  const precisionError = format.digits
    ? "Enter a valid " + currency + " amount with up to " + format.digits + " decimal places."
    : "Enter a whole amount in " + currency + ".";
  const error =
    props.error ||
    (invalid
      ? precisionError
      : value === null
        ? required
          ? "Enter an amount."
          : null
        : validateAmount(value, props, format.display));
  const message = props.error || ((touched || (!focused && invalid)) && error ? error : notice);
  useLayoutEffect(() => {
    input.current?.setCustomValidity(error ?? "");
  }, [error]);
  useLayoutEffect(() => {
    if (focused && !readOnly) input.current?.select();
  }, [focused, readOnly]);
  function update(text: string) {
    notify("");
    if (required && text === "") touch(true);
    const next = format.parse(text);
    setDraft({ text, value: next, format });
    if (next === null && text !== "") onValueChange(null, precisionError);
    else onValueChange(next);
  }
  function choose(code: string) {
    const next = value === null ? null : changeCurrency(value, currency, code);
    if (value !== null && next === null) {
      notify("Adjust the amount first. It cannot be represented exactly in " + code + ".");
      return;
    }
    notify("");
    setDraft(undefined);
    onCurrencyChange?.(code, next);
  }
  const text =
    value === null && props.error && props.invalidText !== undefined && raw === undefined
      ? props.invalidText
      : (focused && !readOnly) || invalid
        ? (raw ?? (value === null ? "" : format.edit(value)))
        : value === null
          ? ""
          : format.display(value);
  const showCode = !text.includes(currency);
  return (
    <div className={"min-w-0 " + (props.className ?? "")}>
      <div className="relative">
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
            [props["aria-describedby"], message && errorId].filter(Boolean).join(" ") || undefined
          }
          className={
            "tabular-nums " + (onCurrencyChange && !readOnly ? "pe-20" : showCode ? "pe-14" : "")
          }
          placeholder={props.placeholder ?? format.edit(0)}
          value={text}
          onFocus={() => focus(true)}
          onBlur={() => {
            focus(false);
            touch(true);
            if (!invalid) setDraft(undefined);
          }}
          onInvalid={() => touch(true)}
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => {
            if (readOnly || e.nativeEvent.isComposing || !["ArrowUp", "ArrowDown"].includes(e.key))
              return;
            e.preventDefault();
            const step = props.step ?? 1;
            const next =
              value === null ? (props.min ?? 0) : value + (e.key === "ArrowUp" ? step : -step);
            if (Number.isSafeInteger(next) && !validateAmount(next, props, format.display))
              update(format.edit(next));
          }}
        />
        {onCurrencyChange && !readOnly ? (
          <CurrencyMenu
            currency={currency}
            label={label}
            locale={locale}
            currencies={props.currencies}
            disabled={!!disabled || invalid}
            choose={choose}
          />
        ) : (
          showCode && (
            <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs font-medium text-muted-foreground">
              {currency}
            </span>
          )
        )}
      </div>
      {message && (
        <p role="alert" id={errorId} className="mt-1.5 text-xs text-destructive">
          {message}
        </p>
      )}
      {props.name && (
        <input type="hidden" disabled={disabled || !!error} name={props.name} value={value ?? ""} />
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
