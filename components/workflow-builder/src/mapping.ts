import {
  issue,
  record,
  type Reference,
  type Variable,
  type Field,
  type Scalar,
} from './definition';
export type Destination = Field & {
  required?: boolean;
  fallback?: Scalar;
  currency?: string;
};
export type Binding = { value: Scalar | Reference; transform?: string };
export type Mappings = Record<string, Binding>;
export function isMapping(value: unknown): value is Mappings {
  return (
    record(value) &&
    Object.values(value).every((entry) => {
      if (
        !record(entry) ||
        (entry.transform !== undefined && typeof entry.transform !== 'string')
      ) {
        return false;
      }

      const v = entry.value;

      return (
        v === null ||
        typeof v === 'string' ||
        typeof v === 'boolean' ||
        Number.isFinite(v) ||
        (record(v) &&
          v.kind === 'variable' &&
          typeof v.source === 'string' &&
          typeof v.field === 'string')
      );
    })
  );
}
export type Operation = {
  id: string;
  label: string;
  type: Field['type'];
  apply: (value: Scalar) => Scalar;
};
export function compatible(from: Field, to: Field) {
  return (
    from.type === to.type ||
    (to.type === 'text' && ['email', 'url'].includes(from.type))
  );
}
export function matches(value: Scalar, type: Field['type']) {
  if (value === null) {
    return true;
  }

  if (type === 'number') {
    return Number.isFinite(value);
  }

  if (type === 'boolean') {
    return typeof value === 'boolean';
  }

  if (typeof value !== 'string') {
    return false;
  }

  if (type === 'email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  if (type === 'date') {
    return (
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value)
    );
  }

  if (type === 'url') {
    return /^https?:\/\//.test(value);
  }

  return true;
}
export function mapFields(
  destinations: Array<Destination>,
  variables: Array<Variable>,
  ...[mappings, operations = [], resolve]: [
    mappings: Mappings,
    operations?: Array<Operation>,
    resolve?: (field: Variable) => Scalar,
  ]
) {
  const result: Record<string, Scalar> = {},
    issues = [];

  if (!isMapping(mappings)) {
    return { result, issues: [issue('Repair invalid mappings')] };
  }

  for (const key of Object.keys(mappings)) {
    if (!destinations.some((f) => f.id === key)) {
      issues.push(issue('Remove unavailable destination ' + key, key));
    }
  }

  for (const d of destinations) {
    const binding = Object.hasOwn(mappings, d.id) ? mappings[d.id] : undefined;
    const raw = binding?.value;

    const variable = record(raw)
      ? variables.find(
          (v) =>
            raw.kind === 'variable' &&
            raw.source === v.source &&
            raw.field === v.id,
        )
      : undefined;

    if (record(raw) && (!variable || !compatible(variable, d))) {
      issues.push(
        issue('Replace missing or incompatible source for ' + d.label, d.id),
      );

      continue;
    }

    let source = raw as Scalar | undefined;

    if (variable) {
      source = resolve ? resolve(variable) : variable.sample;
    }

    let value = source ?? d.fallback ?? null;

    if (!matches(value, d.type)) {
      issues.push(issue('Supply a valid ' + d.label, d.id));
      continue;
    }

    if (binding?.transform !== undefined) {
      const op = operations.find(
        (o) => o.id === binding.transform && o.type === d.type,
      );

      if (!op) {
        issues.push(issue('Choose a supported transformation', d.id));
        continue;
      }

      if (value !== null) {
        value = op.apply(value);
      }
    }

    if (
      !matches(value, d.type) ||
      (d.required && (value === null || value === '') && (!variable || resolve))
    ) {
      issues.push(issue('Supply a valid ' + d.label, d.id));
    }

    result[d.id] = value;
  }

  return { result, issues };
}
export const reference = (v: Variable): Reference => ({
  kind: 'variable',
  source: v.source,
  field: v.id,
});
export function textTokens(
  tokens: Array<string | Reference>,
  values: Array<Variable>,
) {
  return tokens
    .map((token) =>
      typeof token === 'string'
        ? token
        : String(
            values.find(
              (f) => f.source === token.source && f.id === token.field,
            )?.sample ?? '[unavailable]',
          ),
    )
    .join('');
}
