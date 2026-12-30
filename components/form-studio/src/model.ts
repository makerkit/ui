import {
  listStudioRuleOperands,
  studioLayoutOf,
  applyStudioCommands,
  inspectStudioFallthroughChanges,
  type StudioFieldAddress,
  type StudioFieldScope,
  type AuthoringDraft,
  type StudioCommand,
} from '@makerkit/forms-client/authoring';
import type { CSSProperties, ReactNode, RefObject } from 'react';

import {
  listFields,
  type Step,
  type Branch,
  type FlowField,
  type FlowDefinition,
  type Condition,
  type CustomFields,
  type Appearance,
  type Theme,
} from '@kit/forms/model';

import { plainLabel } from './labels';

export { title } from './labels';
export {
  createStudioScenarios,
  prepareStudioPublication,
  setStudioFixtureAnswer,
  listStudioRuleOperands,
  createStudioRuleClause,
  inspectStudioRoutes,
  inspectStudioFallthroughChanges,
  inspectStudioDefinition,
  studioFieldsAt,
  studioLayoutOf,
  planStudioPlacement,
  locateStudioDiagnostic,
  inspectStudioFieldRemoval,
  inspectStudioFieldDecisions,
  createAuthoringDraft,
  previewStudioDefinition,
  previewStudioFinalization,
  listStudioConditionSources,
  type AuthoringSnapshot,
  type AuthoringCandidate,
  type AuthoringEditResult,
  type AuthoringRemote,
  type AuthoringReconcileResult,
  type AuthoringDraft,
  type AuthoringDraftOptions,
  type StudioPreviewOptions,
  type StudioConditionSource,
  type StudioCommand,
  type StudioCutover,
  type StudioDiagnosticTarget,
  type StudioFallthroughChange,
  type StudioFieldAddress,
  type StudioFieldDecision,
  type StudioFieldScope,
  type StudioIdentityChange,
  type StudioOutlineField,
  type StudioOutlineStep,
  type StudioPlacement,
  type StudioPlacementResult,
  type StudioPlacementSource,
  type StudioReference,
  type StudioRoutePage,
  type StudioRuleOperand,
  type StudioRuleOperator,
  type StudioScenario,
  type StudioScenarios,
  type StudioScenariosOptions,
  type StudioScenariosSnapshot,
  applyStudioCommands,
  compareDefinitions,
  inspectDefinitionDependencies,
} from '@makerkit/forms-client/authoring';
export * from './templates';
export {
  createStudioDocument,
  documentPage,
  planDocumentEdit,
  type StudioDocument,
} from './studio-document';
export type {
  FlowField,
  FlowDefinition,
  Step,
  Branch,
  Condition,
} from '@kit/forms/model';
export type Selection = StudioFieldScope & { fieldId?: string };
export type Tool = {
  name: string;
  command: string;
  create: (id: string) => FlowField;
};
export type Presentation = {
  layouts?: import('@kit/forms/model').FormLayouts;
  theme: Theme;
  appearance: Record<string, Appearance>;
};
export type Layout = {
  positions: Record<string, { x: number; y: number }>;
  viewport?: { x: number; y: number; zoom: number };
};
/** The panes share the active editor session, drag surface and selection. */
export type DesignLayout = (
  parts: {
    studio: Studio;
    surface: RefObject<HTMLElement | null>;
    /** Spread on the pane container to keep responsive tracks and outline resizing. */
    gridProps: { className: string; style: CSSProperties | undefined };
    outline: ReactNode;
    canvas: ReactNode;
    inspector: ReactNode;
  },
  defaults: ReactNode,
) => ReactNode;

