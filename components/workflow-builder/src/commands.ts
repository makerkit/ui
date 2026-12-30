import {
  connectionProblem,
  graphIndex,
  indexSteps,
  portList,
  validateWorkflow,
  record,
  reachable,
  type Config,
  type Step,
  type Json,
  type Draft,
  type Workflow,
  type Link,
  type Point,
  type Layout,
  type Catalog,
} from './definition';
export type Dimensions = Record<string, { width: number; height: number }>;
// Build a spanning forest in declaration order. Cross and back edges don't affect ranks.
export function arrange(
  w: Workflow,
  direction: Layout['direction'] = 'down',
  sizes: Dimensions = {},
): Layout {
  const { nodes, incoming, outgoing } = graphIndex(w),
    visited = new Set<string>();

  const positions: Record<string, Point> = {};
  const right = direction === 'right';

  const depth: Array<number> = [],
    levels = new Map<string, number>();

  let lane = 0;

  function visit(id: string, level: number) {
    if (visited.has(id) || !nodes.has(id)) {
      return;
    }

    visited.add(id);
    levels.set(id, level);
    const { width = 244, height = 56 } = sizes[id] ?? {};
    const forkGap = (outgoing.get(id)?.length ?? 0) > 1 ? 32 : 0;
    const gap = w.mode === 'machine' ? 48 : forkGap;

    depth[level] = Math.max(
      depth[level] ?? 0,
      right ? width : Math.max(height, 56) + gap,
    );

    const start = lane,
      span = right ? height : width;

    for (const edge of outgoing.get(id) ?? []) {
      visit(edge.target, level + 1);
    }

    lane = Math.max(lane, start + span + 48);
    const center = (start + lane - 48 - span) / 2;
    positions[id] = right ? { x: 0, y: center } : { x: center, y: 0 };
  }

  if (w.mode === 'machine') {
    visit(w.initial, 0);
  }

  for (const n of w.nodes) {
    if (!incoming.has(n.id)) {
      visit(n.id, 0);
    }
  }

  for (const n of w.nodes) {
    visit(n.id, 0);
  }

  let offset = 0;

  const offsets = depth.map((size) => {
    const x = offset;
    offset += size + (right ? 134 : 28);
    return x;
  });

  for (const [id, level] of levels) {
    positions[id]![right ? 'x' : 'y'] = offsets[level]!;
  }

  return { direction, positions };
}
function remap(value: Json, ids: Map<string, string>): Json {
  if (Array.isArray(value)) {
    return value.map((v) => remap(v, ids));
  }

  if (!record(value)) {
    return value;
  }

  const result: Config = Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, remap(v, ids)]),
  );

  if (value.kind === 'variable' && typeof value.source === 'string') {
    result.source = ids.get(value.source) ?? value.source;
  }

  return result;
}
export type Command =
  | { kind: 'move'; positions: Record<string, Point> }
  | { kind: 'arrange'; direction: Layout['direction']; sizes?: Dimensions }
  | { kind: 'add'; node: Step; position: Point; after?: Link }
  | { kind: 'edit'; node: Step }
  | { kind: 'connect' | 'reconnect'; edge: Link }
  | { kind: 'insert'; node: Step; edge: string; newId: string }
  | { kind: 'delete'; ids: Array<string> }
  | { kind: 'duplicate'; ids: Array<string>; fresh: () => string; from?: Draft }
  | {
      kind: 'earlier';
      id: string;
      context?: Array<import('./definition').Field>;
    }
  | { kind: 'initial'; id: string }
  | { kind: 'replace'; draft: Draft };
export type StepCreation = {
  operation: 'add' | 'insert' | 'duplicate' | 'paste';
  steps: ReadonlyArray<Pick<Step, 'type' | 'version'>>;
  edge?: string;
  source?: string;
  output?: string;
};
/** An authoring rule for new steps. Validate the full definition separately. */
export type StepCreationPolicy = (
  creation: Readonly<StepCreation>,
  definition: Workflow,
) => string | undefined;
export class StepCreationError extends Error {}

