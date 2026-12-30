import {
  applyStudioCommands,
  studioLayoutOf,
  type StudioCommand,
} from '@makerkit/forms-client/authoring';

import {
  bindBlocks,
  endingDesign,
  flattenBlocks,
  surveyExtensions,
  type CustomFields,
  type FormLayoutBlock as Block,
  type FlowDefinition,
  type FlowField,
  type Step,
  type Appearance,
} from '@kit/forms/model';

import { recalled } from './labels';
import type { Presentation } from './model';
import { same } from './tree';
export {
  answerText,
  type FieldLink,
  fieldLinks,
  cloneField,
  impossibleVisibility,
} from './document-fields';
import { answerText } from './document-fields';

type Styles = Presentation['theme']['styles'];

// Index immutable inputs once. No page data is held after the draft is released.
function indexPage(
  step: Step,
  blocks: Array<Block> | undefined,
  styles: Styles,
) {
  const layout = studioLayoutOf(step);
  const { roots, index } = bindBlocks(layout, blocks, styles);
  const all = flattenBlocks(roots);
  const byId = new Map(all.map((n) => [n.id, n]));
  const at = new Map([...index].map(([id, i]) => [i, byId.get(id)!]));
  const fields = new Map(step.fields.map((f) => [f.id, f]));
  return { step, layout, roots, index, all, byId, at, fields };
}

type Page = ReturnType<typeof indexPage>;

type Cached = { blocks: Array<Block> | undefined; styles: Styles; page: Page };

const pages = new WeakMap<Step, Cached>();

// Stack returns new steps from every edit. A page whose layout did not change
// keeps its blocks, so an edit elsewhere does not look like a change to it.
const bound = new WeakMap<Array<Block>, Cached>();

export function documentPage(step: Step, presentation: Presentation): Page {
  const blocks = presentation.layouts?.[step.id];
  const { styles } = presentation.theme;
  const cached = pages.get(step);

  if (cached?.blocks === blocks && cached && cached.styles === styles) {
    return cached.page;
  }

  const previous = blocks && bound.get(blocks);

  const page =
    previous?.styles === styles &&
    previous &&
    same(previous.page.layout, studioLayoutOf(step))
      ? {
          ...previous.page,
          step,
          fields: new Map(step.fields.map((f) => [f.id, f])),
        }
      : indexPage(step, blocks, styles);

  const entry = { blocks, styles, page };
  pages.set(step, entry);

  if (blocks) {
    bound.set(blocks, entry);
  }

  return page;
}

export type StudioDocument = {
  definition: FlowDefinition;
  presentation: Presentation;
};

export function createStudioDocument(
  definition: FlowDefinition,
  presentation: Presentation,
): StudioDocument {
  return { definition, presentation };
}

export function remapAnswers(value: unknown, ids: ReadonlyMap<string, string>) {
  if (!value || typeof value !== 'object') {
    return;
  }

  if (
    'type' in value &&
    value.type === 'mention' &&
    'entityType' in value &&
    value.entityType === 'answer' &&
    'id' in value &&
    typeof value.id === 'string'
  ) {
    value.id = ids.get(value.id) ?? value.id;
  } else if (
    'type' in value &&
    value.type === 'text' &&
    'text' in value &&
    typeof value.text === 'string'
  ) {
    value.text = answerText(value.text, ids);
  } else {
    Object.values(value).forEach((v) => remapAnswers(v, ids));
  }
}

export function pathOf(key: string): Array<string> | undefined {
  if (!key.startsWith('[')) {
    return;
  }

  try {
    const path: unknown = JSON.parse(key);

    if (Array.isArray(path) && path.every((x) => typeof x === 'string')) {
      return path as Array<string>;
    }
  } catch {
    return;
  }
}

