export type Option = {
  id: string;
  label: string;
  aliases?: ReadonlyArray<string>;
  restricted?: boolean;
};
export type Value = string | number | boolean | ReadonlyArray<string> | null;
export type Transform =
  | 'trim'
  | 'lower'
  | 'upper'
  | 'emptyToNull'
  | { use: string };
export type Transformations = Readonly<
  Record<string, (text: string, row: ReadonlyArray<string>) => string>
>;
export type ImportField = {
  label: string;
  description?: string;
  example?: string;
  aliases?: ReadonlyArray<string>;
  restricted?: boolean;
  required?: boolean;
  default?: string;
  transforms?: ReadonlyArray<Transform>;
  validate?: (value: Value) => string | undefined;
  format?: (value: Value) => string;
} & (
  | {
      type:
        | 'text'
        | 'multiline'
        | 'email'
        | 'phone'
        | 'url'
        | 'relation'
        | 'dateTime';
    }
  | { type: 'custom'; parse: (input: string) => Value }
  | { type: 'date'; formatIn?: 'DMY' | 'MDY' | 'ISO' }
  | {
      type: 'select' | 'multiSelect';
      options: ReadonlyArray<Option>;
      separator?: string;
    }
  | { type: 'boolean'; yes?: ReadonlyArray<string>; no?: ReadonlyArray<string> }
  | ((
      | { type: 'number' | 'integer' | 'percentage' }
      | { type: 'currency'; currency: string; digits: number }
    ) & { decimal?: '.' | ',' })
);
export type Fields = Readonly<Record<string, ImportField>>;
export function defineImportFields<const F extends Fields>(fields: F): F {
  if (Object.keys(fields).some((id) => !id)) {
    throw Error('Field IDs cannot be empty');
  }

  return fields;
}
type Output<T> = T extends {
  type: 'currency' | 'number' | 'integer' | 'percentage';
}
  ? number
  : T extends { type: 'boolean' }
    ? boolean
    : T extends { type: 'multiSelect'; options: ReadonlyArray<Option> }
      ? Array<T['options'][number]['id']>
      : T extends { type: 'select'; options: ReadonlyArray<Option> }
        ? T['options'][number]['id']
        : T extends { parse: (s: string) => infer V }
          ? V
          : string;
export type ImportValues<F extends Fields> = {
  [K in keyof F as F[K] extends { restricted: true } ? never : K]:
    | Output<F[K]>
    | (F[K] extends { required: true } ? never : null);
};
export type Mapping = ReadonlyArray<string | null>; // "" unresolved, null deliberately ignored
export type Column = { header: string; samples?: ReadonlyArray<string> };
export type Distinct = { source: string; count?: number; suggestion?: string };
export type ValueMapping = Readonly<Record<string, string | null>>;
export const availableFields = (fields: Fields) =>
  Object.entries(fields).filter(([, f]) => !f.restricted);
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
export function matchOption(source: string, options: ReadonlyArray<Option>) {
  if (!source.trim()) {
    return '';
  }

  const matches = options.filter(
    (o) =>
      !o.restricted &&
      [o.id, o.label, ...(o.aliases ?? [])].some(
        (s) => normalize(s) === normalize(source),
      ),
  );

  return matches.length === 1 ? matches[0]!.id : '';
}
export function suggestColumns(
  columns: ReadonlyArray<Column>,
  fields: Fields,
): Mapping {
  const options = availableFields(fields).map(([id, f]) => ({
    id,
    label: f.label,
    aliases: f.aliases ?? [],
  }));

  return columns.map((c) => matchOption(c.header, options));
}
export function checkMapping(mapping: Mapping, fields: Fields) {
  const allowed = new Map(availableFields(fields));

  const used = new Set<string>(),
    duplicates = new Set<string>();

  let unresolved = 0;

  for (const id of mapping) {
    if (id === null) {
      continue;
    }

    if (!allowed.has(id)) {
      unresolved++;
    } else if (used.has(id)) {
      duplicates.add(id);
    } else {
      used.add(id);
    }
  }

  const missing = [...allowed]
    .filter(([id, f]) => f.required && f.default === undefined && !used.has(id))
    .map(([id]) => id);

  return {
    missing,
    duplicates,
    unresolved,
    valid: !missing.length && !duplicates.size && !unresolved,
  };
}
export function mappedValue(mapping: ValueMapping | undefined, key: string) {
  return mapping && Object.hasOwn(mapping, key) ? mapping[key] : undefined;
}
function numberValue(
  text: string,
  field: Extract<
    ImportField,
    { type: 'currency' | 'integer' | 'number' | 'percentage' }
  >,
) {
  const s = field.type === 'percentage' ? text.replace(/%$/, '') : text;

  if (!(field.decimal === ',' ? /^-?\d+(,\d+)?$/ : /^-?\d+(\.\d+)?$/).test(s)) {
    throw Error('Use the declared decimal separator without grouping');
  }

  const [whole, part = ''] = s.replace(',', '.').split('.');

  if (field.type === 'currency') {
    if (
      !Number.isInteger(field.digits) ||
      field.digits < 0 ||
      field.digits > 12 ||
      part.length > field.digits
    ) {
      throw Error('Check currency precision');
    }

    const units = Number(whole + part.padEnd(field.digits, '0'));

    if (!Number.isSafeInteger(units)) {
      throw Error('Amount out of range');
    }

    return units;
  }

  const result = Number(s.replace(',', '.'));

  if (
    (field.type === 'integer' && part) ||
    !Number.isFinite(result) ||
    Math.abs(result) > Number.MAX_SAFE_INTEGER ||
    (part && (whole + part).replace(/^-?0*/, '').length > 15) ||
    (result === 0 && /[1-9]/.test(s))
  ) {
    throw Error('Check number and precision');
  }

  return result;
}