export function stepCreationProblem(
  definition: Workflow,
  creation: StepCreation,
  policy?: StepCreationPolicy,
) {
  if (!policy) {
    return;
  }

  try {
    const reason = policy(
      {
        ...creation,
        steps: creation.steps.map(({ type, version }) => ({ type, version })),
      },
      definition,
    );

    if (reason === undefined || reason) {
      return reason;
    }
  } catch {
    // A policy lookup failure must not authorize the edit.
  }

  return 'Step creation unavailable';
}

export function applyCommand(
  d: Draft,
  catalog: Catalog,
  ...[cmd, creationPolicy]: [cmd: Command, creationPolicy?: StepCreationPolicy]
): Draft {
  const { definition: w, layout } = d;
  const positions = { ...layout.positions };

  const edit = (changes: Partial<Pick<Workflow, 'nodes' | 'edges'>>) => ({
    definition: { ...w, ...changes },
    layout: { ...layout, positions },
  });

  function connect(base: Workflow, edge: Link, replace?: string) {
    const error = connectionProblem(base, catalog, edge, replace);

    if (error) {
      throw Error(error);
    }

    if (
      !replace &&
      [...base.edges, ...base.nodes].some((n) => n.id === edge.id)
    ) {
      throw Error('Duplicate ID');
    }

    if (replace && !base.edges.some((e) => e.id === replace)) {
      throw Error('Connection no longer exists');
    }

    return replace
      ? base.edges.map((e) => (e.id === replace ? edge : e))
      : [...base.edges, edge];
  }

  switch (cmd.kind) {
    case 'replace':
      return restoreDraft(d, cmd.draft);
    case 'move':
      return {
        ...d,
        layout: { ...layout, positions: { ...positions, ...cmd.positions } },
      };
    case 'arrange':
      return { ...d, layout: arrange(w, cmd.direction, cmd.sizes) };
    case 'earlier': {
      const next = moveEarlier(d, catalog, cmd.id, cmd.context);

      if (!next) {
        throw Error('Choose adjacent linear steps without dependent inputs');
      }

      return next;
    }
    case 'initial':
      if (w.mode !== 'machine' || !w.nodes.some((n) => n.id === cmd.id)) {
        throw Error('Select an existing state');
      }

      return { ...d, definition: { ...w, initial: cmd.id } };
    case 'edit':
      return edit({
        nodes: w.nodes.map((n) => (n.id === cmd.node.id ? cmd.node : n)),
      });
    case 'connect':
    case 'reconnect':
      return edit({
        edges: connect(
          w,
          cmd.edge,
          cmd.kind === 'reconnect' ? cmd.edge.id : undefined,
        ),
      });
    case 'delete': {
      const ids = new Set(cmd.ids);

      for (const id of ids) {
        delete positions[id];
      }

      return edit({
        nodes: w.nodes.filter((n) => !ids.has(n.id)),
        edges: w.edges.filter(
          (e) => ![e.id, e.source, e.target].some((id) => ids.has(id)),
        ),
      });
    }
    case 'add':
    case 'insert': {
      const n = cmd.node;

      const problem = stepCreationProblem(
        w,
        cmd.kind === 'insert'
          ? { operation: 'insert', edge: cmd.edge, steps: [n] }
          : {
              operation: 'add',
              steps: [n],
              ...(cmd.after && {
                source: cmd.after.source,
                output: cmd.after.output,
              }),
            },
        creationPolicy,
      );

      if (problem) {
        throw new StepCreationError(problem);
      }

      if ([...w.nodes, ...w.edges].some((v) => v.id === n.id)) {
        throw Error('Duplicate ID');
      }

      const nodes = [...w.nodes, n];

      if (cmd.kind === 'add') {
        positions[n.id] = cmd.position;
        const edges = cmd.after ? connect({ ...w, nodes }, cmd.after) : w.edges;
        const next = edit({ nodes, edges });

        if (next.definition.mode === 'machine' && !w.nodes.length) {
          next.definition.initial = n.id;
        }

        return next;
      }

      const edge = w.edges.find((e) => e.id === cmd.edge);

      const { inputs, outputs } = portList(indexSteps(catalog).resolve(n), n);

      if (
        !edge ||
        inputs.length !== 1 ||
        outputs.length !== 1 ||
        w.mode === 'machine'
      ) {
        throw Error('Insert a step with one input and one output');
      }

      const edges = connect(
        { ...w, nodes },
        { ...edge, target: n.id, input: inputs[0]!.id },
        edge.id,
      );

      const next = connect(
        { ...w, nodes, edges },
        {
          id: cmd.newId,
          source: n.id,
          target: edge.target,
          input: edge.input,
          output: outputs[0]!.id,
        },
      );

      const down = layout.direction === 'down',
        at = positions[edge.target] ?? { x: 0, y: 0 };

      positions[n.id] = at;

      for (const id of reachable(graphIndex(w).outgoing, edge.target)) {
        const p = positions[id];

        if (p) {
          positions[id] = {
            x: p.x + (down ? 0 : 342),
            y: p.y + (down ? 148 : 0),
          };
        }
      }

      return edit({ nodes, edges: next });
    }
    case 'duplicate': {
      const from = cmd.from ?? d;

      const subset = from.definition.nodes.filter((n) =>
        cmd.ids.includes(n.id),
      );

      const problem = stepCreationProblem(
        w,
        {
          operation: cmd.from ? 'paste' : 'duplicate',
          steps: subset,
        },
        creationPolicy,
      );

      if (problem) {
        throw new StepCreationError(problem);
      }

      const ids = new Map(subset.map((n) => [n.id, cmd.fresh()]));

      const nodes = subset.map((n) => {
        const id = ids.get(n.id)!,
          p = from.layout.positions[n.id] ?? { x: 0, y: 0 };

        positions[id] = { x: p.x + 58, y: p.y + 56 };

        return {
          ...n,
          id,
          name: n.name + ' copy',
          config: remap(n.config, ids) as Config,
        };
      });

      const edges = from.definition.edges
        .filter((e) => ids.has(e.source) && ids.has(e.target))
        .map((e) => ({
          ...e,
          id: cmd.fresh(),
          source: ids.get(e.source)!,
          target: ids.get(e.target)!,
        }));

      const all = [...w.nodes, ...w.edges, ...nodes, ...edges];

      if (new Set(all.map((a) => a.id)).size !== all.length) {
        throw Error('Duplicate ID');
      }

      return edit({
        nodes: [...w.nodes, ...nodes],
        edges: [...w.edges, ...edges],
      });
    }
  }
}
export function instantiate(w: Workflow, fresh: () => string): Draft {
  const ids = new Map(w.nodes.map((n) => [n.id, fresh()]));

  const definition: Workflow = {
    ...w,
    id: fresh(),
    revision: '0',
    nodes: w.nodes.map((n) => ({
      ...n,
      id: ids.get(n.id)!,
      config: remap(n.config, ids) as Config,
    })),
    edges: w.edges.map((e) => ({
      ...e,
      id: fresh(),
      source: ids.get(e.source) ?? e.source,
      target: ids.get(e.target) ?? e.target,
    })),
    ...(w.mode === 'machine' ? { initial: ids.get(w.initial) ?? '' } : {}),
  } as Workflow;

  return { definition, layout: arrange(definition) };
}
export type History = {
  past: Array<Draft>;
  present: Draft;
  future: Array<Draft>;
  group?: string;
};
export function history(draft: Draft): History {
  return { past: [], future: [], present: draft };
}
export function advance(
  h: History,
  action: Draft | 'undo' | 'redo',
  group?: string,
): History {
  const { past, present, future } = h;

  if (action === 'undo') {
    return past.length
      ? {
          past: past.slice(0, -1),
          present: past.at(-1)!,
          future: [present, ...future],
        }
      : h;
  }

  if (action === 'redo') {
    return future.length
      ? {
          past: [...past, present],
          present: future[0]!,
          future: future.slice(1),
        }
      : h;
  }

  return {
    past: group && group === h.group ? past : [...past.slice(-79), present],
    present: action,
    future: [],
    ...(group ? { group } : {}),
  };
}
export function restoreDraft(current: Draft, version: Draft): Draft {
  if (
    current.definition.id !== version.definition.id ||
    current.definition.mode !== version.definition.mode
  ) {
    throw Error('Choose a revision of the current workflow');
  }

  const next = structuredClone(version);
  next.definition.revision = current.definition.revision;
  return next;
}
export function compareDrafts(a: Draft, b: Draft) {
  const changes: Array<string> = [];

  const diff = (left: object, right: object, label: string) => {
    const x = new Map(Object.entries(left)),
      y = new Map(Object.entries(right));

    for (const key of new Set([...x.keys(), ...y.keys()])) {
      if (JSON.stringify(x.get(key)) !== JSON.stringify(y.get(key))) {
        changes.push(label + ' · ' + key);
      }
    }
  };

  const { nodes, edges, revision: _a, ...before } = a.definition;
  const { nodes: next, edges: links, revision: _b, ...after } = b.definition;
  diff(before, after, 'Workflow');

  function route(item: Link, steps: Array<Step>) {
    const names = (id: string) =>
      steps.find((step) => step.id === id)?.name ?? 'Missing step';

    return names(item.source) + ' → ' + names(item.target);
  }

  for (const [old, list, kind] of [
    [nodes, next, 'step'],
    [edges, links, 'connection'],
  ] as const) {
    const prior = new Map<string, Step | Link>(old.map((v) => [v.id, v]));

    for (const item of list) {
      const p = prior.get(item.id);
      const name = 'name' in item ? item.name : route(item, next);

      if (!p) {
        changes.push('Added ' + kind + ' · ' + name);
      } else if ('config' in p && 'config' in item) {
        const { config, ...rest } = item,
          { config: prev, ...original } = p;

        diff(prev, config, name + ' configuration');
        diff(original, rest, name);
      } else if ('source' in p && 'source' in item) {
        const { permission: oldAction, ...left } = p;
        const { permission: action, ...right } = item;

        if (oldAction !== action) {
          changes.push(
            name +
              ' · permission · ' +
              (oldAction || 'Unset') +
              ' → ' +
              (action || 'Unset'),
          );
        }

        diff(left, right, name);
      }

      prior.delete(item.id);
    }

    for (const item of prior.values()) {
      changes.push(
        'Removed ' +
          kind +
          ' · ' +
          ('name' in item ? item.name : route(item, nodes)),
      );
    }
  }

  return {
    changes,
    layoutChanged: JSON.stringify(a.layout) !== JSON.stringify(b.layout),
  };
}

