import { instantTime, isDay, presets, type Preset } from './dates';
const empty = ['empty', 'notEmpty', 'isNull', 'notNull'] as const;

const numeric = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  ...empty,
] as const;

const choice = ['eq', 'neq', 'in', 'notIn', ...empty] as const;
const many = ['any', 'all', 'none', ...empty] as const;
const date = ['during', 'on', 'before', 'after', 'between', ...empty] as const;

const instants = [
  'atInstant',
  'beforeInstant',
  'afterInstant',
  'betweenInstants',
] as const;
export const operators = {
  text: [
    'contains',
    'notContains',
    'eq',
    'neq',
    'startsWith',
    'endsWith',
    ...empty,
  ],
  number: numeric,
  currency: numeric,
  percentage: numeric,
  boolean: ['true', 'false', 'isNull', 'notNull'],
  select: choice,
  status: choice,
  user: choice,
  relation: choice,
  multi: many,
  tags: many,
  date,
  dateTime: [...date, ...instants],
  json: ['hasKey', 'containsText', ...empty],
} as const;
export type Kind = keyof typeof operators;
export type Operator<K extends Kind = Kind> = (typeof operators)[K][number];
export function isInstantOperator(
  op: Operator,
): op is (typeof instants)[number] {
  return instants.some((instant) => op === instant);
}
export const operatorLabels: Record<Operator, string> = {
  contains: 'contains',
  notContains: 'does not contain',
  eq: 'is',
  neq: 'is not',
  startsWith: 'starts with',
  endsWith: 'ends with',
  empty: 'is empty',
  notEmpty: 'is not empty',
  isNull: 'is unset',
  notNull: 'is set',
  gt: 'greater than',
  gte: 'at least',
  lt: 'less than',
  lte: 'at most',
  between: 'between',
  in: 'is any of',
  notIn: 'is none of',
  any: 'contains any',
  all: 'contains all',
  none: 'contains none',
  during: 'during',
  on: 'on',
  before: 'before',
  after: 'after',
  atInstant: 'at exact time',
  beforeInstant: 'before time',
  afterInstant: 'after time',
  betweenInstants: 'between times',
  true: 'is true',
  false: 'is false',
  hasKey: 'has key',
  containsText: 'contains text',
};
export function arity(op: Operator) {
  if (
    ['true', 'false', 'isNull', 'notNull', 'empty', 'notEmpty'].includes(op)
  ) {
    return 'none';
  }

  if (op === 'between' || op === 'betweenInstants') {
    return 'two';
  }

  if (['any', 'all', 'none', 'in', 'notIn'].includes(op)) {
    return 'many';
  }

  return 'one';
}
export interface Option {
  value: string;
  label: string;
  disabled?: string;
}
export type LoadOptions = (request: {
  search: string;
  page: number;
  signal: AbortSignal;
}) => Promise<{ options: Array<Option>; more?: boolean }>;
export interface Condition {
  field: string;
  operator: Operator;
  values: Array<string>;
}
export interface Group {
  match: 'all' | 'any';
  rules: Array<Condition | Group>;
}
export interface Query {
  version: 1;
  search: string;
  scope: string;
  where: Group;
  sort: Array<{ id: string; desc: boolean }>;
}
export function emptyQuery(scope = ''): Query {
  return {
    version: 1,
    search: '',
    scope,
    where: { match: 'all', rules: [] },
    sort: [],
  };
}
export interface Limits {
  depth?: number;
  conditions?: number;
  sortKeys?: ReadonlyArray<string>;
  flat?: boolean;
}
export interface Schema {
  id: string;
  label: string;
  type: Kind;
  operators?: ReadonlyArray<Operator>;
  options?: ReadonlyArray<Option>;
  disabled?: string;
  group?: string;
  frequent?: boolean;
  zone?: string;
  presets?: Record<string, Preset>;
  format?: (value: string) => string;
  loadOptions?: LoadOptions;
  resolve?: (
    values: Array<string>,
    signal: AbortSignal,
  ) => Promise<Array<Option>>;
  validate?: (condition: Condition) => string | undefined;
}
export type Field<T> = Omit<Schema, 'type' | 'operators' | 'id'> &
  (
    | { id: Extract<keyof T, string>; get?: (row: T) => unknown }
    | { id: string; get: (row: T) => unknown }
  ) & { test?: (value: unknown, condition: Condition) => boolean } & {
    [K in Kind]: { type: K; operators?: ReadonlyArray<Operator<K>> };
  }[Kind];
