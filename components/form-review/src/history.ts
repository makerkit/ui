import {
  listFields,
  plainLabel,
  type Definition,
  type FlowField,
  type Answers,
  type AnswerValue,
  type RepeatItem,
} from '@kit/forms/model';

export type HistoricalResponse = {
  id: string;
  revision: string;
  definition: Definition;
  answers: Answers;
  received: string;
  outcome?: string;
  deleted?: boolean;
  states?: Readonly<
    Record<string, 'Hidden' | 'Redacted' | 'Unavailable' | 'Deleted'>
  >;
};

export type Display = (
  f: FlowField,
  v: AnswerValue,
  path: ReadonlyArray<string>,
) => string;

export function entries(
  r: HistoricalResponse,
  display?: Display,
  translate: (label: string) => string = (label) => label,
) {
  const rows: Array<{
    key: string;
    label: string;
    text: string;
    masked?: true;
  }> = [];

  if (r.deleted) {
    return rows;
  }

  function visit({
    fields,
    answers,
    path,
    prefix,
  }: {
    fields: ReadonlyArray<FlowField>;
    answers: Answers;
    path: Array<string>;
    prefix: string;
  }) {
    for (const f of fields) {
      const full = [...path, f.id],
        key = JSON.stringify(full),
        label = prefix + plainLabel(r.definition, f.label);

      const v = Object.hasOwn(answers, f.id) ? answers[f.id] : undefined;
      const state = r.states?.[key];

      if (state || v === undefined) {
        rows.push({
          key,
          label,
          text: translate(state ?? 'Unanswered'),
          ...(state && { masked: true as const }),
        });

        continue;
      }

      if (f.type === 'repeat' && Array.isArray(v)) {
        if (!v.length) {
          rows.push({ key, label, text: translate('Empty') });
        }

        for (const [i, item] of (v as Array<RepeatItem>).entries()) {
          const rowKey = JSON.stringify([...full, item.id]);
          const rowState = r.states?.[rowKey];

          if (rowState) {
            rows.push({
              key: rowKey,
              label,
              text: translate(rowState),
              masked: true,
            });

            continue;
          }

          rows.push({
            key: rowKey,
            label,
            text: translate('Row {number}').replace('{number}', String(i + 1)),
          });

          visit({
            fields: f.fields,
            answers: item.values,
            path: [...full, item.id],
            prefix: label + ' ' + (i + 1) + ' / ',
          });
        }

        continue;
      }

      let text: string | undefined;

      if (display) {
        text = display(f, v, full);
      } else if ('options' in f) {
        const options = (Array.isArray(v) ? v : [v]).map((id) =>
          f.options.find((o) => o.id === id),
        );

        if (!options.length || options.some(Boolean)) {
          text = options
            .map((o) =>
              o ? plainLabel(r.definition, o.label) : translate('Unavailable'),
            )
            .join(', ');
        }
      } else if (
        !['attachment', 'lookup', 'multi_lookup', 'custom'].includes(f.type) &&
        typeof v !== 'object'
      ) {
        text = String(v);
      }

      if (text === undefined) {
        rows.push({ key, label, text: translate('Unavailable'), masked: true });
      } else {
        rows.push({ key, label, text: text || translate('Empty') });
      }
    }
  }

  visit({
    fields: listFields(r.definition),
    answers: r.answers,
    path: [],
    prefix: '',
  });

  return rows;
}

export function compareEntries(
  before: HistoricalResponse,
  after: HistoricalResponse,
  {
    display,
    translate,
  }: {
    display?: Display | undefined;
    translate?: ((label: string) => string) | undefined;
  } = {},
) {
  if (before.deleted || after.deleted || before.id !== after.id) {
    return;
  }

  const states = { ...before.states, ...after.states };

  const project = (response: HistoricalResponse) =>
    new Map(
      entries({ ...response, states }, display, translate).map((row) => [
        row.key,
        row,
      ]),
    );

  return [project(before), project(after)] as const;
}
