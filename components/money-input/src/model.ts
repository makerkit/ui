const supported = new Set(Intl.supportedValuesOf('currency'));

export function currencyDigits(currency: string) {
  if (!supported.has(currency)) {
    throw new RangeError('Unsupported currency: ' + currency);
  }

  return (
    new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

export function toMinorUnits(text: string, currency: string) {
  return parseDecimal(text, currencyDigits(currency));
}
function parseDecimal(text: string, digits: number) {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);

  if (!match) {
    return null;
  }

  const [, sign, whole, fraction = ''] = match;

  if (fraction.length > digits) {
    return null;
  }

  const minor = Number(sign! + whole! + fraction.padEnd(digits, '0'));
  return Number.isSafeInteger(minor) ? minor || 0 : null;
}
export function fromMinorUnits(minor: number, currency: string) {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError('Expected safe integer minor units');
  }

  const digits = currencyDigits(currency);
  const text = String(Math.abs(minor)).padStart(digits + 1, '0');

  return (
    (minor < 0 ? '-' : '') +
    (digits ? text.slice(0, -digits) + '.' + text.slice(-digits) : text)
  );
}

export function currencyChoices(
  locale = 'en',
  currencies: ReadonlyArray<string> = [...supported],
  ...[
    preferred = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD'],
    currencyDisplay = 'symbol',
  ]: [
    preferred?: ReadonlyArray<string>,
    currencyDisplay?: 'symbol' | 'narrowSymbol',
  ]
) {
  const names = new Intl.DisplayNames([locale], { type: 'currency' });
  const codes = new Set(currencies);

  return [...new Set([...preferred, ...codes])]
    .filter((code) => codes.has(code) && supported.has(code))
    .map((code) => {
      const symbol =
        new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: code,
          currencyDisplay,
        })
          .formatToParts(0)
          .find((p) => p.type === 'currency')?.value ?? code;

      return { code, name: names.of(code) ?? code, symbol };
    });
}

function integer(value: number) {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError('Expected safe integer minor units');
  }

  return BigInt(value);
}

// Split before formatting so large amounts and negative subunit values retain every digit.
export function moneyFormat(currency: string, locale = 'en-US') {
  const digits = currencyDigits(currency);
  const scale = BigInt(10 ** digits);
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const grouped = new Intl.NumberFormat(locale);

  const part = (kind: Intl.NumberFormatPartTypes) =>
    grouped.formatToParts(-123456.7).find((p) => p.type === kind)?.value;

  const decimal = part('decimal') ?? '.';
  // Some locales use a different decimal separator for money (e.g. fr-CH).
  const currencyParts = format.formatToParts(-1234567.89);

  const currencyDecimal =
    currencyParts.find((p) => p.type === 'decimal')?.value ?? decimal;

  const currencyGroup = currencyParts.find((p) => p.type === 'group')?.value;
  const trailingMinus = currencyParts.at(-1)?.type === 'minusSign';

  const group = part('group');
  const minus = part('minusSign') ?? '-';
  const symbols = Array.from({ length: 10 }, (_, i) => plain.format(i));
  const localize = (s: string) => s.replace(/\d/g, (d) => symbols[Number(d)]!);

  const ascii = (s: string) =>
    symbols.reduce((v, d, i) => v.replaceAll(d, String(i)), s);

  const symbol =
    format.formatToParts(0).find((p) => p.type === 'currency')?.value ??
    currency;

  const tokens = [currency, symbol].sort((a, b) => b.length - a.length);

  function ungroup(
    major: string,
    separator: string | undefined,
    formatter: Intl.NumberFormat,
  ) {
    if (!separator || !major.includes(separator)) {
      return;
    }

    const whole = major.replaceAll(separator, '');

    if (!/^\d+$/.test(whole)) {
      return;
    }

    const expected = formatter
      .formatToParts(BigInt(whole))
      .filter(({ type }) => type === 'integer' || type === 'group')
      .map(({ value }) => value)
      .join('');

    if (ascii(expected) === major) {
      return whole;
    }
  }

  function parts(value: number) {
    const amount = integer(Math.abs(value));

    return {
      whole: amount / scale,
      fraction: localize(String(amount % scale).padStart(digits, '0')),
    };
  }

  function display(value: number) {
    const { whole, fraction } = parts(value);
    let signed;

    if (value < 0) {
      if (whole === BigInt(0)) {
        signed = -0;
      } else {
        signed = -whole;
      }
    } else {
      signed = whole;
    }

    return format
      .formatToParts(signed)
      .map((p) => (p.type === 'fraction' ? fraction : p.value))
      .join('');
  }

  function edit(value: number) {
    const { whole, fraction } = parts(value);

    return (
      (value < 0 ? minus : '') +
      plain.format(whole) +
      (digits ? decimal + fraction : '')
    );
  }

  function parse(raw: string): number | null {
    if (raw.length > 128) {
      return null;
    }

    const clean = raw.replace(/[\u200e\u200f\u061c]/g, '').trim();
    let text = ascii(clean).replace(minus, '-');
    let sign = text.match(/^[+-]/)?.[0] ?? '';
    text = text.slice(sign.length);
    const suffix = trailingMinus && text.endsWith('-');

    if (suffix) {
      text = text.slice(0, -1);
    }

    let decorated = false;

    for (const token of tokens) {
      if (text.startsWith(token)) {
        text = text.slice(token.length).trimStart();
        // In the Netherlands and Switzerland the sign can follow the symbol.
        if (!sign && /^[+-]/.test(text)) {
          sign = text.charAt(0);
          text = text.slice(1);
        }
      } else if (text.endsWith(token)) {
        text = text.slice(0, -token.length).trimEnd();
      } else {
        continue;
      }

      decorated = true;
      break;
    }

    if (suffix) {
      if (sign || !decorated) {
        return null;
      }

      sign = '-';
    }

    const separator = decorated ? currencyDecimal : decimal;
    const [major = '', fraction = '', ...rest] = text.split(separator);

    if (
      rest.length ||
      (!major && !fraction) ||
      !/^\d*$/.test(fraction) ||
      fraction.length > digits ||
      (!fraction && text.includes(separator))
    ) {
      return null;
    }

    const whole = /^\d*$/.test(major)
      ? major
      : ((decorated ? ungroup(major, currencyGroup, format) : undefined) ??
        ungroup(major, group, grouped));

    if (whole === undefined) {
      return null;
    }

    return parseDecimal(
      sign + (whole || '0') + (fraction ? '.' + fraction : ''),
      digits,
    );
  }

  return { digits, symbol, display, edit, parse };
}