export function allowed(field: Schema): ReadonlyArray<Operator> {
  // Existing backends may implement only civil-day operations.
  return (
    field.operators ??
    (field.type === 'dateTime' ? date : operators[field.type])
  );
}
export function defineFilters<T>(fields: ReadonlyArray<Field<T>>) {
  const ids = new Set<string>();

  for (const field of fields) {
    if (
      ids.has(field.id) ||
      !field.label.trim() ||
      !/^([a-zA-Z][\w-]*)$/.test(field.id) ||
      Object.hasOwn(Object.prototype, field.id)
    ) {
      throw Error('Invalid or duplicate field ' + field.id);
    }

    ids.add(field.id);

    if (
      !Object.hasOwn(operators, field.type) ||
      !allowed(field).length ||
      allowed(field).some(
        (op) => !(operators[field.type] as ReadonlyArray<string>).includes(op),
      )
    ) {
      throw Error('Incompatible operators for ' + field.label);
    }

    if (field.zone) {
      new Intl.DateTimeFormat('en', { timeZone: field.zone });
    }

    if (
      field.options &&
      (new Set(field.options.map((o) => o.value)).size !==
        field.options.length ||
        field.options.some((o) => !o.value))
    ) {
      throw Error('Invalid options for ' + field.label);
    }

    if (
      ['select', 'multi', 'status', 'tags', 'user', 'relation'].includes(
        field.type,
      ) &&
      !field.options &&
      !field.loadOptions &&
      !field.validate
    ) {
      throw Error('Supply options or validation for ' + field.label);
    }
  }

  return fields;
}
export function decimal(raw: string) {
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) {
    throw Error('Enter a decimal number');
  }

  const [integer, fraction = ''] = raw.replace(/^-/, '').split('.');

  const value = (
    integer!.replace(/^0+(?=\d)/, '') +
    '.' +
    fraction.replace(/0+$/, '')
  ).replace(/\.$/, '');

  return raw.startsWith('-') && value !== '0' ? '-' + value : value;
}
export function compareDecimals(a: string, b: string) {
  const places = Math.max(
    a.split('.')[1]?.length ?? 0,
    b.split('.')[1]?.length ?? 0,
  );

  function units(value: string) {
    const [whole, fraction = ''] = decimal(value).split('.');
    return BigInt(whole + fraction.padEnd(places, '0'));
  }

  const x = units(a),
    y = units(b);

  if (x < y) {
    return -1;
  }

  if (x > y) {
    return 1;
  }

  return 0;
}
export function isNumeric(type: Kind) {
  return ['number', 'percentage', 'currency'].includes(type);
}
export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function checkKeys(value: Record<string, unknown>, keys: Array<string>) {
  if (Object.keys(value).some((k) => !keys.includes(k))) {
    throw Error('Unknown query property');
  }
}

