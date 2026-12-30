import { currencyChoices, toMinorUnits } from '@kit/money-input/model';

import type { Money } from './types';
export {
  currencyDigits,
  fromMinorUnits,
  toMinorUnits,
} from '@kit/money-input/model';
export function parseMoney(text: string, { currency, units }: Money) {
  const minor = toMinorUnits(text, currency);

  if (minor === null || units === 'minor') {
    return minor;
  }

  const major = Number(text);
  return toMinorUnits(String(major), currency) === minor ? major : null;
}

export function currencyOptions(
  locale = 'en',
  currencies?: ReadonlyArray<string>,
  preferred?: ReadonlyArray<string>,
) {
  return currencyChoices(locale, currencies, preferred).map(
    ({ code, name, symbol }) => ({
      value: code,
      label: code + ' · ' + name,
      description: symbol,
    }),
  );
}
