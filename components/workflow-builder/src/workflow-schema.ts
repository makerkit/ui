export type Scalar = string | boolean | number | null;

export type Json = Scalar | Array<Json> | Config;

export type Config = { [key: string]: Json };

export type Kind =
  | 'trigger'
  | 'action'
  | 'condition'
  | 'branch'
  | 'delay'
  | 'approval'
  | 'human'
  | 'integration'
  | 'notification'
  | 'end'
  | 'state';

export type Step<C extends Config = Config, T extends string = string> = {
  id: string;
  type: T;
  version: number;
  name: string;
  config: C;
  meta?: Config;
  final?: boolean;
};

export type Link = {
  id: string;
  source: string;
  target: string;
  output: string;
  input: string;
  label?: string;
  permission?: string;
  guard?: string;
  meta?: Config;
};

export type TransitionChoice = { id: string; label: string };

export type TransitionRules = {
  permissions: ReadonlyArray<TransitionChoice>;
  guards?: ReadonlyArray<TransitionChoice>;
  requireGuard?: boolean;
};

/** Use stable endpoint IDs. Omitted rules keep the current transition defaults. */
export type TransitionPolicy = (
  route: Readonly<Pick<Link, 'source' | 'target' | 'output' | 'input'>>,
) => TransitionRules | undefined;

export function transitionRules(
  edge: Link,
  policy?: TransitionPolicy,
  permissions?: ReadonlyArray<string>,
): TransitionRules | undefined {
  const { source, target, input, output } = edge;

  try {
    const rules = policy?.({ source, target, input, output });

    if (!permissions) {
      return rules;
    }

    return {
      ...rules,
      permissions: rules
        ? rules.permissions.filter(({ id }) => permissions.includes(id))
        : permissions.map((id) => ({ id, label: id })),
    };
  } catch {
    // A missing policy dependency cannot authorize a transition.
    return { permissions: [], guards: [] };
  }
}

type Base = {
  schema: 1;
  id: string;
  revision: string;
  name: string;
  description?: string;
  meta?: Config;
  nodes: Array<Step>;
  edges: Array<Link>;
};

export type Workflow = Base &
  (
    | { mode: 'automation'; initial?: never }
    | { mode: 'machine'; initial: string }
  );

export type Point = { x: number; y: number };

export type Layout = {
  positions: Record<string, Point>;
  direction: 'down' | 'right';
};

export type Draft = { definition: Workflow; layout: Layout };

export type Port = { id: string; label?: string; fallback?: boolean };

export type Field = {
  id: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'email' | 'url' | 'record';
  description?: string;
  sample?: Scalar;
  group?: string;
};

export type Variable = Field & { source: string; sourceName: string };

export type Reference = { source: string; field: string; kind: 'variable' };

export type Issue = {
  message: string;
  severity: 'error' | 'warning';
  node?: string;
  edge?: string;
  field?: string;
};

export type Ports = { inputs: Array<Port>; outputs: Array<Port> };

export type DefinitionSpec = {
  type: string;
  version: number;
  /** Select this version in the palette instead of the highest registered version. */
  defaultForNew?: boolean;
  kind: Kind;
  name: string;
  defaults: Config;
  ports?: (config: Config) => Ports;
  fields?: (config: Config) => Array<Field>;
  validate?: (
    config: Config,
    variables: Array<Variable>,
    step: Step,
  ) => Array<Issue>;
  migrate?: (old: Step) => Config;
  unavailable?: string;
  /** Structural check for older or corrupt application configurations. */
  accepts?: (config: Config) => boolean;
};

export type Catalog = ReadonlyArray<DefinitionSpec>;

export const issue = (message: string, field?: string): Issue => ({
  severity: 'error',
  message,
  ...(field ? { field } : {}),
});

