// Labels as an author reads them. A question, a heading or a paragraph can show
// an earlier answer. Stack stores it in plain text as `{{question}}`, or as
// `{{question|text}}` with the text for respondents who skipped it.
import { plainLabel, type FlowDefinition } from '@kit/forms/model';

export {
  answerToken,
  plainLabel,
  recalled,
  recallParts,
  type RecallPart,
} from '@kit/forms/model';

/** What an author calls a page: its heading, or else its first question. */
export function title(
  step: FlowDefinition['steps'][number],
  d?: FlowDefinition,
) {
  const first = step.layout?.find((n) => n.type === 'heading');
  const field = step.fields[0]?.label;

  const text =
    (first?.type === 'heading' && first.text) || field || 'Untitled page';

  return d ? plainLabel(d, text) : text;
}
