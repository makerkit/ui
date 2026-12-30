export {
  type Scalar,
  type Json,
  type Config,
  type Kind,
  type Step,
  type Link,
  type TransitionChoice,
  type TransitionRules,
  type TransitionPolicy,
  transitionRules,
  type Workflow,
  type Point,
  type Layout,
  type Draft,
  type Port,
  type Field,
  type Variable,
  type Reference,
  type Issue,
  type Ports,
  type DefinitionSpec,
  type Catalog,
  issue,
  indexSteps,
  createStep,
  portList,
  record,
  identifier,
  parseWorkflow,
  migrateWorkflow,
} from './workflow-schema';
import {
  type Json,
  type Step,
  type Link,
  type TransitionPolicy,
  transitionRules,
  type Workflow,
  type Field,
  type Variable,
  type Reference,
  type Issue,
  type Ports,
  type Catalog,
  issue,
  indexSteps,
  portList,
  record,
  identifier,
} from './workflow-schema';

export function references(value: Json): Array<Reference> {
  if (Array.isArray(value)) {
    return value.flatMap(references);
  }

  if (!record(value)) {
    return [];
  }

  if (
    value.kind === 'variable' &&
    typeof value.source === 'string' &&
    typeof value.field === 'string'
  ) {
    return [value as Reference];
  }

  return Object.values(value).flatMap(references);
}

export function dependencies(w: Workflow, id: string) {
  return w.nodes.filter((n) =>
    references(n.config).some((r) => r.source === id),
  );
}