/** Resolve saved steps exactly. Only creation and explicit migration choose a version. */
export function indexSteps<T extends DefinitionSpec>(
  catalog: ReadonlyArray<T>,
) {
  const versions = new Map<string, Map<number, T | undefined>>();
  const newest = new Map<string, T>();
  const preferred = new Map<string, T>();
  const invalid = new Set<string>();
  const errors = new Set<string>();

  for (const spec of catalog) {
    const { type, version } = spec;
    const entries = versions.get(type) ?? new Map<number, T | undefined>();
    versions.set(type, entries);

    if (entries.has(version)) {
      invalid.add(type);
      errors.add('Duplicate registration for ' + type + ' version ' + version);
      entries.set(version, undefined);
    } else {
      entries.set(version, spec);
    }

    const current = newest.get(type);

    if (!current || version > current.version) {
      newest.set(type, spec);
    }

    if (spec.defaultForNew) {
      if (preferred.has(type)) {
        invalid.add(type);
        errors.add('Choose one default version for ' + type);
      }

      preferred.set(type, spec);
    }
  }

  const forNew = (type: string) =>
    invalid.has(type) ? undefined : (preferred.get(type) ?? newest.get(type));

  return {
    resolve: (step: Pick<Step, 'type' | 'version'>) =>
      versions.get(step.type)?.get(step.version),
    latest: (type: string) =>
      invalid.has(type) ? undefined : newest.get(type),
    forNew,
    defaults: catalog.filter((spec) => forNew(spec.type) === spec),
    issues: [...errors].sort().map((message) => issue(message)),
  };
}

export function createStep(spec: DefinitionSpec, id: string): Step {
  return {
    id,
    name: spec.name,
    version: spec.version,
    type: spec.type,
    config: structuredClone(spec.defaults),
  };
}

export function portList(spec: DefinitionSpec | undefined, node: Step): Ports {
  if (
    !spec ||
    spec.type !== node.type ||
    spec.version !== node.version ||
    spec.accepts?.(node.config) === false
  ) {
    return { inputs: [], outputs: [] };
  }

  if (spec.ports) {
    return spec.ports(node.config);
  }

  return {
    inputs: spec.kind === 'trigger' ? [] : [{ id: 'in' }],
    outputs: spec.kind === 'end' ? [] : [{ id: 'out' }],
  };
}

export function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function identifier(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.length <= 200 &&
    !Object.hasOwn(Object.prototype, v) &&
    v !== '$context'
  );
}

function json(v: unknown, depth = 0): boolean {
  if (depth > 48) {
    return false;
  }

  if (Array.isArray(v)) {
    return v.every((x) => json(x, depth + 1));
  }

  if (record(v)) {
    return Object.entries(v).every(
      ([key, x]) =>
        !['__proto__', 'constructor', 'prototype'].includes(key) &&
        json(x, depth + 1),
    );
  }

  return (
    v === null ||
    typeof v === 'boolean' ||
    typeof v === 'string' ||
    Number.isFinite(v)
  );
}

function metadata(v: Record<string, unknown>) {
  return v.meta === undefined || record(v.meta);
}

function strings(v: Record<string, unknown>, keys: Array<string>) {
  return keys.every(
    (key) => v[key] === undefined || typeof v[key] === 'string',
  );
}

export function parseWorkflow(serialized: string): Workflow {
  if (serialized.length > 4000000) {
    throw Error('Definition too large');
  }

  const v: unknown = JSON.parse(serialized);

  if (
    !record(v) ||
    !json(v) ||
    !metadata(v) ||
    v.schema !== 1 ||
    !identifier(v.id) ||
    typeof v.revision !== 'string' ||
    typeof v.name !== 'string' ||
    !strings(v, ['description']) ||
    !(
      (v.mode === 'automation' && v.initial === undefined) ||
      (v.mode === 'machine' && typeof v.initial === 'string')
    ) ||
    !Array.isArray(v.nodes) ||
    !Array.isArray(v.edges) ||
    v.nodes.length > 2000 ||
    v.edges.length > 6000 ||
    !v.nodes.every(
      (n) =>
        record(n) &&
        metadata(n) &&
        identifier(n.id) &&
        identifier(n.type) &&
        typeof n.name === 'string' &&
        Number.isSafeInteger(n.version) &&
        record(n.config) &&
        (n.final === undefined || typeof n.final === 'boolean'),
    ) ||
    !v.edges.every(
      (e) =>
        record(e) &&
        metadata(e) &&
        [e.id, e.source, e.target, e.output, e.input].every(identifier) &&
        strings(e, ['permission', 'guard', 'label']),
    )
  ) {
    throw Error(
      'Invalid workflow or unsupported schema. Keep the original and open a compatible version.',
    );
  }

  return v as Workflow;
}

export function migrateWorkflow(w: Workflow, catalog: Catalog): Workflow {
  const registry = indexSteps(catalog);

  return {
    ...w,
    nodes: w.nodes.map((n) => {
      const spec = registry.latest(n.type);

      return spec?.migrate && spec.version > n.version
        ? {
            ...n,
            config: spec.migrate(structuredClone(n)),
            version: spec.version,
          }
        : n;
    }),
  };
}