export type Studio = {
  /** The session. Read `store.get()` when acting outside a render. */
  store: import('./store').StudioStore;
  /** Apply a planned edit as one undo step and report why it was refused. */
  commit: (
    edit: import('./contracts').DocumentEdit,
    options?: { version?: number; linked?: boolean },
  ) => boolean;
  media?: import('./contracts').MediaAdapter;
  /** Switch modes, keeping the selection. Absent outside FormBuilder. */
  go?: (view: import('./contracts').StudioView) => void;
  draft: AuthoringDraft;
  definition: FlowDefinition;
  extensions: CustomFields;
  selection: Selection;
  step: Step;
  tools: Array<Tool>;
  samples?: import('@kit/forms/model').FieldOptions;
  isolated?: string | undefined;
  isolate?: (id?: string) => void;
  block?: string | undefined;
  focusBlock?: (id: string) => void;
  layer?:
    | 'input'
    | 'label'
    | 'help'
    | 'action'
    | `choice:${string}`
    | number
    | null;
  select: (selection: Selection, layer?: Studio['layer']) => void;
  apply: (
    commands: ReadonlyArray<StudioCommand>,
    next?: Selection,
    ...options: [version?: number, presentation?: Presentation, typing?: string]
  ) => boolean;
  report: (message: string) => void;
  edit: () => void;
  logic?: () => void;
  action?: () => void;
  presentation: Presentation;
  style: (p: Presentation) => void;
  renderNode?: (step: Step) => ReactNode;
};
export function uid(prefix = 'q') {
  return prefix + '_' + crypto.randomUUID().slice(0, 12);
}
export function newPage(id = uid('page'), name = 'New page'): Step {
  return { id, fields: [], layout: [{ type: 'heading', text: name }] };
}
export function replaceStep(
  d: FlowDefinition,
  step: Step,
): Array<StudioCommand> {
  const before = d.steps[d.steps.findIndex((x) => x.id === step.id) + 1]?.id;

  return [
    { type: 'step.remove', stepId: step.id },
    { type: 'step.insert', step, ...(before && { before }) },
  ];
}
export function restoreSteps(
  d: FlowDefinition,
  next: FlowDefinition,
): Array<StudioCommand> {
  return [
    ...d.steps.map((step) => ({
      type: 'step.remove' as const,
      stepId: step.id,
    })),
    ...next.steps.map((step) => ({ type: 'step.insert' as const, step })),
  ];
}
// Keep the field identity and only offer conversions whose settings map
// to the destination. Stack validates external dependencies in the same edit.
export function convertQuestion(
  field: FlowField,
  tool: Tool,
): FlowField | undefined {
  const next = tool.create(field.id);

  if (field.type === next.type) {
    return;
  }

  const pairs = [
    [
      'text',
      'email',
      'url',
      'date',
      'time',
      'number',
      'decimal',
      'boolean',
      'rating',
    ],
    ['choice', 'multi_choice'],
    ['lookup', 'multi_lookup'],
  ];

  if (
    !pairs.some(
      (group) => group.includes(field.type) && group.includes(next.type),
    )
  ) {
    return;
  }

  const result = { ...next, label: field.label };

  for (const key of [
    'required',
    'requiredWhen',
    'visibleWhen',
    'options',
    'source',
  ] as const) {
    if (key in field) {
      Object.assign(result, { [key]: Reflect.get(field, key) });
    }
  }

  return result;
}
export function turnInto(
  s: Studio,
  target: StudioFieldAddress,
  ...[field, tool, version]: [field: FlowField, tool: Tool, version?: number]
) {
  const converted = convertQuestion(field, tool);

  if (!converted) {
    return false;
  }

  const key = JSON.stringify([...(target.groups ?? []), field.id]);
  const appearance = { ...s.presentation.appearance };

  if (appearance[key]) {
    const { variant: _, advance: __, ...keep } = appearance[key];
    appearance[key] = keep;
  }

  return s.apply(typeChange(s.definition, target, converted), target, version, {
    ...s.presentation,
    appearance,
  });
}

