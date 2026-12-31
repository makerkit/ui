export type AgentStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'skipped'
  | 'failed'
  | 'blocked';

export interface AgentPlanStep {
  id: string;
  title: string;
  description?: string;
  status?: AgentStepStatus;
  dependsOn?: ReadonlyArray<string>;
  locked?: boolean;
}

export type PlanMutation =
  | { type: 'add'; step: AgentPlanStep }
  | {
      type: 'edit';
      original: AgentPlanStep;
      changes: Pick<AgentPlanStep, 'title' | 'description' | 'dependsOn'>;
    }
  | { type: 'move'; id: string; direction: 'up' | 'down' }
  | { type: 'remove'; id: string };

export type PlanProblem =
  | 'duplicate'
  | 'missing'
  | 'order'
  | 'empty'
  | 'dependency';

function editable(step: AgentPlanStep) {
  return !step.locked && (!step.status || step.status === 'pending');
}

/** Validate the supplied order. Missing prerequisites, cycles and ambiguous IDs must be resolved by the owner. */
export function inspectPlan(steps: ReadonlyArray<AgentPlanStep>) {
  const ids = new Map<string, number>();
  const used = new Set<string>();
  let problem: PlanProblem | null = null;
  let completed = 0;

  for (const [index, step] of steps.entries()) {
    if (!step.id.trim() || !step.title.trim()) {
      problem ??= 'empty';
    }

    if (ids.has(step.id)) {
      problem ??= 'duplicate';
    }

    ids.set(step.id, index);

    if (step.status === 'completed') {
      completed++;
    }
  }

  for (const [index, step] of steps.entries()) {
    const seen = new Set<string>();

    for (const id of step.dependsOn ?? []) {
      const preceding = ids.get(id);

      if (preceding === undefined) {
        problem ??= 'missing';
      } else if (preceding >= index) {
        problem ??= 'order';
      }

      if (seen.has(id)) {
        problem ??= 'dependency';
      }

      seen.add(id);
      used.add(id);
    }
  }

  function controls(id: string) {
    const index = ids.get(id) ?? -1;
    const step = steps[index];
    const before = steps[index - 1];
    const after = steps[index + 1];
    const edit = !problem && !!step && editable(step);

    return {
      edit,
      remove: edit && !used.has(id),
      up:
        edit &&
        !!before &&
        editable(before) &&
        !step.dependsOn?.includes(before.id),
      down:
        edit && !!after && editable(after) && !after.dependsOn?.includes(id),
    };
  }

  function find(id: string) {
    const index = ids.get(id);
    return index === undefined ? undefined : steps[index];
  }

  return { problem, completed, total: steps.length, controls, find };
}

export function samePlanStep(
  base: AgentPlanStep,
  step: AgentPlanStep | undefined,
) {
  if (
    !step ||
    step.id !== base.id ||
    step.title !== base.title ||
    step.description !== base.description ||
    step.locked !== base.locked ||
    step.status !== base.status
  ) {
    return false;
  }

  const previous = base.dependsOn ?? [];
  const current = step.dependsOn ?? [];

  return (
    previous.length === current.length &&
    previous.every((id, i) => current[i] === id)
  );
}

/** Apply a single draft intent to the freshest authorized snapshot, or return null when no longer valid. */
export function changePlan(
  steps: ReadonlyArray<AgentPlanStep>,
  change: PlanMutation,
): Array<AgentPlanStep> | null {
  const plan = inspectPlan(steps);

  if (plan.problem) {
    return null;
  }

  const next = [...steps];

  if (change.type === 'add') {
    if (!editable(change.step)) {
      return null;
    }

    next.push(change.step);
  } else {
    const id = change.type === 'edit' ? change.original.id : change.id;
    const permissions = plan.controls(id);
    const index = next.findIndex((row) => row.id === id);
    const step = next[index];

    if (!step || !permissions.edit) {
      return null;
    }

    if (change.type === 'edit') {
      if (!samePlanStep(change.original, step)) {
        return null;
      }

      const { title, description, dependsOn } = change.changes;
      const updated = { ...step, title };

      if (description !== undefined) {
        updated.description = description;
      }

      if (dependsOn !== undefined) {
        updated.dependsOn = dependsOn;
      }

      next[index] = updated;
    } else if (change.type === 'remove') {
      if (!permissions.remove) {
        return null;
      }

      next.splice(index, 1);
    } else {
      if (!permissions[change.direction]) {
        return null;
      }

      next.splice(index, 1);
      next.splice(index + (change.direction === 'up' ? -1 : 1), 0, step);
    }
  }

  return inspectPlan(next).problem ? null : next;
}

export type AgentChoiceRule<Value extends string> = {
  options: ReadonlyArray<{ value: Value; disabled?: boolean }>;
  min?: number;
  max?: number;
};

/** Validate against the current option catalog on every render and before submission. */
export function checkAgentChoices<Value extends string>(
  selected: ReadonlyArray<Value>,
  { options, min = 1, max = options.length }: AgentChoiceRule<Value>,
) {
  const allowed = new Map(options.map((option) => [option.value, option]));
  const chosen = new Set(selected);

  if (allowed.size !== options.length || chosen.size !== selected.length) {
    return 'duplicate';
  }

  if (
    !Number.isSafeInteger(min) ||
    !Number.isSafeInteger(max) ||
    min < 0 ||
    max < 0
  ) {
    return 'limits';
  }

  if (selected.some((id) => !allowed.has(id) || allowed.get(id)?.disabled)) {
    return 'unavailable';
  }

  if (max < min || options.filter((item) => !item.disabled).length < min) {
    return 'limits';
  }

  if (selected.length < min) {
    return 'few';
  }

  if (selected.length > max) {
    return 'many';
  }

  return null;
}
