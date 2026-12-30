// Edits typed into a question's own controls: label, help, placeholder and
// options. They are applied to the latest field when the batch is written.
import type { Appearance, FlowField } from '@kit/forms/model';

import type { BlockRef, DocumentEdit, FieldPath } from './contracts';
import type { Presentation, StudioCommand } from './model';
import type { StudioState } from './store';
import { documentPage } from './studio-document';

type Doc = Pick<StudioState, 'definition' | 'presentation'>;

export type FieldChange = {
  /** One pending change per control. The last one wins. */
  key: string;
  ref: BlockRef;
  path: FieldPath;
  /** Called once the change has been written or refused. */
  settled?: () => void;
  field?: (value: FlowField) => FlowField;
  style?: (value: Appearance) => Appearance;
  /** Text that belongs to the form as a whole, such as its button. */
  theme?: (value: Presentation['theme']) => Presentation['theme'];
};

export function fieldAt(
  doc: Doc,
  ref: BlockRef,
  path?: FieldPath,
): FlowField | undefined {
  const step = doc.definition.steps.find((s) => s.id === ref.page);

  if (!step) {
    return;
  }

  const page = documentPage(step, doc.presentation);
  const id = page.byId.get(ref.id)?.field;
  const [first, ...rest] = path ?? (id ? [id] : []);
  let field = first && first === id ? page.fields.get(first) : undefined;

  for (const next of rest) {
    field =
      field?.type === 'repeat'
        ? field.fields.find((f) => f.id === next)
        : undefined;
  }

  return field;
}

export function writeFields(
  doc: Doc,
  changes: ReadonlyArray<FieldChange>,
): DocumentEdit | undefined {
  const fields = new Map<string, { change: FieldChange; value: FlowField }>();
  let { theme } = doc.presentation;
  const appearance = { ...doc.presentation.appearance };
  let styleChanged = false;

  for (const change of changes) {
    if (change.theme) {
      theme = change.theme(theme);
      continue;
    }

    const key = JSON.stringify(change.path);

    const current =
      fields.get(key)?.value ?? fieldAt(doc, change.ref, change.path);

    if (!current) {
      continue;
    }

    if (change.field) {
      const value = change.field(current);

      if (value !== current) {
        fields.set(key, { change, value });
      }
    }

    if (change.style) {
      styleChanged = true;
      Object.assign(appearance, { [key]: change.style(appearance[key] ?? {}) });
    }
  }

  const commands = [...fields.values()].map(
    ({ change, value }): StudioCommand => {
      const groups = change.path.slice(0, -1);

      return {
        type: 'field.replace',
        target: {
          stepId: change.ref.page,
          fieldId: change.path.at(-1)!,
          ...(groups.length && { groups }),
        },
        field: value,
      };
    },
  );

  const styled = styleChanged || theme !== doc.presentation.theme;

  if (!commands.length && !styled) {
    return;
  }

  return {
    commands,
    ...(styled && {
      presentation: {
        ...doc.presentation,
        appearance: styleChanged ? appearance : doc.presentation.appearance,
        theme,
      },
    }),
    ...(changes.length === 1 && { typing: changes[0]!.key }),
  };
}
