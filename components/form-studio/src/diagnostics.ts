// What is wrong with a form, or worth knowing about it, in the author's words.
import {
  analyzeDefinition,
  type CustomFields,
  endingDesign,
  formatIssue,
  type FlowDefinition,
} from '@kit/forms/model';

import { brokenRule, quote } from './dependencies';
import { plainLabel } from './labels';
import {
  locateStudioDiagnostic,
  title,
  type Presentation,
  type Tool,
} from './model';
import { isSampleOption, isSampleTitle } from './naming';
import { documentPage, type StudioDocument } from './studio-document';
import { isSampleQuestion } from './tools';

type Analysis = ReturnType<typeof analyzeDefinition>;
type Issue = Analysis['issues'][number];
type Warning = Analysis['warnings'][number];

export const newEnding = 'New ending';

/** What respondents see. Without an ID it is the plain ending. One the author
 * has not named yet goes by the title they gave it. */
export function endingName(
  { definition, presentation }: StudioDocument,
  id: string | undefined,
) {
  const design = presentation.theme.conversation;
  const outcome = definition.outcomes?.find((o) => o.id === id);

  const said = (id?: string) =>
    plainLabel(definition, endingDesign(design, id)?.title ?? '');

  if (!outcome) {
    return said() || 'Thank you';
  }

  return (outcome.label === newEnding && said(outcome.id)) || outcome.label;
}

export function sayWarning(doc: StudioDocument, { code, path }: Warning) {
  const { definition: d } = doc;
  const at = d.steps[Number(path[1])];
  const page = at ? quote(title(at, d)) : 'this page';

  switch (code) {
    case 'unused_outcome':
      return `Nobody reaches the ending ${quote(endingName(doc, d.outcomes?.[Number(path[1])]?.id), 'without a name')} yet. Lead a branch to it.`;
    case 'unreachable_step':
      return `Nobody reaches the page ${page}. Every path leads past it.`;
    case 'unreachable_branch':
      return `A branch on ${page} never applies, because one before it always does.`;
    case 'text_capacity_exceeds_body':
      return 'The longest possible answers are too large to send at once. Lower some length limits.';
    default:
      return 'Something on this form needs a look.';
  }
}

/**
 * Studio asks questions in the order it shows them. A form saved elsewhere can
 * show one after a question that depends on it, which is then never asked.
 */
export function sayMisplaced(doc: StudioDocument, extensions: CustomFields) {
  const { steps } = doc.definition;

  const shown = steps.map((step) => ({
    id: step.id,
    fields: documentPage(step, doc.presentation).all.flatMap((b) =>
      b.field ? [b.field] : [],
    ),
  }));

  const at = shown.findIndex(
    ({ fields }, i) =>
      fields.join() !== steps[i]!.fields.map((f) => f.id).join(),
  );

  if (at === -1) {
    return;
  }

  const known = new Map(steps.flatMap((s) => s.fields.map((f) => [f.id, f])));
  const text = brokenRule(doc, shown, { fields: known, extensions });

  if (!text) {
    return;
  }

  return { text, path: ['steps', String(at)] };
}

export function sayIssue(d: FlowDefinition, issue: Issue) {
  const at = locateStudioDiagnostic(d, issue.path);
  const step = d.steps.find((s) => s.id === at?.stepId);

  const field = step?.fields.find(
    (f) => f.id === (at?.field as { fieldId?: string } | undefined)?.fieldId,
  );

  const place = field
    ? quote(plainLabel(d, field.label))
    : step && quote(title(step, d));

  return (place ? place + ' · ' : '') + formatIssue(issue);
}

const kinds: Record<string, string> = {
  definition: 'Form',
  step: 'Page',
  field: 'Question',
  option: 'Option',
  outcome: 'Ending',
  context: 'Sample context',
  calculation: 'Calculation',
};

/** Names what a comparison only knows by ID. */
/** Words the editor put in and nobody replaced. They would be published. */
export function sayUnwritten(d: FlowDefinition, tools: ReadonlyArray<Tool>) {
  return d.steps.flatMap((step, i) => {
    const path = ['steps', String(i)];

    return [
      ...(step.layout ?? []).flatMap((node) =>
        node.type === 'heading' && isSampleTitle(node.text)
          ? [
              {
                path,
                text: '“' + node.text.trim() + '” is still a title. Rename it.',
                error: false,
              },
            ]
          : [],
      ),
      ...step.fields.flatMap((field, j) => {
        const sample =
          'options' in field &&
          field.options.find((o) => isSampleOption(o.label));

        const at = [...path, 'fields', String(j)];

        const label = isSampleQuestion(tools, field)
          ? [
              {
                path: at,
                text:
                  'A question is still called “' + field.label.trim() + '”.',
                error: false,
              },
            ]
          : [];

        return sample
          ? [
              ...label,
              {
                path: at,
                text:
                  '“' +
                  plainLabel(d, field.label) +
                  '” still has the option “' +
                  sample.label +
                  '”.',
                error: false,
              },
            ]
          : label;
      }),
    ];
  });
}

export function changeNames(
  presentation: Presentation,
  ...definitions: Array<FlowDefinition>
) {
  const names = new Map<string, string>();

  const visit = (d: FlowDefinition, value: unknown) => {
    if (!value || typeof value !== 'object') {
      return;
    }

    const { id, label } = value as { id?: unknown; label?: unknown };

    if (typeof id === 'string' && typeof label === 'string' && !names.has(id)) {
      names.set(id, quote(plainLabel(d, label)));
    }

    for (const inner of Object.values(value)) {
      visit(d, inner);
    }
  };

  for (const d of definitions) {
    for (const step of d.steps) {
      if (!names.has(step.id)) {
        names.set(step.id, quote(title(step, d)));
      }
    }

    for (const { id } of d.outcomes ?? []) {
      if (!names.has(id)) {
        names.set(id, quote(endingName({ definition: d, presentation }, id)));
      }
    }

    visit(d, d);
  }

  return (kind: string, id: string | null) =>
    [kinds[kind] ?? 'Setting', id && names.get(id)].filter(Boolean).join(' ');
}
