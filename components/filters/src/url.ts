import {
  arity,
  emptyQuery,
  validateFilters,
  isNumeric,
  isInstantOperator,
  type Limits,
  type Query,
  type Schema,
  type Operator,
} from './query';
const legacyDates = new Set([
  'today',
  'yesterday',
  'tomorrow',
  'last7Days',
  'last30Days',
  'thisWeek',
  'lastWeek',
  'thisMonth',
  'lastMonth',
  'thisYear',
  'lastYear',
  'next7Days',
  'next30Days',
]);
export function serializeFilters(
  query: Query,
  fields: ReadonlyArray<Schema>,
  limits?: Limits,
) {
  const raw = JSON.stringify(validateFilters(query, fields, limits));

  if (raw.length > 8192) {
    throw Error('Query too long for a link');
  }

  return raw;
}
export function parseFilters(
  raw: string,
  fields: ReadonlyArray<Schema>,
  limits?: Limits,
) {
  if (raw.length > 8192) {
    throw Error('Query too long');
  }

  return validateFilters(JSON.parse(raw), fields, limits);
}
interface LocationOptions {
  prefix: string;
  reset?: ReadonlyArray<string>;
  limits?: Limits;
}

function single(params: URLSearchParams, key: string) {
  const items = params.getAll(key);

  if (items.length > 1) {
    throw Error('Repeated parameter');
  }

  return items[0];
}
export function writeFilters(
  params: URLSearchParams,
  fields: ReadonlyArray<Schema>,
  ...[value, { prefix, reset = [], limits }]: [
    value: { query?: Query; view?: string },
    options: LocationOptions,
  ]
) {
  const out = new URLSearchParams(params);

  for (const key of [prefix + '.query', prefix + '.view', ...reset]) {
    out.delete(key);
  }

  if (value.query) {
    out.set(prefix + '.query', serializeFilters(value.query, fields, limits));
  }

  if (value.view) {
    out.set(prefix + '.view', value.view);
  }

  return out;
}
export function readFilters(
  params: URLSearchParams,
  fields: ReadonlyArray<Schema>,
  { prefix, limits }: LocationOptions,
) {
  const raw = single(params, prefix + '.query');
  const view = single(params, prefix + '.view');

  if (view !== undefined && (!view || view.length > 128)) {
    throw Error('Invalid view ID');
  }

  return {
    view,
    query: raw === undefined ? undefined : parseFilters(raw, fields, limits),
  };
}
// Flat filter subset. Sorting and resource-specific relation IDs belong to the host.
export function toInternal(
  query: Query,
  fields: ReadonlyArray<Schema>,
  prefix = 'f',
) {
  const q = validateFilters(query, fields, { flat: true, conditions: 10 });

  if (q.search || q.scope || q.sort.length) {
    throw Error('Handle search, scope and sorting separately');
  }

  const params = new URLSearchParams();

  for (const rule of q.where.rules) {
    if ('rules' in rule) {
      throw Error('Nested conditions unsupported');
    }

    const field = fields.find((f) => f.id === rule.field)!;
    let { operator: op, values } = rule;

    if (op === 'true' || op === 'false') {
      values = [op];
      op = 'eq';
    }

    if (
      ['select', 'status'].includes(field.type) &&
      (op === 'eq' || op === 'neq')
    ) {
      op = op === 'eq' ? 'in' : 'notIn';
    }

    const key = prefix + '.' + field.id + '.' + op;
    const raw = values.length ? values.join(',') : '1';

    if (
      params.has(key) ||
      !/^[a-zA-Z]\w*$/.test(field.id) ||
      raw.length > 200 ||
      isInstantOperator(op) ||
      ['empty', 'notEmpty', 'notContains', 'any', 'all', 'none'].includes(op) ||
      (op === 'during' && !legacyDates.has(raw)) ||
      (isNumeric(field.type) &&
        values.some((v) => !/^-?\d{1,15}(\.\d{1,10})?$/.test(v))) ||
      (arity(op) === 'many' &&
        values.some((v) => v.includes(',') || v.trim() !== v))
    ) {
      throw Error('Cannot represent this filter in Internal Tools');
    }

    params.set(key, raw);
  }

  return params;
}
export function fromInternal(
  params: URLSearchParams,
  fields: ReadonlyArray<Schema>,
  prefix = 'f',
) {
  const query = emptyQuery();

  for (const [key, raw] of params) {
    if (!key.startsWith(prefix + '.')) {
      continue;
    }

    const parts = key.slice(prefix.length + 1).split('.');

    if (parts.length !== 2 || single(params, key) === undefined) {
      throw Error('Malformed filter');
    }

    if (raw.length > 200 || query.where.rules.length >= 10) {
      throw Error('Filter limit exceeded');
    }

    const id = parts[0]!;
    let op = parts[1] as Operator;

    if (
      op === 'eq' &&
      fields.some((f) => f.id === id && f.type === 'boolean') &&
      (raw === 'true' || raw === 'false')
    ) {
      op = raw;
    }

    const kind = arity(op);

    if (kind === 'none' && raw !== '1' && raw !== op) {
      throw Error('Invalid flag');
    }

    const filterValues = () => {
      if (kind === 'none') {
        return [];
      }

      if (kind === 'one') {
        return [raw];
      }

      return raw.split(',');
    };

    query.where.rules.push({
      field: id,
      operator: op,
      values: filterValues(),
    });
  }

  const validated = validateFilters(query, fields, {
    flat: true,
    conditions: 10,
  });

  const encoded = toInternal(validated, fields, prefix);

  for (const [key, value] of encoded) {
    if (params.get(key) !== value) {
      throw Error('Noncanonical filter');
    }
  }

  return validated;
}
