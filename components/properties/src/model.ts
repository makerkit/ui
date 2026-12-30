import { moneyFormat } from '@kit/money-input/model';

import { isDay, isInstant } from './dates';
import { toMinorUnits, parseMoney } from './money';
import type {
  Kind,
  Policy,
  Properties,
  RuntimeField,
  Translate,
} from './types';
export * from './money';
export * from './dates';
export { defineProperties } from './types';
export type {
  Properties,
  PropertyDefinition,
  PropertyOption,
  Kind,
  Policy,
} from './types';

export function editable(field: Policy, creating = false) {
  return !(
    field.hidden ||
    field.locked ||
    field.disabled ||
    field.readOnly ||
    (field.fixedAfterCreate && !creating)
  );
}
export function empty(value: unknown) {
  return (
    value == null || value === '' || (Array.isArray(value) && !value.length)
  );
}
export function equalValue(
  type: Kind['type'] | 'custom',
  a: unknown,
  b: unknown,
) {
  if (a === b) {
    return true;
  }

  if (type === 'dateTime' && typeof a === 'string' && typeof b === 'string') {
    return Date.parse(a) === Date.parse(b);
  }

  if (
    (type === 'tags' || type === 'multiSelect') &&
    Array.isArray(a) &&
    Array.isArray(b)
  ) {
    const first = new Set(a);
    return first.size === new Set(b).size && b.every((v) => first.has(v));
  }

  return false;
}
export function entries<T extends object>(fields: Properties<T>) {
  return (
    Object.entries(fields) as Array<[keyof T & string, RuntimeField]>
  ).filter(([, field]) => field && !field.hidden);
}
export function propertyPatch<T extends object>(
  fields: Properties<T>,
  before: T,
  ...[after, creating = false]: [after: T, creating?: boolean]
): Partial<T> {
  return Object.fromEntries(
    entries(fields)
      .filter(
        ([key, field]) =>
          editable(field, creating) &&
          Object.hasOwn(after, key) &&
          !(
            field.equals?.(before[key], after[key]) ??
            equalValue(field.type, before[key], after[key])
          ),
      )
      .map(([key]) => [key, after[key]]),
  ) as Partial<T>;
}
export function webLink(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function validateProperty(
  field: (Kind | { type: 'custom' }) & Policy,
  value: unknown,
  original?: unknown,
) {
  if (empty(value)) {
    return field.required ? 'Required' : undefined;
  }

  switch (field.type) {
    case 'custom':
      return;
    case 'boolean':
      return typeof value === 'boolean' ? undefined : 'Choose yes or no';
    case 'currency':
    case 'number':
    case 'percentage':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return 'Enter a number';
      }

      if (
        field.type === 'currency' &&
        (field.units === 'minor'
          ? !Number.isSafeInteger(value)
          : parseMoney(String(value), field) === null)
      ) {
        return 'Check currency precision';
      }

      if (field.integer && !Number.isSafeInteger(value)) {
        return 'Enter a whole number';
      }

      if (field.min !== undefined && value < field.min) {
        return 'Below minimum of ' + formatProperty(field, field.min);
      }

      if (field.max !== undefined && value > field.max) {
        return 'Above maximum of ' + formatProperty(field, field.max);
      }

      return;
    case 'date':
    case 'dateTime':
      if (
        typeof value !== 'string' ||
        !(field.type === 'date' ? isDay(value) : isInstant(value))
      ) {
        return 'Enter a valid date';
      }

      if (field.min && Date.parse(value) < Date.parse(field.min)) {
        return 'Before minimum date';
      }

      if (field.max && Date.parse(value) > Date.parse(field.max)) {
        return 'After maximum date';
      }

      return;
    case 'status':
    case 'select':
    case 'tags':
    case 'multiSelect': {
      const ids = Array.isArray(value) ? value : [value];

      if (
        'maxSelections' in field &&
        field.maxSelections !== undefined &&
        ids.length > field.maxSelections
      ) {
        return 'Too many selections';
      }

      if (
        ids.some(
          (id) =>
            !(Array.isArray(original)
              ? original.includes(id)
              : original === id) &&
            !field.options.some((o) => o.value === id && !o.disabled),
        )
      ) {
        return 'Choose an available option';
      }

      return;
    }
    default: {
      if (typeof value !== 'string') {
        return 'Enter text';
      }

      if (field.required && !value.trim()) {
        return 'Required';
      }

      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return 'Enter a valid email';
      }

      if (field.type === 'url' && !webLink(value)) {
        return 'Enter an HTTP or HTTPS URL';
      }

      if (field.allowed && !field.allowed.includes(value)) {
        return 'Choose an allowed value';
      }

      const length = Array.from(value).length;

      if (field.minLength !== undefined && length < field.minLength) {
        return 'Use at least ' + field.minLength + ' characters';
      }

      if (field.maxLength !== undefined && length > field.maxLength) {
        return 'Use at most ' + field.maxLength + ' characters';
      }
    }
  }
}
export function formatProperty(
  field: (Kind | { type: 'custom' }) & {
    locale?: string;
    hidden?: boolean;
    translate?: Translate;
  },
  value: unknown,
): string | null {
  if (field.hidden || empty(value)) {
    return null;
  }

  const locale = field.locale ?? 'en';

  switch (field.type) {
    case 'currency': {
      if (
        typeof value !== 'number' ||
        validateProperty(
          {
            type: 'currency',
            currency: field.currency,
            units: field.units ?? 'major',
          },
          value,
        )
      ) {
        return String(value);
      }

      const minor =
        field.units === 'minor'
          ? value
          : toMinorUnits(String(value), field.currency);

      return minor === null
        ? String(value)
        : moneyFormat(field.currency, locale).display(minor);
    }
    case 'number':
    case 'percentage':
      if (typeof value === 'number') {
        return new Intl.NumberFormat(locale, {
          style: field.type === 'percentage' ? 'percent' : 'decimal',
          maximumFractionDigits: 12,
        }).format(field.type === 'percentage' ? value / 100 : value);
      }

      break;
    case 'date':
    case 'dateTime': {
      if (
        typeof value !== 'string' ||
        !(field.type === 'date' ? isDay(value) : isInstant(value))
      ) {
        break;
      }

      return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...(field.type === 'date'
          ? { timeZone: 'UTC' }
          : {
              timeZone: field.zone,
              hour: 'numeric',
              minute: '2-digit',
              second: '2-digit',
              timeZoneName: 'short',
            }),
      }).format(new Date(value));
    }
    case 'boolean':
      return value
        ? (field.yes ?? field.translate?.('Yes') ?? 'Yes')
        : (field.no ?? field.translate?.('No') ?? 'No');
    case 'status':
    case 'select':
    case 'tags':
    case 'multiSelect':
      return (Array.isArray(value) ? value : [value])
        .map(
          (id) =>
            field.options.find((o) => o.value === id)?.label ??
            field.translate?.('Unavailable') ??
            'Unavailable',
        )
        .join(', ');
  }

  return String(value);
}