export function graphIndex(w: Workflow) {
  const nodes = new Map(w.nodes.map((n) => [n.id, n]));

  const incoming = new Map<string, Array<Link>>(),
    outgoing = new Map<string, Array<Link>>();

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

export function reachable(outgoing: Map<string, Array<Link>>, start: string) {
  const seen = new Set([start]);

  for (const id of seen) {
    for (const e of outgoing.get(id) ?? []) {
      seen.add(e.target);
    }
  }

  return seen;
}

// A legal automation is a rooted tree. Fail closed at a join, cycle or disconnected root.
export function variableResolver(
  w: Workflow,
  specs: Catalog,
  context: Array<Field> = [],
) {
  const { nodes, incoming } = graphIndex(w),
    registry = indexSteps(specs);

  const globals = context.map((f) => ({
    ...f,
    source: '$context',
    sourceName: 'Application',
  }));

  return (id: string): Array<Variable> => {
    if (w.mode === 'machine') {
      return globals;
    }

    const result = [...globals],
      seen = new Set([id]);

    let current = nodes.get(id);

    while (current) {
      const parents = incoming.get(current.id) ?? [];

      if (!parents.length && registry.resolve(current)?.kind === 'trigger') {
        return result;
      }

      if (parents.length !== 1 || seen.has(parents[0]!.source)) {
        break;
      }

      current = nodes.get(parents[0]!.source);

      if (!current) {
        break;
      }

      seen.add(current.id);
      const spec = registry.resolve(current);

      if (
        !spec ||
        spec.unavailable ||
        spec.accepts?.(current.config) === false
      ) {
        break;
      }

      for (const field of spec.fields?.(current.config) ?? []) {
        result.push({ ...field, source: current.id, sourceName: current.name });
      }
    }

    return globals;
  };
}

export function connectionProblem(
  w: Workflow,
  catalog: Catalog,
  ...[link, replace, transitionPolicy, permissions]: [
    link: Link,
    replace?: string,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>,
  ]
) {
  return checkConnection(
    w,
    catalog,
    replace,
    transitionPolicy,
    permissions,
  )(link);
}

export function checkConnection(
  w: Workflow,
  catalog: Catalog,
  ...[replace, transitionPolicy, permissions]: [
    replace?: string,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>,
  ]
) {
  const edges = w.edges.filter((e) => e.id !== replace);
  const { nodes, outgoing, incoming } = graphIndex({ ...w, edges });
  const specs = indexSteps(catalog);

  return (link: Link) => {
    const source = nodes.get(link.source),
      target = nodes.get(link.target);

    if (!source || !target) {
      return 'Choose two existing steps';
    }

    if (source === target) {
      return 'Choose a different destination';
    }

    const ports = (n: Step) => portList(specs.resolve(n), n);

    if (
      !ports(source).outputs.some((p) => p.id === link.output) ||
      !ports(target).inputs.some((p) => p.id === link.input)
    ) {
      return 'Select available ports';
    }

    if (
      w.mode === 'automation' &&
      (specs.resolve(source)?.kind === 'end' ||
        specs.resolve(target)?.kind === 'trigger')
    ) {
      return 'Triggers start a path and end steps finish it';
    }

    const siblings = outgoing.get(link.source) ?? [];

    if (w.mode === 'machine') {
      const rules = transitionRules(link, transitionPolicy, permissions);

      if (rules && !rules.permissions.length) {
        return 'Transition unavailable';
      }

      return siblings.some((e) => e.target === link.target)
        ? 'Transition already declared'
        : undefined;
    }

    if (siblings.some((e) => e.output === link.output)) {
      return 'Reconnect the existing route or add a branch';
    }

    if (incoming.has(link.target)) {
      return 'Joins are unsupported. Choose a step with no incoming route';
    }

    if (reachable(outgoing, link.target).has(link.source)) {
      return 'This would create an automation cycle';
    }
  };
}

export function validateWorkflow(
  w: Workflow,
  catalog: Catalog,
  ...[context = [], extra, transitionPolicy, permissions]: [
    context?: Array<Field>,
    extra?: (w: Workflow) => Array<Issue>,
    transitionPolicy?: TransitionPolicy,
    permissions?: ReadonlyArray<string>,
  ]
) {
  const registry = indexSteps(catalog);
  const problems = registry.issues;
  const ids = new Set<string>();

  const { nodes, outgoing, incoming } = graphIndex(w);
  const machine = w.mode === 'machine';

  const roots = w.nodes.filter((n) =>
    machine ? n.id === w.initial : registry.resolve(n)?.kind === 'trigger',
  );

  if (roots.length !== 1) {
    problems.push(
      issue(machine ? 'Choose one initial state' : 'Add exactly one trigger'),
    );
  }

  if (machine && !w.edges.length) {
    problems.push(issue('Declare at least one transition'));
  }

  if (!w.name.trim()) {
    problems.push(issue('Name this workflow'));
  }

  const seen = roots.length
    ? reachable(outgoing, roots[0]!.id)
    : new Set<string>();

  const variables = variableResolver(w, catalog, context);
  const allPorts = new Map<string, Ports>();

  for (const n of w.nodes) {
    const fail = (message: string, field?: string) =>
      problems.push({ ...issue(message, field), node: n.id });

    if (!identifier(n.id) || ids.has(n.id)) {
      fail('Restore a unique step ID');
    }

    ids.add(n.id);

    if (!n.name.trim()) {
      fail('Enter a step name', 'name');
    }

    const spec = registry.resolve(n);

    if (!spec) {
      fail('Restore the ' + n.type + ' registration for version ' + n.version);
      continue;
    }

    if (spec.accepts?.(n.config) === false) {
      fail(
        'Unsupported configuration. Restore the original registration or reset this step',
      );

      continue;
    }

    if (spec.unavailable) {
      fail(spec.unavailable);
    }

    if (machine !== (spec.kind === 'state')) {
      fail('Replace this step with a compatible type');
    }

    if (!seen.has(n.id)) {
      fail('Connect this step to a reachable path');
    }

    const ports = portList(spec, n);
    allPorts.set(n.id, ports);

    for (const side of [ports.inputs, ports.outputs]) {
      if (
        side.some((p) => !identifier(p.id)) ||
        new Set(side.map((p) => p.id)).size !== side.length
      ) {
        fail('Define unique, non-empty port IDs');
      }
    }

    const routes = outgoing.get(n.id) ?? [];

    if (machine) {
      if (new Set(routes.map((e) => e.target)).size < routes.length) {
        fail('Remove duplicate transitions');
      }
    } else {
      if ((incoming.get(n.id)?.length ?? 0) > 1) {
        fail('Remove the join. Each step accepts one path');
      }

      if (spec.kind === 'trigger' && incoming.has(n.id)) {
        fail('Triggers cannot have inputs');
      }

      if (spec.kind === 'end' && routes.length) {
        fail('End steps cannot have outputs');
      }

      const branch =
        ['condition', 'branch', 'approval'].includes(spec.kind) ||
        ports.outputs.length > 1;

      if (
        branch &&
        (ports.outputs.length < 2 ||
          !ports.outputs.at(-1)?.fallback ||
          ports.outputs.filter((p) => p.fallback).length !== 1)
      ) {
        fail('Declare ordered outcomes with one final fallback');
      }

      if (spec.kind === 'trigger' && !routes.length) {
        fail('Connect the trigger to a step');
      }

      for (const port of ports.outputs) {
        const count = routes.filter((e) => e.output === port.id).length;

        if (count > 1) {
          fail('Only one route per outcome is supported');
        }

        if (branch && !count) {
          fail('Connect ' + (port.label ?? port.id));
        }
      }
    }

    const refs = references(n.config);

    if (refs.length || spec.validate) {
      const fields = variables(n.id);

      for (const r of refs) {
        if (!fields.some((f) => f.source === r.source && f.id === r.field)) {
          fail('Replace unavailable input ' + r.source + ' / ' + r.field);
        }
      }

      try {
        for (const p of spec.validate?.(n.config, fields, n) ?? []) {
          problems.push({ ...p, node: n.id });
        }
      } catch {
        fail('Review invalid configuration');
      }
    }
  }

  for (const e of w.edges) {
    const fail = (message: string) =>
      problems.push({ ...issue(message), edge: e.id });

    if (!identifier(e.id) || ids.has(e.id)) {
      fail('Restore a unique connection ID');
    }

    ids.add(e.id);

    if (e.target === e.source) {
      fail('A transition cannot target itself');
    }

    if (!nodes.has(e.source) || !nodes.has(e.target)) {
      fail('Reconnect missing endpoint');
    } else if (
      !allPorts.get(e.source)?.outputs.some((p) => p.id === e.output) ||
      !allPorts.get(e.target)?.inputs.some((p) => p.id === e.input)
    ) {
      fail('Reconnect unavailable port');
    }

    if (machine) {
      const rules = transitionRules(e, transitionPolicy, permissions);

      if (rules && !rules.permissions.length) {
        fail('Transition unavailable. Reconnect or disconnect it');
      } else if (!e.permission?.trim()) {
        fail('Choose a transition permission');
      } else if (
        rules &&
        !rules.permissions.some(({ id }) => id === e.permission)
      ) {
        fail('Replace unavailable transition permission');
      }

      if (rules?.requireGuard && !e.guard?.trim()) {
        fail('Choose a transition guard');
      } else if (
        e.guard &&
        rules?.guards &&
        !rules.guards.some(({ id }) => id === e.guard)
      ) {
        fail('Replace unavailable transition guard');
      }
    }
  }

  if (!machine) {
    const degree = new Map(
      w.nodes.map((n) => [n.id, incoming.get(n.id)?.length ?? 0]),
    );

    const queue = new Set(
      w.nodes.filter((n) => !degree.get(n.id)).map((n) => n.id),
    );

    for (const id of queue) {
      for (const e of outgoing.get(id) ?? []) {
        const count = (degree.get(e.target) ?? 0) - 1;
        degree.set(e.target, count);

        if (!count) {
          queue.add(e.target);
        }
      }
    }

    const loop = w.nodes.find(
      (n) =>
        !queue.has(n.id) &&
        incoming.get(n.id)?.every((e) => nodes.has(e.source)),
    );

    if (loop) {
      problems.push({
        ...issue('Break the cycle or repair its incoming path'),
        node: loop.id,
      });
    }
  }

  return problems.concat(extra?.(w) ?? []);
}
