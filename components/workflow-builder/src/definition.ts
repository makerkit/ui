export type Scalar = string | boolean | number | null;
export type Json = Scalar | Json[] | Config;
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
type Base = {
  schema: 1;
  id: string;
  revision: string;
  name: string;
  description?: string;
  meta?: Config;
  nodes: Step[];
  edges: Link[];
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
export type Ports = { inputs: Port[]; outputs: Port[] };
export type DefinitionSpec = {
  type: string;
  version: number;
  kind: Kind;
  name: string;
  defaults: Config;
  ports?: (config: Config) => Ports;
  fields?: (config: Config) => Field[];
  validate?: (config: Config, variables: Variable[], step: Step) => Issue[];
  migrate?: (old: Step) => Config;
  unavailable?: string;
  /** Structural check for older or corrupt application configurations. */
  accepts?: (config: Config) => boolean;
};
export type Catalog = readonly DefinitionSpec[];
export const issue = (message: string, field?: string): Issue => ({
  severity: 'error',
  message,
  ...(field ? { field } : {}),
});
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
    spec.version !== node.version ||
    spec.accepts?.(node.config) === false
  )
    return { inputs: [], outputs: [] };
  if (spec.ports) return spec.ports(node.config);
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
  if (depth > 48) return false;
  if (Array.isArray(v)) return v.every((x) => json(x, depth + 1));
  if (record(v))
    return Object.entries(v).every(
      ([key, x]) =>
        !['__proto__', 'constructor', 'prototype'].includes(key) &&
        json(x, depth + 1),
    );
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
function strings(v: Record<string, unknown>, keys: string[]) {
  return keys.every(
    (key) => v[key] === undefined || typeof v[key] === 'string',
  );
}
export function parseWorkflow(serialized: string): Workflow {
  if (serialized.length > 4000000) throw Error('Definition too large');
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
  )
    throw Error(
      'Invalid workflow or unsupported schema. Keep the original and open a compatible version.',
    );
  return v as Workflow;
}
export function migrateWorkflow(w: Workflow, catalog: Catalog): Workflow {
  return {
    ...w,
    nodes: w.nodes.map((n) => {
      const spec = catalog.find((s) => s.type === n.type);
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
export function references(value: Json): Reference[] {
  if (Array.isArray(value)) return value.flatMap(references);
  if (!record(value)) return [];
  if (
    value.kind === 'variable' &&
    typeof value.source === 'string' &&
    typeof value.field === 'string'
  )
    return [value as Reference];
  return Object.values(value).flatMap(references);
}
export function dependencies(w: Workflow, id: string) {
  return w.nodes.filter((n) =>
    references(n.config).some((r) => r.source === id),
  );
}
export function graphIndex(w: Workflow) {
  const nodes = new Map(w.nodes.map((n) => [n.id, n]));
  const incoming = new Map<string, Link[]>(),
    outgoing = new Map<string, Link[]>();
  for (const edge of w.edges) {
    for (const [map, id] of [
      [incoming, edge.target],
      [outgoing, edge.source],
    ] as const) {
      const list = map.get(id) ?? [];
      list.push(edge);
      map.set(id, list);
    }
  }
  return { nodes, incoming, outgoing };
}
export function reachable(outgoing: Map<string, Link[]>, start: string) {
  const seen = new Set([start]);
  for (const id of seen)
    for (const e of outgoing.get(id) ?? []) seen.add(e.target);
  return seen;
}
// A legal automation is a rooted tree. Fail closed at a join, cycle or disconnected root.
export function variableResolver(
  w: Workflow,
  specs: Catalog,
  context: Field[] = [],
) {
  const { nodes, incoming } = graphIndex(w),
    registry = new Map(specs.map((s) => [s.type, s]));
  const globals = context.map((f) => ({
    ...f,
    source: '$context',
    sourceName: 'Application',
  }));
  return (id: string): Variable[] => {
    if (w.mode === 'machine') return globals;
    const result = [...globals],
      seen = new Set([id]);
    let current = nodes.get(id);
    while (current) {
      const parents = incoming.get(current.id) ?? [];
      if (!parents.length && registry.get(current.type)?.kind === 'trigger')
        return result;
      if (parents.length !== 1 || seen.has(parents[0]!.source)) break;
      current = nodes.get(parents[0]!.source);
      if (!current) break;
      seen.add(current.id);
      const spec = registry.get(current.type);
      if (
        !spec ||
        spec.version !== current.version ||
        spec.unavailable ||
        spec.accepts?.(current.config) === false
      )
        break;
      for (const field of spec.fields?.(current.config) ?? [])
        result.push({ ...field, source: current.id, sourceName: current.name });
    }
    return globals;
  };
}
export function connectionProblem(
  w: Workflow,
  catalog: Catalog,
  link: Link,
  replace?: string,
) {
  return checkConnection(w, catalog, replace)(link);
}
export function checkConnection(
  w: Workflow,
  catalog: Catalog,
  replace?: string,
) {
  const edges = w.edges.filter((e) => e.id !== replace);
  const { nodes, outgoing, incoming } = graphIndex({ ...w, edges });
  const specs = new Map(catalog.map((s) => [s.type, s]));
  return (link: Link) => {
    const source = nodes.get(link.source),
      target = nodes.get(link.target);
    if (!source || !target) return 'Choose two existing steps';
    if (source === target) return 'Choose a different destination';
    const ports = (n: Step) => portList(specs.get(n.type), n);
    if (
      !ports(source).outputs.some((p) => p.id === link.output) ||
      !ports(target).inputs.some((p) => p.id === link.input)
    )
      return 'Select available ports';
    if (
      w.mode === 'automation' &&
      (specs.get(source.type)?.kind === 'end' ||
        specs.get(target.type)?.kind === 'trigger')
    )
      return 'Triggers start a path and end steps finish it';
    const siblings = outgoing.get(link.source) ?? [];
    if (w.mode === 'machine')
      return siblings.some((e) => e.target === link.target)
        ? 'Transition already declared'
        : undefined;
    if (siblings.some((e) => e.output === link.output))
      return 'Reconnect the existing route or add a branch';
    if (incoming.has(link.target))
      return 'Joins are unsupported. Choose a step with no incoming route';
    if (reachable(outgoing, link.target).has(link.source))
      return 'This would create an automation cycle';
  };
}
export function validateWorkflow(
  w: Workflow,
  catalog: Catalog,
  context: Field[] = [],
  extra?: (w: Workflow) => Issue[],
) {
  const problems: Issue[] = [],
    ids = new Set<string>();
  const { nodes, outgoing, incoming } = graphIndex(w);
  const registry = new Map(catalog.map((s) => [s.type, s]));
  const machine = w.mode === 'machine';
  const roots = w.nodes.filter((n) =>
    machine ? n.id === w.initial : registry.get(n.type)?.kind === 'trigger',
  );
  if (roots.length !== 1)
    problems.push(
      issue(machine ? 'Choose one initial state' : 'Add exactly one trigger'),
    );
  if (machine && !w.edges.length)
    problems.push(issue('Declare at least one transition'));
  if (!w.name.trim()) problems.push(issue('Name this workflow'));
  const seen = roots.length
    ? reachable(outgoing, roots[0]!.id)
    : new Set<string>();
  const variables = variableResolver(w, catalog, context);
  const allPorts = new Map<string, Ports>();
  for (const n of w.nodes) {
    const fail = (message: string, field?: string) =>
      problems.push({ ...issue(message, field), node: n.id });
    if (!identifier(n.id) || ids.has(n.id)) fail('Restore a unique step ID');
    ids.add(n.id);
    if (!n.name.trim()) fail('Enter a step name', 'name');
    const spec = registry.get(n.type);
    if (!spec || spec.version !== n.version) {
      fail('Restore the ' + n.type + ' registration for version ' + n.version);
      continue;
    }
    if (spec.accepts?.(n.config) === false) {
      fail(
        'Unsupported configuration. Restore the original registration or reset this step',
      );
      continue;
    }
    if (spec.unavailable) fail(spec.unavailable);
    if (machine !== (spec.kind === 'state'))
      fail('Replace this step with a compatible type');
    if (!seen.has(n.id)) fail('Connect this step to a reachable path');
    const ports = portList(spec, n);
    allPorts.set(n.id, ports);
    for (const side of [ports.inputs, ports.outputs])
      if (
        side.some((p) => !identifier(p.id)) ||
        new Set(side.map((p) => p.id)).size !== side.length
      )
        fail('Define unique, non-empty port IDs');
    const routes = outgoing.get(n.id) ?? [];
    if (machine) {
      if (new Set(routes.map((e) => e.target)).size < routes.length)
        fail('Remove duplicate transitions');
    } else {
      if ((incoming.get(n.id)?.length ?? 0) > 1)
        fail('Remove the join. Each step accepts one path');
      if (spec.kind === 'trigger' && incoming.has(n.id))
        fail('Triggers cannot have inputs');
      if (spec.kind === 'end' && routes.length)
        fail('End steps cannot have outputs');
      const branch =
        ['condition', 'branch'].includes(spec.kind) || ports.outputs.length > 1;
      if (
        branch &&
        (ports.outputs.length < 2 ||
          !ports.outputs.at(-1)?.fallback ||
          ports.outputs.filter((p) => p.fallback).length !== 1)
      )
        fail('Declare ordered outcomes with one final fallback');
      if (spec.kind === 'trigger' && !routes.length)
        fail('Connect the trigger to a step');
      for (const port of ports.outputs) {
        const count = routes.filter((e) => e.output === port.id).length;
        if (count > 1) fail('Only one route per outcome is supported');
        if (branch && !count) fail('Connect ' + (port.label ?? port.id));
      }
    }
    const refs = references(n.config);
    if (refs.length || spec.validate) {
      const fields = variables(n.id);
      for (const r of refs)
        if (!fields.some((f) => f.source === r.source && f.id === r.field))
          fail('Replace unavailable input ' + r.source + ' / ' + r.field);
      try {
        for (const p of spec.validate?.(n.config, fields, n) ?? [])
          problems.push({ ...p, node: n.id });
      } catch {
        fail('Review invalid configuration');
      }
    }
  }
  for (const e of w.edges) {
    const fail = (message: string) =>
      problems.push({ ...issue(message), edge: e.id });
    if (!identifier(e.id) || ids.has(e.id))
      fail('Restore a unique connection ID');
    ids.add(e.id);
    if (e.target === e.source) fail('A transition cannot target itself');
    if (!nodes.has(e.source) || !nodes.has(e.target))
      fail('Reconnect missing endpoint');
    else if (
      !allPorts.get(e.source)?.outputs.some((p) => p.id === e.output) ||
      !allPorts.get(e.target)?.inputs.some((p) => p.id === e.input)
    )
      fail('Reconnect unavailable port');
    if (machine && !e.permission?.trim())
      fail('Choose a transition permission');
  }
  if (!machine) {
    const degree = new Map(
      w.nodes.map((n) => [n.id, incoming.get(n.id)?.length ?? 0]),
    );
    const queue = new Set(
      w.nodes.filter((n) => !degree.get(n.id)).map((n) => n.id),
    );
    for (const id of queue)
      for (const e of outgoing.get(id) ?? []) {
        const count = (degree.get(e.target) ?? 0) - 1;
        degree.set(e.target, count);
        if (!count) queue.add(e.target);
      }
    const loop = w.nodes.find(
      (n) =>
        !queue.has(n.id) &&
        incoming.get(n.id)?.every((e) => nodes.has(e.source)),
    );
    if (loop)
      problems.push({
        ...issue('Break the cycle or repair its incoming path'),
        node: loop.id,
      });
  }
  return problems.concat(extra?.(w) ?? []);
}