export function typeChange(
  d: FlowDefinition,
  target: StudioFieldAddress,
  field: FlowField,
): Array<StudioCommand> {
  const step = d.steps.find((s) => s.id === target.stepId)!;
  const { fieldId, ...into } = target;
  let fields = step.fields;

  for (const id of into.groups ?? []) {
    const f = fields.find((x) => x.id === id);

    if (f?.type !== 'repeat') {
      return [];
    }

    fields = f.fields;
  }

  const before = fields[fields.findIndex((f) => f.id === fieldId) + 1]?.id;

  const commands: Array<StudioCommand> = [
    { type: 'field.remove', target },
    { type: 'field.insert', into, field, ...(before && { before }) },
  ];

  if (!into.groups?.length) {
    commands.push({
      type: 'layout.replace',
      stepId: step.id,
      layout: studioLayoutOf(step),
    });
  }

  return commands;
}
export function reviewEdit(
  d: FlowDefinition,
  commands: ReadonlyArray<StudioCommand>,
  extensions: CustomFields,
) {
  const checked = applyStudioCommands(d, commands, extensions);

  if (!checked.ok) {
    return checked;
  }

  return {
    ok: true as const,
    value: checked.value,
    changes: inspectStudioFallthroughChanges(d, checked.value),
  };
}
export function routeEdit(
  d: FlowDefinition,
  from: string,
  ...[to, index]: [to: Branch['to'], index?: number]
): Array<StudioCommand> {
  const step = d.steps.find((s) => s.id === from);

  if (
    !step ||
    (typeof to === 'string' &&
      !d.steps.slice(d.steps.indexOf(step) + 1).some((s) => s.id === to))
  ) {
    throw Error(
      'Choose a later step. Stack does not allow cycles or backward routes.',
    );
  }

  if (
    to &&
    typeof to === 'object' &&
    !d.outcomes?.some((o) => o.id === to.outcome)
  ) {
    throw Error('Choose an ending of this form.');
  }

  const branches = [...(step.branches ?? [])];

  if (index === undefined) {
    const operand = listStudioRuleOperands(d, { stepId: from })[0];

    if (!operand) {
      throw Error('Add a question before creating a conditional route.');
    }

    branches.push({ when: { ...operand.reference, op: 'present' }, to });
  } else {
    const branch = branches[index];

    if (!branch) {
      throw Error(
        'Default routes follow page order. Reorder pages or add a condition.',
      );
    }

    branches[index] = { ...branch, to };
  }

  return [{ type: 'step.branches', stepId: from, branches }];
}
export const operators = {
  equals: 'is',
  present: 'is answered',
  empty: 'is empty',
  includes: 'includes',
  lt: '<',
  gt: '>',
  lte: '≤',
  gte: '≥',
};
const opposites: Record<string, string> = {
  equals: 'is not',
  present: 'is not answered',
  empty: 'is answered',
  includes: 'does not include',
  lt: '≥',
  gt: '≤',
  lte: '>',
  gte: '<',
};

export function describe(d: FlowDefinition, c: Condition): string {
  // “Budget is not High” instead of “not Budget is High”.
  if ('condition' in c && c.op === 'not') {
    const inner = c.condition;
    const op = 'op' in inner ? inner.op : 'equals';

    if ('field' in inner && opposites[op]) {
      return describeRule(d, inner, opposites[op]);
    }
  }

  return describeRule(d, c);
}

function describeRule(d: FlowDefinition, c: Condition, verb?: string): string {
  if ('conditions' in c) {
    return (
      '(' +
      c.conditions
        .map((x) => describe(d, x))
        .join(c.op === 'all' ? ' and ' : ' or ') +
      ')'
    );
  }

  if ('condition' in c) {
    return c.op.replaceAll('_', ' ') + ' ' + describe(d, c.condition);
  }

  const fields = listFields(d);

  if ('left' in c) {
    const name = (id: string) =>
      plainLabel(d, fields.find((x) => x.id === id)?.label ?? id);

    return [
      name(c.left.field),
      operators[c.comparison as keyof typeof operators] ?? c.comparison,
      name(c.right.field),
    ].join(' ');
  }

  const f = (c.source === 'context' ? d.context : fields)?.find(
    (x) => x.id === c.field,
  );

  const label = plainLabel(d, f?.label ?? c.field);
  const op = 'op' in c ? c.op : 'equals';

  const text =
    verb ??
    (Object.hasOwn(operators, op)
      ? operators[op as keyof typeof operators]
      : op.replaceAll('_', ' '));

  // Rules read back in the respondent's words, not in stored values.
  const say = (answer: unknown) => {
    if (answer === true) {
      return 'Yes';
    }

    if (answer === false) {
      return 'No';
    }

    const id = String(answer);

    return (
      (f && 'options' in f && f.options.find((x) => x.id === id)?.label) || id
    );
  };

  let value = '';

  if ('equals' in c) {
    value = say(c.equals);
  }

  if ('value' in c) {
    value = say(c.value);
  }

  if ('values' in c) {
    value = c.values.map(say).join(', ');
  }

  if ('min' in c) {
    value = c.min + ' – ' + c.max;
  }

  return [label, text, value].join(' ').trim();
}
