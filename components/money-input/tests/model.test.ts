import { it, expect } from 'vite-plus/test';

import {
  changeCurrency,
  currencyChangeRequest,
  currencyDigits,
  moneyFormat,
  validateAmount,
} from '../src/model';
it('round trips exact minor units through localized display and editing', () => {
  for (const [code, locale] of [
    ['USD', 'en-US'],
    ['EUR', 'de-DE'],
    ['JPY', 'ja-JP'],
    ['KWD', 'ar-KW'],
    ['INR', 'en-IN'],
    ['EUR', 'fr-FR'],
    ['SEK', 'sv-SE'],
    ['CHF', 'fr-CH'],
    ['CHF', 'de-CH'],
    ['EUR', 'nl-NL'],
    ['EUR', 'de-AT'],
    ['EUR', 'en-CH'],
    ['USD', 'ml'],
    ['USD', 'mr'],
    ['USD', 'or'],
    ['USD', 'fy'],
    ['EGP', 'wo'],
  ] as const) {
    const f = moneyFormat(code, locale);

    for (const n of [
      0,
      1,
      -1,
      123456789,
      -123456789,
      Number.MAX_SAFE_INTEGER,
      Number.MIN_SAFE_INTEGER,
    ]) {
      expect(f.parse(f.display(n)), f.display(n)).toBe(n);
      expect(f.parse(f.edit(n))).toBe(n);
    }
  }
});

it('rejects malformed grouping, excessive precision, unsafe values and foreign symbols', () => {
  const usd = moneyFormat('USD');

  for (const s of [
    '',
    '-',
    '.',
    '1e3',
    '1,2',
    '1.999',
    '1.2.3',
    '90071992547409.92',
    '€3',
    '1,2345',
    '0x10',
    '-$-1',
  ])
    expect(usd.parse(s)).toBeNull();

  expect(usd.parse('.05')).toBe(5);
  expect(moneyFormat('USD', 'fy').parse('-US$ 0,01-')).toBeNull();
  expect(moneyFormat('USD', 'fy').parse('1-')).toBeNull();
  expect(moneyFormat('EUR', 'de-AT').parse('1.2.345,00 €')).toBeNull();
  expect(usd.parse('$1,230.50')).toBe(123050);
  expect(moneyFormat('EUR', 'de-DE').parse('12.500,05 €')).toBe(1250005);
  expect(moneyFormat('JPY').parse('3.1')).toBeNull();
  expect(moneyFormat('KWD').parse('3.001')).toBe(3001);
  expect(() => currencyDigits('XYZ')).toThrow();
  expect(() => usd.display(1.5)).toThrow();
});

it('changes scale without conversion or rounding', () => {
  expect(changeCurrency(12300, 'USD', 'JPY')).toBe(123);
  expect(changeCurrency(12301, 'USD', 'JPY')).toBeNull();
  expect(changeCurrency(-1, 'JPY', 'KWD')).toBe(-1000);
  expect(changeCurrency(Number.MAX_SAFE_INTEGER, 'JPY', 'USD')).toBeNull();
});

it('validates bounds and exact steps from the minimum', () => {
  const limits = { min: 5, max: 105, step: 10 };
  expect(validateAmount(15, limits, String)).toBeNull();

  for (const n of [0, 10, 110, -5])
    expect(validateAmount(n, limits, String)).toBeTruthy();

  expect(validateAmount(-5, { allowNegative: true }, String)).toBeNull();
  expect(() => validateAmount(1, { step: 0 }, String)).toThrow();
});

it('preserves the original amount and distinguishes precision loss from an empty value', () => {
  expect(currencyChangeRequest(1234, 'USD', 'JPY')).toEqual({
    from: 'USD',
    to: 'JPY',
    value: 1234,
    rescaled: null,
    exact: false,
  });

  expect(currencyChangeRequest(null, 'USD', 'JPY')).toMatchObject({
    value: null,
    rescaled: null,
    exact: true,
  });

  expect(currencyChangeRequest(0, 'USD', 'JPY')).toMatchObject({
    value: 0,
    rescaled: 0,
    exact: true,
  });

  expect(currencyChangeRequest(-17, 'JPY', 'USD')).toMatchObject({
    value: -17,
    rescaled: -1700,
    exact: true,
  });

  expect(
    currencyChangeRequest(Number.MAX_SAFE_INTEGER, 'JPY', 'USD'),
  ).toMatchObject({ rescaled: null, exact: false });
});

it('translates validation messages without letting blank translations disable constraints', () => {
  expect(
    validateAmount(1, { min: 5 }, String, () => 'Au moins {amount}.'),
  ).toBe('Au moins 5.');

  expect(validateAmount(-1, {}, String, () => '')).toBe(
    'Enter a non-negative amount.',
  );
});
