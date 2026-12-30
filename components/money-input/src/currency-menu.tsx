import { useId, useMemo, useState } from 'react';

import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import {
  currencyChoices,
  currencyChangeRequest,
  type MoneyTranslate,
} from './model';
import type { MoneyInputProps } from './money-input';

export function CurrencyMenu({
  floating,
  matchCurrency,
  renderCurrencyOption,
  triggerRender,
  getCurrencyDisabled,
  value,
  currency,
  currencies,
  locale,
  label,
  choose,
  translate: t,
  disabled,
}: {
  floating: boolean;
  matchCurrency: MoneyInputProps['matchCurrency'];
  renderCurrencyOption: MoneyInputProps['renderCurrencyOption'];
  triggerRender: MoneyInputProps['currencyTriggerRender'];
  getCurrencyDisabled: MoneyInputProps['getCurrencyDisabled'];
  value: number | null;
  currency: string;
  currencies: ReadonlyArray<string> | undefined;
  locale: string;
  label: string;
  choose: (code: string) => void;
  translate: MoneyTranslate;
  disabled: boolean;
}) {
  const [open, toggle] = useState(false);
  const [search, query] = useState('');
  const [active, highlight] = useState(0);
  const list = useId();

  const options = useMemo(() => {
    if (!open) {
      return [];
    }

    return currencyChoices(
      locale,
      currencies,
      currencies
        ? []
        : [currency, 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CHF'],
      'narrowSymbol',
    );
  }, [currencies, currency, locale, open]);

  const choices = useMemo(
    () =>
      options.map((option) => ({
        ...option,
        reason: getCurrencyDisabled?.(
          currencyChangeRequest(value, currency, option.code),
        ),
      })),
    [options, getCurrencyDisabled, value, currency],
  );

  const queryText = search.trim();

  const matches = choices.filter((choice) => {
    if (!queryText) {
      return true;
    }

    const { code, name, symbol } = choice;

    const standard = (code + ' ' + name + ' ' + symbol)
      .toLowerCase()
      .includes(queryText.toLowerCase());

    return matchCurrency?.(choice, queryText, standard) ?? standard;
  });

  const enabled = matches.flatMap(({ reason }, i) => (reason ? [] : [i]));
  const index = enabled.includes(active) ? active : (enabled[0] ?? -1);
  const current = matches[index];

  function content(
    { code, name, symbol, reason }: (typeof choices)[number],
    i: number,
  ) {
    const defaults = (
      <>
        <span className="w-10 shrink-0 font-medium">{code}</span>
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className="text-xs">{symbol}</span>
      </>
    );

    const custom = renderCurrencyOption?.(
      {
        code,
        name,
        symbol,
        active: i === index,
        selected: currency === code,
        disabledReason: reason,
      },
      defaults,
    );

    if (custom === null || custom === false) {
      return (
        <span className="sr-only">
          {code} {name}
        </span>
      );
    }

    return custom === undefined ? defaults : custom;
  }

  function select({ code, reason }: (typeof matches)[number]) {
    if (disabled || reason) {
      return;
    }

    toggle(false);

    if (code !== currency) {
      choose(code);
    }
  }

  function move(direction: number) {
    if (!enabled.length) {
      return;
    }

    const next =
      enabled[
        (enabled.indexOf(index) + direction + enabled.length) % enabled.length
      ]!;

    highlight(next);
    document.getElementById(list + next)?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        toggle(next);
        query('');
        highlight(0);
      }}
    >
      <PopoverTrigger
        {...(triggerRender && { render: triggerRender })}
        type="button"
        disabled={disabled}
        aria-label={t('{label} currency, {currency}')
          .replace('{currency}', currency)
          .replace('{label}', () => label)}
        data-slot="money-currency-trigger"
        className={
          'hover:bg-muted focus-visible:ring-ring flex items-center gap-1 rounded-md px-2 text-xs font-medium outline-hidden focus-visible:ring-2 disabled:opacity-50' +
          (floating ? ' absolute inset-y-1 end-1' : '')
        }
      >
        {currency}
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="text-muted-foreground size-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t('{label} currency').replace('{label}', () => label)}
        className="w-80 max-w-[calc(100vw-2rem)] gap-2"
      >
        <Input
          autoFocus
          role="combobox"
          aria-label={t('Search currencies')}
          aria-autocomplete="list"
          aria-controls={list}
          aria-expanded
          aria-activedescendant={current ? list + index : undefined}
          placeholder={t('Search code, name or symbol')}
          value={search}
          onChange={(e) => {
            query(e.target.value);
            highlight(0);
            document.getElementById(list)?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.defaultPrevented || e.nativeEvent.isComposing) {
              return;
            }

            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              move(e.key === 'ArrowDown' ? 1 : -1);
            } else if (e.key === 'Enter') {
              e.preventDefault();

              if (current) {
                select(current);
              }
            }
          }}
        />
        <div
          id={list}
          role="listbox"
          aria-label={t('Currencies')}
          data-slot="money-currencies"
          className="max-h-[min(15rem,40dvh)] overflow-auto"
        >
          {matches.map((choice, i) => {
            const { code, reason } = choice;

            return (
              <div
                key={code}
                data-slot="money-currency-option"
                data-active={i === index}
                id={list + i}
                role="option"
                aria-selected={code === currency}
                aria-disabled={!!reason}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(choice)}
                onPointerMove={() => {
                  if (!reason) {
                    highlight(i);
                  }
                }}
                className={
                  'aria-disabled:text-muted-foreground flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm aria-disabled:cursor-not-allowed ' +
                  (i === index ? 'bg-muted' : '')
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-2">
                    {content(choice, i)}
                  </span>
                  {reason && <span className="block text-xs">{reason}</span>}
                </span>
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
            );
          })}
        </div>
        {!matches.length && (
          <p role="status" className="text-muted-foreground p-2 text-sm">
            {t('No currencies found')}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