// Swap only adjacent, single-port actions. A branch stays attached to its outcome.
// Keep edge identity, labels and metadata on the originating output.
export function moveEarlier(
  d: Draft,
  catalog: Catalog,
  ...[id, context = []]: [
    id: string,
    context?: Array<import('./definition').Field>,
  ]
): Draft | undefined {
  const w = d.definition;

  if (w.mode !== 'automation') {
    return;
  }

  const { nodes, incoming, outgoing } = graphIndex(w);
  const link = incoming.get(id)?.[0];

  if (!link) {
    return;
  }

  const before = incoming.get(link.source)?.[0];

  if (!before) {
    return;
  }

  const first = nodes.get(link.source),
    second = nodes.get(id);

  if (!first || !second) {
    return;
  }

  const specs = indexSteps(catalog);
  const ports = (n: Step) => portList(specs.resolve(n), n);

  const a = ports(first),
    b = ports(second);

  if (
    [a.inputs, a.outputs, b.inputs, b.outputs].some((list) => list.length !== 1)
  ) {
    return;
  }

  const after = outgoing.get(id)?.[0];

  const edges = w.edges.map((e) => {
    if (e === before) {
      return { ...e, target: id, input: b.inputs[0]!.id };
    }

    if (e === link) {
      if (after) {
        return { ...e, target: after.target, input: after.input };
      }

      return {
        ...e,
        source: id,
        target: first.id,
        input: a.inputs[0]!.id,
        output: b.outputs[0]!.id,
      };
    }

    if (e === after) {
      return { ...e, target: first.id, input: a.inputs[0]!.id };
    }

    return e;
  });

  if (!after && (link.meta || link.label || link.guard || link.permission)) {
    return;
  }

  const definition = { ...w, edges };

  if (
    validateWorkflow(definition, catalog, context).some(
      (i) => i.severity === 'error',
    )
  ) {
    return;
  }

  const positions = { ...d.layout.positions };

  const left = positions[first.id],
    right = positions[id];

  if (left && right) {
    positions[first.id] = right;
    positions[id] = left;
  }

  return { definition, layout: { ...d.layout, positions } };
}