export function mapAppearance(
  source: Record<string, Appearance>,
  target: Record<string, Appearance>,
  { from, to, copy }: { from: Array<string>; to: Array<string>; copy: boolean },
) {
  for (const [key, style] of Object.entries(source)) {
    const path = pathOf(key);

    if (!path || !from.every((x, i) => path[i] === x)) {
      continue;
    }

    if (!copy) {
      delete target[key];
    }

    target[JSON.stringify([...to, ...path.slice(from.length)])] =
      structuredClone(style);
  }
}

function mapTree(nodes: Array<Block>, ids: ReadonlyMap<string, string>) {
  const next = structuredClone(nodes);

  for (const node of flattenBlocks(next)) {
    if (node.field) {
      node.field = ids.get(node.field) ?? node.field;
    }

    if (node.rich) {
      remapAnswers(node.rich, ids);
    }
  }

  return next;
}

function fieldKeys(
  fields: ReadonlyArray<FlowField>,
  prefix: Array<string>,
  keys: Set<string>,
) {
  for (const field of fields) {
    const path = [...prefix, field.id];
    keys.add(JSON.stringify(path));

    if (field.type === 'repeat') {
      fieldKeys(field.fields, path, keys);
    }
  }
}

function rewriteCopy(
  step: Step,
  ids: Map<string, string>,
  extra: Array<StudioCommand>,
) {
  let changed = false;

  const layout = studioLayoutOf(step).map((n) => {
    if (n.type === 'field') {
      return n;
    }

    const text = answerText(n.text, ids);

    if (n.text !== text) {
      changed = true;
    }

    return { ...n, text };
  });

  if (changed) {
    extra.push({ type: 'layout.replace', stepId: step.id, layout });
  }

  for (const field of step.fields) {
    const label = answerText(field.label, ids);

    if (label !== field.label) {
      extra.push({
        type: 'field.replace',
        target: { stepId: step.id, fieldId: field.id },
        field: { ...field, label },
      });
    }
  }
}

// A batch has one semantic result and one matching design. Reject it before either
// history moves if Stack rejects the operation or a reference would be lost.
function findMissingAnswer(
  input: unknown,
  seen: Set<string>,
): string | undefined {
  if (!input || typeof input !== 'object') {
    return;
  }

  if (
    'entityType' in input &&
    input.entityType === 'answer' &&
    'id' in input &&
    typeof input.id === 'string' &&
    !seen.has(input.id)
  ) {
    return input.id;
  }

  for (const child of Object.values(input)) {
    const id = findMissingAnswer(child, seen);

    if (id) {
      return id;
    }
  }

  return;
}