function text(value: unknown, limit = 512) {
  if (
    typeof value !== 'string' ||
    value.length > limit ||
    Array.from(value).some((c) => c.charCodeAt(0) < 32)
  ) {
    throw Error('Invalid or oversized text');
  }

  return value;
}
export function validateCondition(
  input: unknown,
  fields: ReadonlyArray<Schema>,
): Condition {
  if (!object(input)) {
    throw Error('Invalid condition');
  }

  checkKeys(input, ['field', 'operator', 'values']);
  const field = fields.find((f) => f.id === input.field);

  if (!field || field.disabled) {
    throw Error('Field unavailable');
  }

  const op = allowed(field).find((key) => key === input.operator);

  if (!op) {
    throw Error('Operator unavailable for ' + field.label);
  }

  const count = arity(op);

  if (
    !Array.isArray(input.values) ||
    input.values.length > 50 ||
    (count === 'many'
      ? !input.values.length
      : input.values.length !== { none: 0, one: 1, two: 2 }[count])
  ) {
    throw Error('Complete all values');
  }

  const values = input.values.map((item: unknown) => {
    const value = text(item);

    if (!value.trim()) {
      throw Error('Enter a value');
    }

    if (isInstantOperator(op)) {
      if (field.type !== 'dateTime' || instantTime(value) === undefined) {
        throw Error('Use a timestamp with Z or a UTC offset');
      }
    } else if (isNumeric(field.type)) {
      return decimal(value.trim());
    } else if (field.type === 'date' || field.type === 'dateTime') {
      if (
        op === 'during'
          ? !Object.hasOwn(presets, value) &&
            !Object.hasOwn(field.presets ?? {}, value)
          : !isDay(value)
      ) {
        throw Error('Choose a valid date');
      }
    }

    if (
      field.options &&
      !field.loadOptions &&
      !field.options.some((o) => o.value === value && !o.disabled)
    ) {
      throw Error('Option unavailable');
    }

    return value;
  });

  if (count === 'two') {
    const start = values[0]!;
    const end = values[1]!;
    let reversed = start > end;

    if (op === 'betweenInstants') {
      reversed = Date.parse(start) > Date.parse(end);
    }

    if (isNumeric(field.type)) {
      reversed = compareDecimals(start, end) > 0;
    }

    if (reversed) {
      throw Error('Range start must not exceed its end');
    }
  }

  const condition = {
    field: field.id,
    operator: op,
    values: [...new Set(values)],
  };

  if (count !== 'many') {
    condition.values = values;
  }

  const error = field.validate?.(condition);

  if (error) {
    throw Error(error);
  }

  return condition;
}
export function validateFilters(
  input: unknown,
  fields: ReadonlyArray<Schema>,
  limits: Limits = {},
): Query {
  if (
    !object(input) ||
    input.version !== 1 ||
    !Array.isArray(input.sort) ||
    input.sort.length > 10
  ) {
    throw Error('Unsupported query');
  }

  checkKeys(input, ['version', 'scope', 'search', 'sort', 'where']);

  const keys =
    limits.sortKeys ?? fields.filter((f) => !f.disabled).map((f) => f.id);

  const seen = new Set<string>();

  const sort = input.sort.map((item: unknown) => {
    if (
      !object(item) ||
      typeof item.desc !== 'boolean' ||
      typeof item.id !== 'string' ||
      !keys.includes(item.id) ||
      seen.has(item.id)
    ) {
      throw Error('Sort unavailable');
    }

    checkKeys(item, ['id', 'desc']);
    seen.add(item.id);
    return { id: item.id, desc: item.desc };
  });

  let count = 0;
  const max = Math.min(limits.conditions ?? 30, 100);

  if (
    !Number.isInteger(max) ||
    max < 0 ||
    !Number.isInteger(limits.depth ?? 3)
  ) {
    throw Error('Invalid filter limits');
  }

  const pairs = new Set<string>();

  function group(node: unknown, depth: number): Group {
    if (
      !object(node) ||
      !Array.isArray(node.rules) ||
      node.rules.length > max ||
      (node.match !== 'all' && node.match !== 'any')
    ) {
      throw Error('Invalid group or condition limit');
    }

    checkKeys(node, ['rules', 'match']);

    if (
      depth > Math.min(limits.depth ?? 3, 6) ||
      (limits.flat && (depth > 0 || node.match !== 'all'))
    ) {
      throw Error('Grouping unsupported at this depth');
    }

    if (!node.rules.length && (depth || node.match === 'any')) {
      throw Error('Add a condition or remove the empty group');
    }

    return {
      match: node.match === 'all' ? 'all' : 'any',
      rules: node.rules.map((rule: unknown) => {
        if (object(rule) && 'rules' in rule) {
          return group(rule, depth + 1);
        }

        if (++count > max) {
          throw Error('Condition limit reached');
        }

        const condition = validateCondition(rule, fields);
        const key = condition.field + '.' + condition.operator;

        if (limits.flat && pairs.has(key)) {
          throw Error(
            'This list accepts only one condition per field and operator',
          );
        }

        pairs.add(key);
        return condition;
      }),
    };
  }

  return {
    version: 1,
    scope: text(input.scope, 128),
    search: text(input.search),
    where: group(input.where, 0),
    sort,
  };
}
function canonical(rule: Condition | Group): string {
  if ('rules' in rule) {
    return JSON.stringify([
      rule.match,
      [...new Set(rule.rules.map(canonical))].sort(),
    ]);
  }

  return JSON.stringify([
    rule.field,
    rule.operator,
    arity(rule.operator) === 'many'
      ? [...new Set(rule.values)].sort()
      : rule.values,
  ]);
}
export function queryKey(query: Query, membershipOnly = false) {
  return JSON.stringify([
    query.version,
    query.scope,
    query.search.trim(),
    canonical(query.where),
    membershipOnly ? [] : query.sort.map((s) => [s.id, s.desc]),
  ]);
}
