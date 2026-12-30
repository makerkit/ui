'use client';
import type { Receipt } from '@makerkit/forms';
import type { FormSessionSnapshot } from '@makerkit/forms-client';
import { Check } from 'lucide-react';

import type { FieldOptions } from './controls';
import { answerProblem, PREVIEW, type Issue } from './model';

export function FormDraftIndicator({
  state,
  translate: t = (label) => label,
}: {
  state: FormSessionSnapshot;
  translate?: (label: string) => string;
}) {
  let text = state.status.replaceAll('_', ' ');

  if (state.status === 'editing') {
    text = state.dirty ? 'Unsaved changes' : 'Draft saved';

    if (!state.dirty && !state.submission) {
      text = 'New response';
    }

    if (state.problem) {
      text = 'Could not save';
    }

    if (!state.online) {
      text = 'Offline';
    }
  }

  return (
    <span className="text-muted-foreground text-xs" role="status">
      {t(text)}
    </span>
  );
}

export function FormErrorSummary({
  issues,
  focus,
  messages,
  field,
}: {
  issues: ReadonlyArray<Issue>;
  focus: (issue: Issue) => void;
  /** The question an issue belongs to, so every entry says where to go. */
  field?: (issue: Issue) => { label: string; type: string } | undefined;
  messages?: FieldOptions['messages'];
}) {
  if (!issues.length) {
    return null;
  }

  return (
    <div
      role="alert"
      className="border-destructive bg-muted text-foreground grid justify-items-start gap-2 rounded-lg border-s-4 p-4 text-sm"
    >
      <strong>Check your answers</strong>
      {issues.map((issue, i) => {
        const at = field?.(issue);

        return (
          <button
            type="button"
            className="text-start underline-offset-4 hover:underline"
            key={i}
            onClick={() => focus(issue)}
          >
            {at && <span className="font-medium underline">{at.label}</span>}
            {at && ' · '}
            {answerProblem(issue, at?.type, messages)}
          </button>
        );
      })}
    </div>
  );
}

export function FormCompletion({
  receipt,
  label,
}: {
  receipt?: Receipt | undefined;
  label?: string | undefined;
}) {
  return (
    <section
      className="grid justify-items-center gap-3 px-6 py-14 text-center wrap-anywhere"
      tabIndex={-1}
      role="status"
    >
      <Check className="bg-primary text-primary-foreground size-10 rounded-full p-2" />
      <h2 tabIndex={-1} className="text-2xl font-semibold outline-none">
        {label ?? 'Thank you'}
      </h2>
      <p>Response received</p>
      {receipt && receipt.submission.id !== PREVIEW && (
        <small className="text-muted-foreground">
          Receipt {receipt.submission.id}
        </small>
      )}
    </section>
  );
}