export function planDocumentEdit(
  doc: StudioDocument,
  commands: ReadonlyArray<StudioCommand>,
  ...[extensions = surveyExtensions, provided]: [
    extensions?: CustomFields,
    provided?: Presentation,
  ]
) {
  const { definition: before, presentation } = doc;
  const checked = applyStudioCommands(before, commands, extensions);

  if (!checked.ok) {
    return checked;
  }

  const after = checked.value;
  const base = provided ?? presentation;
  const extra: Array<StudioCommand> = [];
  const layouts = { ...base.layouts };
  const appearance = { ...base.appearance };
  const questions = { ...base.theme.conversation?.questions };

  function mapScreen(from: string, to: string, copy: boolean) {
    const screen = questions[from];

    if (!screen || !Object.hasOwn(questions, from) || from === to) {
      return;
    }

    questions[to] = structuredClone(screen);

    if (!copy) {
      delete questions[from];
    }
  }

  const old = new Map(before.steps.map((s) => [s.id, s]));
  const pages = new Map(after.steps.map((s) => [s.id, s]));
  const renames = new Map<string, string>();
  const changes = new Map<string, Map<string, string>>();
  let modified = false;

  for (const command of commands) {
    if (command.type === 'step.copy') {
      const source = old.get(command.stepId) ?? pages.get(command.stepId),
        target = pages.get(command.newStepId);

      if (!source || !target) {
        continue;
      }

      const ids = new Map<string, string>();
      mapScreen('step:' + source.id, 'step:' + target.id, true);

      source.fields.forEach((f, i) => {
        const id = target.fields[i]?.id;

        if (!id) {
          return;
        }

        ids.set(f.id, id);
        mapScreen(f.id, id, true);

        mapAppearance(appearance, appearance, {
          from: [f.id],
          to: [id],
          copy: true,
        });
      });
      // Block IDs are scoped by page. Preserving them also preserves local links.
      layouts[target.id] = mapTree(
        documentPage(source, { ...base, layouts }).roots,
        ids,
      );

      changes.set(target.id, ids);
      modified = true;
    }

    if (command.type === 'field.rename' || command.type === 'option.rename') {
      const { target, id } = command;
      const groups = [...(target.groups ?? [])];
      const key = JSON.stringify([...groups, target.fieldId]);

      if (command.type === 'option.rename') {
        const style = appearance[key];

        if (style?.choices?.[command.optionId]) {
          const choices = {
            ...style.choices,
            [id]: style.choices[command.optionId]!,
          };

          delete choices[command.optionId];
          appearance[key] = { ...style, choices };
          modified = true;
        }
      } else {
        mapAppearance(appearance, appearance, {
          from: [...groups, target.fieldId],
          to: [...groups, id],
          copy: false,
        });

        if (!groups.length) {
          mapScreen(target.fieldId, id, false);

          for (const [key, v] of renames) {
            if (v === target.fieldId) {
              renames.set(key, id);
            }
          }

          renames.set(target.fieldId, id);
        }

        modified = true;
      }
    }
  }

  if (renames.size) {
    for (const step of after.steps) {
      const ids = new Map([...renames, ...(changes.get(step.id) ?? [])]);
      changes.set(step.id, ids);

      if (layouts[step.id]) {
        layouts[step.id] = mapTree(layouts[step.id]!, ids);
      }
    }
  }

  for (const [page, ids] of changes) {
    const step = pages.get(page);

    if (!step) {
      continue;
    }

    rewriteCopy(step, ids, extra);

    for (const field of step.fields) {
      const key = JSON.stringify([field.id]);
      const style = appearance[key];

      if (style?.description) {
        appearance[key] = {
          ...style,
          description: answerText(style.description, ids),
        };
      }
    }
  }

  const structural = commands.some((c) =>
    [
      'field.insert',
      'field.remove',
      'step.remove',
      'step.insert',
      'layout.move',
    ].includes(c.type),
  );

  if (structural) {
    // Pages without a question keep their screen under `step:<page>`.
    const valid = new Set(
      after.steps.map((s) => JSON.stringify(['step:' + s.id])),
    );

    for (const step of after.steps) {
      fieldKeys(step.fields, [], valid);
    }

    for (const key of Object.keys(questions)) {
      if (!valid.has(JSON.stringify([key]))) {
        delete questions[key];
        modified = true;
      }
    }

    for (const key of Object.keys(appearance)) {
      if (pathOf(key) && !valid.has(key)) {
        delete appearance[key];
        modified = true;
      }
    }

    for (const key of Object.keys(layouts)) {
      if (!pages.has(key)) {
        delete layouts[key];
        modified = true;
      }
    }

    if (!provided) {
      const previous = new Map<string, Block>();

      for (const step of before.steps) {
        for (const block of documentPage(step, presentation).all) {
          if (block.field) {
            previous.set(block.field, block);
          }
        }
      }

      for (const step of after.steps) {
        const existing = layouts[step.id];

        const carried = step.fields.some(
          (f) =>
            previous.has(f.id) &&
            !old.get(step.id)?.fields.some((v) => v.id === f.id),
        );

        if (!existing && !carried) {
          continue;
        }

        const tree = bindBlocks(
          studioLayoutOf(step),
          existing,
          base.theme.styles,
        ).roots;

        const reserved = new Set(flattenBlocks(tree).map((n) => n.id));

        for (const node of flattenBlocks(tree)) {
          if (
            !node.field ||
            !carried ||
            old.get(step.id)?.fields.some((v) => v.id === node.field)
          ) {
            continue;
          }

          const original = previous.get(node.field);

          if (original) {
            Object.assign(node, original, {
              id: reserved.has(original.id) ? node.id : original.id,
            });
          }
        }

        layouts[step.id] = tree;
        modified = true;
      }
    }
  }

  const all = extra.length ? [...commands, ...extra] : commands;

  const result = extra.length
    ? applyStudioCommands(before, all, extensions)
    : checked;

  if (!result.ok) {
    return result;
  }

  const value = createStudioDocument(
    result.value,
    modified
      ? {
          ...base,
          layouts,
          appearance,
          ...(base.theme.conversation?.questions && {
            theme: {
              ...base.theme,
              conversation: { ...base.theme.conversation, questions },
            },
          }),
        }
      : base,
  );

  // An inline answer must remain earlier in the authored order, even on a
  // different page. The respondent also checks visibility at render time.
  if (provided || modified || commands.some((c) => c.type === 'step.move')) {
    const seen = new Set<string>();

    for (const step of value.definition.steps) {
      const page = documentPage(step, value.presentation);

      for (const node of page.all) {
        const missing = findMissingAnswer(node.rich, seen);

        if (missing) {
          return {
            ok: false as const,
            issues: [
              {
                reason: 'Move or include the referenced question first',
                code: 'missing_answer',
                path: [step.id, node.id, missing],
              },
            ],
          };
        }

        if (node.field) {
          seen.add(node.field);
        }
      }
    }
  }

  const lost = lostRecall(createStudioDocument(before, presentation), value);

  if (lost) {
    return {
      ok: false as const,
      issues: [
        {
          reason: 'Move or include the referenced question first',
          code: 'missing_answer',
          path: lost,
        },
      ],
    };
  }

  return { ok: true as const, value, commands: all };
}

