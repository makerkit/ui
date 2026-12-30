import {
  evaluateProgress,
  mediaOf,
  resolveScreen,
  type Answers,
  type AnswerValue,
  type ContextValues,
  type ConversationDesign,
  type ConversationScreen,
  type CustomFields,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import type { DocumentEdit } from './contracts';
import {
  describe,
  studioLayoutOf,
  type Branch,
  type FlowField,
  type Presentation,
  type Step,
} from './model';
import { documentPage, type StudioDocument } from './studio-document';
export {
  type QuestionScreen,
  type EndingScreen,
  type JourneyScreen,
  textOf,
  journeyScreens,
  screenAt,
  screenBlocks,
  selectScreen,
  designOf,
} from './journey-screens';
import {
  type QuestionScreen,
  type JourneyScreen,
  journeyScreens,
  designOf,
} from './journey-screens';

export type Patch<T> = { [K in keyof T]?: T[K] | undefined };

/** An undefined value removes the key, so the screen inherits it again. */
export function patched<T extends object>(
  value: T | undefined,
  patch: Patch<T>,
) {
  const next = { ...value, ...patch } as T;

  for (const key of Object.keys(next)) {
    if (Reflect.get(next, key) === undefined) {
      Reflect.deleteProperty(next, key);
    }
  }

  return next;
}

export function conversationEdit(
  doc: StudioDocument,
  patch: Patch<ConversationDesign>,
): DocumentEdit {
  const { theme } = doc.presentation;

  return {
    commands: [],
    presentation: {
      ...doc.presentation,
      theme: { ...theme, conversation: patched(theme.conversation, patch) },
    },
  };
}

/** Change one block without touching the structure around it. */
function layoutsWith({
  doc,
  step,
  id,
  change,
}: {
  doc: StudioDocument;
  step: Step;
  id: string;
  change: (block: Block) => Block;
}): NonNullable<Presentation['layouts']> {
  const swap = (nodes: Array<Block>): Array<Block> =>
    nodes.map((n) => {
      if (n.id === id) {
        return change(n);
      }

      return n.children ? { ...n, children: swap(n.children) } : n;
    });

  return {
    ...doc.presentation.layouts,
    [step.id]: swap(documentPage(step, doc.presentation).roots),
  };
}

export function designEdit(
  doc: StudioDocument,
  screen: JourneyScreen,
  patch: Patch<ConversationScreen>,
): DocumentEdit {
  const design = doc.presentation.theme.conversation ?? {};
  const next = patched(designOf(doc, screen), patch);

  if (screen.kind === 'question' && screen.plan.group) {
    return {
      commands: [],
      presentation: {
        ...doc.presentation,
        layouts: layoutsWith({
          doc,
          step: screen.step,
          id: screen.plan.group.id,
          change: (n) => ({
            ...n,
            screen: next,
          }),
        }),
      },
    };
  }

  if (screen.kind === 'question') {
    return conversationEdit(doc, {
      questions: { ...design.questions, [screen.key]: next },
    });
  }

  if (screen.kind === 'ending' && screen.outcome) {
    return conversationEdit(doc, {
      outcomes: { ...design.outcomes, [screen.outcome]: next },
    });
  }

  return conversationEdit(doc, { [screen.key]: next });
}

/** Media is inherited as a whole, so a screen takes its own copy of it before
 * anything about it changes there. */
export function mediaEdit(
  doc: StudioDocument,
  screen: JourneyScreen,
  patch: Patch<ConversationScreen>,
): DocumentEdit {
  const own = designOf(doc, screen);
  const design = doc.presentation.theme.conversation;

  return designEdit(
    doc,
    screen,
    own?.art ? patch : { ...mediaOf(resolveScreen(design, own)), ...patch },
  );
}

/** The media target that every screen inherits from. */
export const everywhere = 'all screens';

/** Media that arrives later belongs to the screen it was chosen for, even when
 * another one is open by then. Nothing happens if that screen is gone. */
export function lateMediaEdit(
  doc: StudioDocument,
  target: string,
  patch: Patch<ConversationScreen>,
): DocumentEdit | undefined {
  if (target === everywhere) {
    return conversationEdit(doc, {
      defaults: patched(doc.presentation.theme.conversation?.defaults, patch),
    });
  }

  const screen = journeyScreens(doc).find((x) => x.key === target);
  return screen && mediaEdit(doc, screen, patch);
}

export function fieldEdit(step: string, field: FlowField): DocumentEdit {
  return {
    commands: [
      {
        type: 'field.replace',
        target: { stepId: step, fieldId: field.id },
        field,
      },
    ],
  };
}

export function appearanceEdit(
  doc: StudioDocument,
  field: string,
  patch: Patch<Presentation['appearance'][string]>,
): DocumentEdit {
  const key = JSON.stringify([field]);
  const { appearance } = doc.presentation;

  return {
    commands: [],
    presentation: {
      ...doc.presentation,
      appearance: { ...appearance, [key]: patched(appearance[key], patch) },
    },
  };
}

export function copyEdit(
  doc: StudioDocument,
  step: Step,
  { id, text, rich }: { id: string; text: string; rich: Block['rich'] },
): DocumentEdit {
  const index = documentPage(step, doc.presentation).index.get(id);

  const layout = studioLayoutOf(step).map((n, i) =>
    i === index && n.type !== 'field' ? { ...n, text } : n,
  );

  return {
    commands: [{ type: 'layout.replace', stepId: step.id, layout }],
    ...(rich && {
      presentation: {
        ...doc.presentation,
        layouts: layoutsWith({
          doc,
          step,
          id,
          change: (n) => ({ ...n, rich }),
        }),
      },
    }),
  };
}

/** The block a text-only screen's description becomes once it is typed. */
export const newBody = (step: string) => step + '-text';

export function bodyEdit(
  doc: StudioDocument,
  id: string,
  text: string,
): DocumentEdit {
  const step = doc.definition.steps.find((x) => x.id === id)!;
  const { roots } = documentPage(step, doc.presentation);

  return {
    commands: [
      {
        type: 'layout.replace',
        stepId: id,
        layout: [...studioLayoutOf(step), { type: 'paragraph', text }],
      },
    ],
    presentation: {
      ...doc.presentation,
      layouts: {
        ...doc.presentation.layouts,
        [id]: [...roots, { kind: 'slot', id: newBody(id) }],
      },
    },
  };
}

export type Route = {
  index: number;
  branch: Branch;
  rule: string;
  /** The screen it opens, or undefined when it no longer exists. */
  to: JourneyScreen | undefined;
};

export function destination(
  screens: ReadonlyArray<JourneyScreen>,
  to: Branch['to'],
) {
  if (typeof to === 'string') {
    return screens.find((s) => s.kind === 'question' && s.step.id === to);
  }

  return screens.find(
    (s) => s.kind === 'ending' && (to ? s.outcome === to.outcome : s.primary),
  );
}

/** Branches are decided when a page ends, so they belong to its last screen. */
export function routesOf(
  doc: StudioDocument,
  screens: ReadonlyArray<JourneyScreen>,
  screen: QuestionScreen,
): Array<Route> {
  if (!screen.plan.last) {
    return [];
  }

  return (screen.step.branches ?? []).map((branch, index) => ({
    index,
    branch,
    rule: describe(doc.definition, branch.when),
    to: destination(screens, branch.to),
  }));
}

export function nextScreen(
  screens: ReadonlyArray<JourneyScreen>,
  screen: JourneyScreen,
) {
  const next = screens[screens.indexOf(screen) + 1];

  if (next?.kind === 'question') {
    return next;
  }

  return screens.find((s) => s.kind === 'ending' && s.primary);
}

/** When the whole screen can be skipped, in the author's words. */
export function conditionOf(doc: StudioDocument, screen: QuestionScreen) {
  const [first] = screen.fields;

  if (!first?.visibleWhen || !screen.fields.every((f) => f.visibleWhen)) {
    return;
  }

  return describe(doc.definition, first.visibleWhen);
}

// Playing from the middle needs believable answers for what comes before.

function sample(field: FlowField): AnswerValue | undefined {
  switch (field.type) {
    case 'text':
      return 'Sample';
    case 'email':
      return 'name@example.com';
    case 'url':
      return 'https://example.com';
    case 'date':
      return '2026-01-15';
    case 'time':
      return '09:00';
    case 'number': {
      const { min = 1, max = min } = field.constraints ?? {};
      return Math.min(min, max);
    }
    case 'decimal':
      return '1';
    case 'boolean':
      return true;
    case 'rating':
      return field.max;
    case 'choice':
      return field.options[0]?.id;
    case 'multi_choice':
      return field.options.slice(0, 1).map((o) => o.id);
    default:
      return;
  }
}

/** Every value a rule compares with, plus a neighbor on each side. */
function candidates(
  rules: unknown,
  found = new Map<string, Array<AnswerValue>>(),
) {
  if (!rules || typeof rules !== 'object') {
    return found;
  }

  if (!Array.isArray(rules) && 'field' in rules && !('source' in rules)) {
    const rule = rules as Record<string, unknown> & { field: string };
    const values = found.get(rule.field) ?? [];

    for (const value of [
      rule['equals'],
      rule['value'],
      rule['min'],
      rule['max'],
      ...(Array.isArray(rule['values']) ? rule['values'] : []),
    ]) {
      if (value === undefined || value === null) {
        continue;
      }

      values.push(value as AnswerValue);

      if (typeof value === 'number') {
        values.push(value + 1, value - 1);
      } else if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) {
        values.push(String(Number(value) + 1), '0');
      }
    }

    found.set(rule.field, values);
  }

  for (const child of Object.values(rules)) {
    candidates(child, found);
  }

  return found;
}

