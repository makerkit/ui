'use client';
import type { FormJourneySnapshot } from '@makerkit/forms-client';
import type { ReactNode, Ref } from 'react';

import { ink, paper } from './appearance';
import type { FieldOptions } from './controls';
import { ConversationFrame, ConversationOutro } from './conversation';
import {
  compileFormText,
  parseRepeatEdits,
  evaluateProgress,
  endingDesign,
  resolveScreen,
  type ConversationStep,
  type Answers,
  type AnswerValue,
  type FormRenderField,
  type CustomFields,
  type Publication,
  type Theme,
} from './model';

// Journey refresh is asynchronous. Keep its visible fields, row IDs and
// calculations, but bind the controls to the current session answers.
export function currentField(
  node: FormRenderField,
  answers: Answers,
): FormRenderField {
  const { id, type } = node.field;

  if (type === 'calculated' || type === 'calculated_decimal') {
    return node;
  }

  const answer = Object.hasOwn(answers, id) ? answers[id] : undefined;

  if (node.rows) {
    const parsed = parseRepeatEdits(answer, node.path);

    if (!parsed.ok) {
      return node;
    }

    const rows = new Map(parsed.value.map((row) => [row.id, row.values]));

    return {
      ...node,
      rows: node.rows.map((row) => ({
        ...row,
        fields: row.fields.map((child) =>
          currentField(child, rows.get(row.id) ?? {}),
        ),
      })),
    };
  }

  if (answer === node.value) {
    return node;
  }

  const { value: _previous, ...field } = node;
  return answer === undefined ? field : { ...field, value: answer };
}

/** Nothing was answered yet. `false` is an answer. */
export const isBlank = (value: AnswerValue | undefined) =>
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && !value.length);

export function screenNodes(
  definition: Publication['definition'],
  planned: ConversationStep | undefined,
  current: NonNullable<FormJourneySnapshot['current']>,
) {
  if (!planned?.group || definition.formatVersion !== 2) {
    return current.nodes;
  }

  const step = definition.steps.find((s) => s.id === current.stepId);
  const texts = planned.blocks.filter((b) => !b.field).length;
  const own = current.nodes.filter((n) => n.type !== 'field').length;

  if (!step?.layout || texts <= own) {
    return current.nodes;
  }

  // Stack ends a screen at its last question. Append the text that follows.
  const last = step.layout.findLastIndex(
    (n) => n.type === 'field' && planned.fields.includes(n.field),
  );

  return [
    ...current.nodes,
    ...step.layout
      .slice(last + 1, last + 1 + texts - own)
      .filter((n) => n.type !== 'field'),
  ];
}

/** Answers inside the words around the questions, before the first one and
 * after the last. One that is hidden, skipped or no longer known leaves the
 * author's own fallback. */
export function withAnswers({
  definition,
  answers,
  customFields,
  text,
}: {
  definition: Publication['definition'];
  answers: Answers;
  customFields: CustomFields | undefined;
  text: string;
}) {
  if (!text.includes('{{')) {
    return text;
  }

  const compiled = compileFormText(definition, text);

  if (!compiled.ok) {
    return text;
  }

  const progress = evaluateProgress(definition, answers, customFields);
  return compiled.value.render({ progress, answers });
}

/** The final screen, also used to play an ending directly from Studio. */
export function ConversationEnding({
  theme,
  outcome,
  label,
  receipt,
  recall = (text) => text,
  renderVideo,
  ref,
}: {
  ref?: Ref<HTMLDivElement>;
  theme: Theme;
  /** Puts answers into the title and the text. */
  recall?: (text: string) => string;
  outcome?: string | undefined;
  label?: string | undefined;
  receipt?: ReactNode;
  renderVideo?: FieldOptions['renderVideo'];
}) {
  const design = theme.conversation;

  const screen = resolveScreen(design, endingDesign(design, outcome) ?? {});

  return (
    <div ref={ref} className={paper(theme) + ' max-w-none!'} style={ink(theme)}>
      <ConversationFrame
        screen={screen}
        transition={design?.transition}
        identity="ending"
        theme={theme}
        renderVideo={renderVideo}
      >
        <div role="status" className="grid min-w-0">
          <ConversationOutro
            theme={theme}
            title={recall(screen?.title ?? '') || label || 'Thank you'}
            description={recall(screen?.description ?? 'Response received')}
            receipt={receipt}
          />
        </div>
      </ConversationFrame>
    </div>
  );
}