/** Plain text shows answers as `{{question}}`. Report the first one this edit
 * would leave without its question before it. Braces around anything else are
 * the author's own text, and what was already wrong does not block them. */
function lostRecall(before: StudioDocument, after: StudioDocument) {
  const known = new Set(
    [before, after].flatMap((d) =>
      d.definition.steps.flatMap((s) => s.fields.map((f) => f.id)),
    ),
  );

  function missing(doc: StudioDocument) {
    const seen = new Set<string>();
    const found = new Map<string, Array<string>>();

    for (const step of doc.definition.steps) {
      const page = documentPage(step, doc.presentation);

      for (const node of page.all) {
        const field = node.field ? page.fields.get(node.field) : undefined;
        const copy = page.layout[page.index.get(node.id) ?? -1];
        const texts: Array<string> = [];

        if (field) {
          const look = doc.presentation.appearance[JSON.stringify([field.id])];
          texts.push(field.label, look?.description ?? '');
        } else if (!node.rich && copy && copy.type !== 'field') {
          texts.push(copy.text);
        }

        for (const id of texts.flatMap(recalled)) {
          if (known.has(id) && !seen.has(id)) {
            found.set(JSON.stringify([node.field ?? node.id, id]), [
              step.id,
              node.id,
              id,
            ]);
          }
        }

        if (field) {
          seen.add(field.id);
        }
      }
    }

    // Endings come after every question.
    const design = doc.presentation.theme.conversation;

    const endings = [
      ...(doc.definition.defaultOutcome ? [] : [undefined]),
      ...(doc.definition.outcomes ?? []).map((o) => o.id),
    ];

    for (const key of endings) {
      const screen = endingDesign(design, key);

      for (const text of [screen?.title, screen?.description]) {
        for (const id of recalled(text ?? '')) {
          if (known.has(id) && !seen.has(id)) {
            found.set(JSON.stringify([key, id]), ['', key ?? '', id]);
          }
        }
      }
    }

    return found;
  }

  const now = missing(after);

  if (!now.size) {
    return;
  }

  const already = missing(before);
  return [...now].find(([key]) => !already.has(key))?.[1];
}