function converted(
  field: ImportField,
  text: string,
  map?: ValueMapping,
): Value {
  switch (field.type) {
    case 'custom':
      return field.parse(text);
    case 'currency':
    case 'number':
    case 'integer':
    case 'percentage':
      return numberValue(text, field);
    case 'email':
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text)) {
        throw Error('Enter a valid email address');
      }

      break;
    case 'url':
      if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) {
        throw Error('Use an HTTP or HTTPS address');
      }

      break;
    case 'boolean': {
      const key = mappedValue(map, text) ?? text;

      const yes = (field.yes ?? ['true']).includes(key),
        no = (field.no ?? ['false']).includes(key);

      if (yes === no) {
        throw Error('Choose a boolean value');
      }

      return yes;
    }
    case 'multiSelect':
    case 'select': {
      const keys =
        field.type === 'select' ? [text] : text.split(field.separator ?? '|');

      const ids = keys.flatMap((key) => {
        const choice = mappedValue(map, key);

        if (choice === null) {
          return [];
        }

        const id = choice ?? matchOption(key, field.options);

        if (!id || !field.options.some((o) => !o.restricted && o.id === id)) {
          throw Error('Choose an available option');
        }

        return [id];
      });

      if (field.type === 'select') {
        return ids[0] ?? null;
      }

      return ids.length ? ids : null;
    }
    case 'date':
    case 'dateTime': {
      let iso = text;

      if (field.type === 'date' && field.formatIn && field.formatIn !== 'ISO') {
        if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
          throw Error('Use the declared date format');
        }

        const [a, b, y] = text.split('/');
        iso = y + '-' + (field.formatIn === 'DMY' ? b + '-' + a : a + '-' + b);
      }

      const day = iso.slice(0, 10);

      if (
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0, 10) !== day
      ) {
        throw Error('Check the calendar date');
      }

      if (field.type === 'dateTime') {
        if (
          !/^T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.test(
            iso.slice(10),
          ) ||
          !Number.isFinite(Date.parse(iso))
        ) {
          throw Error('Include a valid time and UTC offset');
        }
      } else if (day !== iso) {
        throw Error('Use a date without a time');
      }

      return iso;
    }
  }

  return text;
}
export function transformValue(
  field: ImportField,
  source: string | undefined,
  ...[row = [], registry = {}, map]: [
    row?: ReadonlyArray<string>,
    registry?: Transformations,
    map?: ValueMapping,
  ]
): Value {
  if (field.restricted) {
    throw Error('Field unavailable');
  }

  let text = source ?? '';

  for (const op of field.transforms ?? []) {
    if (typeof op === 'object') {
      if (!Object.hasOwn(registry, op.use)) {
        throw Error('Unknown transformation');
      }

      text = registry[op.use]!(text, row);
    } else if (op === 'trim') {
      text = text.trim();
    } else if (op === 'lower') {
      text = text.toLowerCase();
    } else if (op === 'upper') {
      text = text.toUpperCase();
    } else if (!text) {
      break;
    }
  }

  if (text === '') {
    text = field.default ?? '';
  }

  const value =
    text === '' || (field.type === 'boolean' && mappedValue(map, text) === null)
      ? null
      : converted(field, text, map);

  if (value === null && field.required) {
    throw Error('A value is required');
  }

  const message = field.validate?.(value);

  if (message) {
    throw Error(message);
  }

  return value;
}

/** Presentation only. Preserve source identifiers and storage units in the model. */
export function formatImportValue(
  field: ImportField,
  value: Value,
  locale?: string,
): string {
  if (field.restricted) {
    return '—';
  }

  if (field.format) {
    return field.format(value);
  }

  if (value === null || value === '') {
    return '—';
  }

  if (field.type === 'currency' && typeof value === 'number') {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: field.currency,
      minimumFractionDigits: field.digits,
      maximumFractionDigits: field.digits,
    }).format(value / 10 ** field.digits);
  }

  if (field.type === 'select' || field.type === 'multiSelect') {
    const values = Array.isArray(value) ? value : [value];

    return values
      .map(
        (id) =>
          field.options.find((o) => !o.restricted && o.id === id)?.label ?? '—',
      )
      .join(', ');
  }

  if (typeof value === 'number') {
    return (
      value.toLocaleString(locale, { maximumFractionDigits: 20 }) +
      (field.type === 'percentage' ? '%' : '')
    );
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  return typeof value === 'string' ? value : value.join(', ');
}
