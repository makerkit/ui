// Values formatted from their declared type, for list cells and record
// fields alike: the locale comes from the loader, dates are shown in UTC
// (a date-time field's in its zone), money kept in minor units as units.

import { tableDate } from './date-value';

export type ValueFormat =
  | { type: 'text' }
  | { type: 'number'; options?: Intl.NumberFormatOptions }
  // `minorDigits`: the value is in minor units (cents), shown as units
  | { type: 'currency'; currency: string; minorDigits?: number }
  | { type: 'date'; time?: boolean; zone?: string }
  | { type: 'boolean' };

export type ValueFormatLabels = { yes: string; no: string };

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

export function numberFormat(
  locale: string,
  options?: Intl.NumberFormatOptions,
) {
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let format = numberFormats.get(key);

  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, format);
  }

  return format;
}

export function dateFormat(locale: string, time = true, zone = 'UTC') {
  const key = `${locale}|${time}|${zone}`;
  let format = dateFormats.get(key);

  if (!format) {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: zone,
    };

    if (time) {
      Object.assign(options, {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      });
    }

    format = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, format);
  }

  return format;
}

function numberOptionsOf(format: ValueFormat) {
  if (format.type === 'currency') {
    return { style: 'currency', currency: format.currency } as const;
  }

  return format.type === 'number' ? format.options : undefined;
}

// a value with no better format: JSON for objects, never "[object Object]"
export function asText(value: unknown) {
  if (value == null) {
    return null;
  }

  if (typeof value === 'string') {
    return value;
  }

  return typeof value === 'bigint' ? value.toString() : JSON.stringify(value);
}

function asDate(value: unknown) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  return typeof value === 'string' ? tableDate(value) : null;
}

/**
 * A value as text for its format; null when there is none (null, undefined
 * or ''). A value that doesn't fit its format is shown as it is.
 */
export function formatValue({
  value,
  format,
  locale = 'en',
  labels,
}: {
  value: unknown;
  format: ValueFormat;
  locale?: string;
  labels?: ValueFormatLabels;
}): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  switch (format.type) {
    case 'number':
    case 'currency': {
      const digits = format.type === 'currency' ? (format.minorDigits ?? 0) : 0;

      if (typeof value === 'number' && !Number.isFinite(value)) {
        return String(value);
      }

      const formatter = numberFormat(locale, numberOptionsOf(format));

      if (!digits && (typeof value === 'number' || typeof value === 'bigint')) {
        return formatter.format(value);
      }

      if (
        typeof value !== 'string' &&
        typeof value !== 'number' &&
        typeof value !== 'bigint'
      ) {
        return asText(value);
      }

      const text = String(value);

      if (
        !/^-?\d+(?:\.\d+)?$/.test(text) ||
        digits < 0 ||
        digits > 20 ||
        !Number.isInteger(digits)
      ) {
        return text;
      }

      if (digits && text.includes('.')) {
        return text;
      }

      const padded = text.replace(/^-/, '').padStart(digits + 1, '0');

      const decimal = digits
        ? (text.startsWith('-') ? '-' : '') +
          padded.slice(0, -digits) +
          '.' +
          padded.slice(-digits)
        : text;
      // Modern Intl accepts decimal strings without a lossy Number conversion.
      return (formatter.format as unknown as (input: string) => string)(
        decimal,
      );
    }
    case 'date': {
      const date = asDate(value);

      return date
        ? dateFormat(
            locale,
            typeof value === 'string' && value.length === 10
              ? false
              : (format.time ?? true),
            typeof value === 'string' && value.length === 10
              ? 'UTC'
              : format.zone,
          ).format(date)
        : asText(value);
    }
    case 'boolean':
      if (typeof value !== 'boolean' || !labels) {
        return asText(value);
      }

      return value ? labels.yes : labels.no;
    case 'text':
      return asText(value);
  }
}
