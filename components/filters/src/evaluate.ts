import {
  relativeDays,
  dayBounds,
  instantTime,
  isDay,
  type Clock,
} from './dates';
import {
  compareDecimals,
  isInstantOperator,
  isNumeric,
  validateFilters,
  type Field,
  type Condition,
  type Group,
  type Limits,
  type Query,
} from './query';
export function compileFilters<T>(
  fields: ReadonlyArray<Field<T>>,
  query: Query,
  settings: Clock & {
    search?: (row: T, term: string) => boolean;
    limits?: Limits;
  },
) {
  const valid = validateFilters(query, fields, settings.limits);
  const term = valid.search.trim();

  if (term && !settings.search) {
    throw Error('Supply a search predicate');
  }

  function compile(rule: Group | Condition): (row: T) => boolean {
    if ('rules' in rule) {
      const tests = rule.rules.map(compile);

      return rule.match === 'all'
        ? (row) => tests.every((test) => test(row))
        : (row) => tests.some((test) => test(row));
    }

    const field = fields.find((f) => f.id === rule.field)!;
    const { operator: op, values } = rule;

    const a = values[0]!,
      b = values[1] ?? a;

    const zone = field.zone ?? settings.zone ?? 'UTC';
    const date = field.type === 'date' || field.type === 'dateTime';

    const days =
      op === 'during'
        ? relativeDays(a, { ...settings, zone }, field.presets)
        : { start: a, end: b };

    const times = isInstantOperator(op)
      ? { start: Date.parse(a), end: Date.parse(b) }
      : null;

    const bounds = date && a && !times ? dayBounds(days, zone) : null;
    const ids = new Set(values);

    return (row) => {
      const raw = field.get ? field.get(row) : row[field.id as keyof T];

      if (field.test) {
        return field.test(raw, rule);
      }

      const missing = raw === null || raw === undefined;

      const blank =
        missing || raw === '' || (Array.isArray(raw) && !raw.length);

      if (op === 'isNull') {
        return missing;
      }

      if (op === 'notNull') {
        return !missing;
      }

      if (op === 'empty') {
        return blank;
      }

      if (op === 'notEmpty') {
        return !blank;
      }

      if (missing) {
        return false;
      }

      if (times) {
        const time = instantTime(raw);

        if (time === undefined) {
          return false;
        }

        if (op === 'beforeInstant') {
          return time < times.start;
        }

        if (op === 'afterInstant') {
          return time > times.start;
        }

        return time >= times.start && time <= times.end;
      }

      if (op === 'true' || op === 'false') {
        return raw === (op === 'true');
      }

      if (Array.isArray(raw) && field.type !== 'json') {
        if (op === 'all') {
          return values.every((v) => raw.includes(v));
        }

        const hit = raw.some((v) => ids.has(v));
        return op === 'any' ? hit : op === 'none' && !hit;
      }

      if (op === 'hasKey') {
        return typeof raw === 'object' && Object.hasOwn(raw, a);
      }

      if (op === 'containsText') {
        return JSON.stringify(raw).toLowerCase().includes(a.toLowerCase());
      }

      if (
        typeof raw !== 'string' &&
        typeof raw !== 'number' &&
        typeof raw !== 'bigint' &&
        !(raw instanceof Date)
      ) {
        return false;
      }

      const value = raw instanceof Date ? '' : String(raw);

      if (bounds) {
        if (field.type === 'date') {
          if (!isDay(value)) {
            return false;
          }

          if (op === 'before') {
            return value < days.start;
          }

          if (op === 'after') {
            return value > days.end;
          }

          return value >= days.start && value <= days.end;
        }

        if (!(raw instanceof Date) && !/(Z|[+-]\d\d:\d\d)$/.test(value)) {
          return false;
        }

        const instant = raw instanceof Date ? raw.getTime() : Date.parse(value);

        if (op === 'before') {
          return instant < +bounds.start;
        }

        if (op === 'after') {
          return instant >= +bounds.end;
        }

        return instant >= +bounds.start && instant < +bounds.end;
      }

      if (isNumeric(field.type)) {
        if (!/^-?\d+(\.\d+)?$/.test(value)) {
          return false;
        }

        const order = compareDecimals(value, a);

        switch (op) {
          case 'eq':
            return order === 0;
          case 'neq':
            return order !== 0;
          case 'gt':
            return order > 0;
          case 'gte':
            return order >= 0;
          case 'lt':
            return order < 0;
          case 'lte':
            return order <= 0;
          case 'between':
            return order >= 0 && compareDecimals(value, b) <= 0;
        }
      }

      if (op === 'in' || op === 'notIn') {
        return ids.has(value) === (op === 'in');
      }

      const x = field.type === 'text' ? value.toLowerCase() : value;
      const y = field.type === 'text' ? a.toLowerCase() : a;

      switch (op) {
        case 'eq':
          return x === y;
        case 'neq':
          return x !== y;
        case 'contains':
          return x.includes(y);
        case 'notContains':
          return !x.includes(y);
        case 'startsWith':
          return x.startsWith(y);
        case 'endsWith':
          return x.endsWith(y);
        default:
          return false;
      }
    };
  }

  const match = compile(valid.where);
  return (row: T) => match(row) && (!term || !!settings.search?.(row, term));
}