export function changeCurrency(value: number, from: string, to: string) {
  const scaled = integer(value) * BigInt(10 ** currencyDigits(to));
  const divisor = BigInt(10 ** currencyDigits(from));

  if (scaled % divisor) {
    return null;
  }

  const result = Number(scaled / divisor);
  return Number.isSafeInteger(result) ? result : null;
}

export type CurrencyChangeRequest = {
  from: string;
  to: string;
} & (
  | { value: null; rescaled: null; exact: true }
  | { value: number; rescaled: number; exact: true }
  | { value: number; rescaled: null; exact: false }
);

/** Never rounds. An empty amount stays empty and can change currency exactly. */
export function currencyChangeRequest(
  value: number | null,
  from: string,
  to: string,
): CurrencyChangeRequest {
  if (value === null) {
    return { from, to, value, rescaled: null, exact: true };
  }

  const rescaled = changeCurrency(value, from, to);

  if (rescaled === null) {
    return { from, to, value, rescaled, exact: false };
  }

  return { from, to, value, rescaled, exact: true };
}

export type MoneyTranslate = (label: string, count?: number) => string;

export interface MoneyLimits {
  min?: number;
  max?: number;
  step?: number;
  allowNegative?: boolean;
}
export function validateAmount(
  value: number,
  limits: MoneyLimits,
  ...[display, translate]: [
    display: (n: number) => string,
    translate?: MoneyTranslate,
  ]
) {
  function message(label: string, limit: number) {
    return (translate?.(label) || label).replace('{amount}', () =>
      display(limit),
    );
  }

  const { min, max, step = 1, allowNegative = false } = limits;

  if (
    !Number.isSafeInteger(step) ||
    step < 1 ||
    (min !== undefined && max !== undefined && min > max)
  ) {
    throw new RangeError('Invalid money limits');
  }

  const amount = integer(value);

  if (value < 0 && !allowNegative) {
    const label = 'Enter a non-negative amount.';
    return translate?.(label) || label;
  }

  if (min !== undefined && amount < integer(min)) {
    return message('Minimum amount is {amount}.', min);
  }

  if (max !== undefined && amount > integer(max)) {
    return message('Maximum amount is {amount}.', max);
  }

  if ((amount - integer(min ?? 0)) % integer(step)) {
    return message('Use increments of {amount}.', step);
  }

  return null;
}