function amountsOf(value: unknown): Array<string> {
  if (!value || typeof value !== 'object') {
    return [];
  }

  return [
    ...('op' in value &&
    value.op === 'field' &&
    'field' in value &&
    typeof value.field === 'string'
      ? [value.field]
      : []),
    ...Object.values(value).flatMap(amountsOf),
  ];
}

const ATTEMPTS = 400;

/** Answers that lead to a screen, starting from what is already filled in. */
export function answersFor(
  doc: StudioDocument,
  target: QuestionScreen,
  {
    extensions,
    start,
  }: {
    extensions: CustomFields;
    start: { answers: Answers; context: ContextValues };
  },
): Answers | undefined {
  const { definition: d } = doc;
  const steps = d.steps.slice(0, d.steps.indexOf(target.step) + 1);
  const fields = new Map(steps.flatMap((s) => s.fields.map((f) => [f.id, f])));
  const before = new Set<string>();

  for (const screen of journeyScreens(doc)) {
    if (screen.key === target.key) {
      break;
    }

    if (screen.kind === 'question') {
      for (const id of screen.plan.fields) {
        before.add(id);
      }
    }
  }

  function complete(initial: Answers) {
    const answers = { ...initial };

    for (let i = 0; i <= before.size; i++) {
      const progress = evaluateProgress(d, answers, extensions, {
        context: start.context,
        includeStepIssues: true,
      });

      const index = progress.steps.findIndex((s) => s.id === target.step.id);
      const page = progress.steps[index];

      if (!page) {
        return;
      }

      if (
        target.plan.fields.length &&
        !target.plan.fields.some((id) => page.fieldIds.includes(id))
      ) {
        return;
      }

      const problem = progress.steps
        .slice(0, index + 1)
        .flatMap((s) => s.issues ?? [])
        .find((issue) => before.has(issue.path[0] ?? ''));

      const asked = problem && fields.get(problem.path[0]!)!;
      const known = answers;

      // A calculation says something once the amounts it uses are there.
      const amount = (
        asked ? [asked] : target.plan.fields.map((id) => fields.get(id)!)
      )
        .filter((f) => f.type.startsWith('calculated'))
        .flatMap(amountsOf)
        .map((id) => fields.get(id))
        .find(
          (f) =>
            f &&
            before.has(f.id) &&
            !Object.hasOwn(known, f.id) &&
            sample(f) !== undefined,
        );

      if (!asked && !amount) {
        return answers;
      }

      const field = asked?.type.startsWith('calculated')
        ? amount
        : (asked ?? amount);

      const value = field && sample(field);

      if (!field || value === undefined || Object.hasOwn(answers, field.id)) {
        return;
      }

      Object.assign(answers, { [field.id]: value });
    }

    return;
  }

  // Only answers that decide a route or a visibility rule are varied.
  const rules = candidates(
    steps.map((s) => [s === target.step ? [] : s.branches, s.fields]),
  );

  const choices = [...rules].flatMap(([id, values]) => {
    const field = fields.get(id);

    if (!field || !before.has(id)) {
      return [];
    }

    const all = [...values];

    if (field.type === 'choice') {
      all.push(...field.options.map((o) => o.id));
    }

    if (field.type === 'boolean') {
      all.push(true, false);
    }

    const fitted =
      field.type === 'multi_choice'
        ? all.map((v) => (typeof v === 'string' ? [v] : v))
        : all;

    return [{ id, values: [undefined, ...fitted] }];
  });

  const total = choices.reduce((n, c) => n * c.values.length, 1);

  for (let n = 0; n < Math.min(total, ATTEMPTS); n++) {
    let rest = n;
    const answers = { ...start.answers };

    for (const { id, values } of choices) {
      const value = values[rest % values.length];
      rest = Math.floor(rest / values.length);

      if (value !== undefined) {
        answers[id] = value;
      }
    }

    const result = complete(answers);

    if (result) {
      return result;
    }
  }

  return;
}
