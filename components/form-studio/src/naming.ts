// How a question gets its name, the same in Writing, Design and Journey.
import type { DocumentSelection, EditPlan } from './contracts';

export const LABEL_HINT = 'Ask a question';

const short = (text: string) =>
  text.length > 60 ? text.slice(0, 59).trimEnd() + '…' : text;

/** A form cannot store a question without a label, so the last one stays. */
export const keptLabel = (label: string) =>
  'A question needs a label, so “' + short(label) + '” was kept.';

export const keptText = (text: string) =>
  'This screen needs some text, so “' + short(text) + '” was kept.';

export const keptOption = (label: string) =>
  'An option needs a name, so “' + short(label) + '” was kept.';

/** A new question starts with its type as the label, selected to be named. */
export function naming(plan: EditPlan): EditPlan {
  if (!plan.ok) {
    return plan;
  }

  const { selection } = plan.edit;

  const whole = (now: DocumentSelection): DocumentSelection =>
    now.type === 'text' && now.focus.part === 'label'
      ? { ...now, anchor: { ...now.focus, offset: 0 } }
      : now;

  if (!selection) {
    return plan;
  }

  return {
    ...plan,
    edit: {
      ...plan.edit,
      selection:
        typeof selection === 'function'
          ? (after) => whole(selection(after))
          : whole(selection),
    },
  };
}

/** A button that respondents only see when they come back to an answer. */
export const QUIET = ' opacity-45 hover:opacity-100 focus-within:opacity-100';
export const QUIET_TITLE = 'Shown when someone returns to this question';

/** A title the editor wrote, until the author does. */
export const isSampleTitle = (text: string) =>
  ['Untitled form', 'Untitled page', 'New heading'].includes(text.trim());

/** An option nobody has named yet. */
export const isSampleOption = (label: string) =>
  /^Option (?:one|two|\d+)$/.test(label);
