'use client';
import { RefreshCcw } from 'lucide-react';
import { useState, useMemo, useId, useSyncExternalStore } from 'react';

import {
  FormFieldRenderer,
  FormCover,
  type FieldOptions,
  type FieldContext,
} from '@kit/forms';
import { projectFormStep, formatIssue, type Theme } from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import { quote } from './dependencies';
import { endingName } from './diagnostics';
import {
  inspectStudioFieldDecisions,
  previewStudioDefinition,
  previewStudioFinalization,
  type Studio,
  type StudioScenarios,
  describe,
} from './model';
import { StudioSelect } from './picker';
import { ThemeBasics } from './theme-basics';

export { ConversationDesigner } from './journey';
export { FormPreview } from './preview';
import { plainLabel } from './labels';

export function useScenario(s: Studio, scenarios: StudioScenarios) {
  const snapshot = useSyncExternalStore(
    scenarios.subscribe,
    scenarios.getSnapshot,
    scenarios.getSnapshot,
  );

  const current = snapshot.scenarios.find((x) => x.id === snapshot.activeId)!;

  const result = useMemo(
    () =>
      previewStudioDefinition(s.definition, {
        ...current,
        extensions: s.extensions,
      }),
    [s.definition, s.extensions, current],
  );

  return {
    snapshot,
    current,
    progress: result.ok ? result.value.progress : undefined,
  };
}
export function FormSimulator({
  studio: s,
  scenarios,
  fields,
}: {
  studio: Studio;
  scenarios: StudioScenarios;
  fields: FieldOptions;
}) {
  const { snapshot, current, progress } = useScenario(s, scenarios);
  const [names, rename] = useState<Record<number, string>>({});
  const prefix = useId();

  if (!progress) {
    return <p>Check the scenario context and field registrations.</p>;
  }

  const final = previewStudioFinalization(s.definition, {
    ...current,
    extensions: s.extensions,
  });

  // Each problem once, with the questions that have it.
  const missing: Array<{ text: string; names: Array<string> }> = [];

  for (const issue of final.ok ? [] : final.issues) {
    const text = formatIssue(issue);
    let entry = missing.find((x) => x.text === text);

    if (!entry) {
      missing.push((entry = { text, names: [] }));
    }

    const field = s.definition.steps
      .flatMap((x) => x.fields)
      .find((f) => f.id === issue.path[0]);

    const name = field && quote(plainLabel(s.definition, field.label));

    if (name && !entry.names.includes(name)) {
      entry.names.push(name);
    }
  }

  const context: FieldContext = {
    ...fields,
    prefix,
    appearance: s.presentation.appearance,
    issues: Object.keys(current.answers).length ? (progress.issues ?? []) : [],
    disabled: false,
    session: {
      setAnswerAt: (...args) => scenarios.setAnswer(...args),
      editRepeat: (...args) => scenarios.editRepeat(...args),
    },
  };

  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <div className="flex items-center justify-between">
        <strong>Sample answers</strong>
        <Button size="sm" variant="outline" onClick={() => scenarios.reset()}>
          <RefreshCcw />
          Reset
        </Button>
      </div>
      <StudioSelect
        label="Scenario"
        value={String(current.id)}
        onChange={(chosen) => scenarios.select(Number(chosen))}
        choices={snapshot.scenarios.map((x) => ({
          value: String(x.id),
          label: names[x.id] || 'Scenario ' + x.id,
        }))}
      />
      <details>
        <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-xs font-medium">
          Manage scenarios
        </summary>
        <input
          className="my-3 w-full min-w-0 rounded-lg border p-2"
          aria-label="Scenario name"
          placeholder="Name this scenario"
          value={names[current.id] ?? ''}
          onChange={(e) => rename({ ...names, [current.id]: e.target.value })}
        />
        <div className="flex gap-1">
          <Button
            size="sm"
            disabled={snapshot.scenarios.length >= snapshot.limit}
            onClick={() => scenarios.add(true)}
          >
            Copy
          </Button>

          <Button
            size="sm"
            variant="ghost"
            disabled={snapshot.scenarios.length < 2}
            onClick={() => scenarios.remove(current.id)}
          >
            Delete
          </Button>
        </div>
      </details>
      {s.definition.context?.map((f) => (
        <FormFieldRenderer
          key={f.id}
          context={{
            ...context,
            session: {
              ...context.session!,
              setAnswerAt: (_, v) =>
                scenarios.setContext(f.id, v as typeof f.defaultValue),
            },
          }}
          node={{
            type: 'field',
            field: f,
            path: [f.id],
            required: !!f.required,
            ...('options' in f && { options: f.options }),
            ...(current.context[f.id] !== undefined && {
              value: current.context[f.id],
            }),
          }}
        />
      ))}
      {progress.steps.map((step) => (
        <section
          className="grid min-w-0 gap-3 border-t pt-4 [&>strong]:font-semibold [&>strong]:tracking-tight"
          key={step.id}
        >
          {projectFormStep({
            definition: s.definition,
            answers: current.answers,
            step,
            calculations: progress.calculations,
            decimalCalculations: progress.decimalCalculations,
          }).map((node, i) =>
            node.type === 'field' ? (
              <FormFieldRenderer
                node={node}
                context={context}
                key={node.field.id}
              />
            ) : (
              <span
                className={
                  node.type === 'heading'
                    ? 'font-semibold tracking-tight'
                    : 'text-muted-foreground text-xs'
                }
                key={i}
              >
                {node.text}
              </span>
            ),
          )}
          <details>
            <summary className="text-muted-foreground cursor-pointer text-xs">
              Why each question shows
            </summary>
            {inspectStudioFieldDecisions(s.definition, step).map((x) => (
              <div key={JSON.stringify(x.answerPath)}>
                {plainLabel(s.definition, x.label)} ·{' '}
                {!x.visible
                  ? 'hidden'
                  : (x.required && 'required') || 'optional'}{' '}
                {x.visibleWhen && describe(s.definition, x.visibleWhen)}{' '}
                {x.requiredWhen && describe(s.definition, x.requiredWhen)}
              </div>
            ))}
          </details>
        </section>
      ))}
      <div
        role="status"
        className={
          final.ok
            ? 'rounded-lg bg-emerald-500/10 p-3 text-sm font-medium text-emerald-700 dark:text-emerald-300'
            : 'bg-muted rounded-lg p-3 text-xs'
        }
      >
        {final.ok
          ? 'Ending · ' + endingName(s, final.value.outcomeId)
          : missing.map(({ text, names }) => (
              <p key={text}>
                {names.length ? names.join(', ') + ' · ' : ''}
                {text}
              </p>
            ))}
      </div>
    </div>
  );
}
export function FormThemeEditor({ studio: s }: { studio: Studio }) {
  const t = s.presentation.theme;

  function change(patch: Theme) {
    s.style({ ...s.presentation, theme: { ...t, ...patch } });
  }

  return (
    <div className="grid min-w-0 gap-5 text-[13px] [&_h3]:mb-2.5 [&_h3]:font-medium">
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <span className="font-medium">Cover</span>
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground text-xs"
            onClick={() =>
              change({
                cover: t.cover && t.cover !== 'none' ? 'none' : 'horizon',
              })
            }
          >
            {t.cover && t.cover !== 'none' ? 'Remove' : 'Add cover'}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['horizon', 'coast', 'ember'] as const).map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              aria-label={c + ' cover'}
              aria-pressed={c === t.cover}
              onClick={() => change({ cover: c })}
              className="ring-offset-background relative h-12 overflow-hidden rounded-md transition-opacity hover:opacity-85 aria-pressed:ring-2 aria-pressed:ring-indigo-500 aria-pressed:ring-offset-2 [&_svg]:h-full"
            >
              <FormCover cover={c} />
            </button>
          ))}
        </div>
      </section>
      <ThemeBasics studio={s} />
      <div className="grid gap-4 border-y py-5">
        {(
          [
            { key: 'width', label: 'Form width', values: ['narrow', 'wide'] },
            { key: 'spacing', label: 'Spacing', values: ['compact', 'roomy'] },
            { key: 'background', label: 'Surface', values: ['card', 'muted'] },
          ] as const
        ).map(({ key, label, values }) => (
          <div className="flex items-center justify-between gap-2" key={key}>
            <span>{label}</span>
            <div
              role="group"
              aria-label={label}
              className="bg-muted grid grid-cols-2 rounded-lg p-0.5"
            >
              {values.map((v) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={(t[key] ?? values[0]) === v}
                  className="text-foreground/75 hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground rounded-md px-2 py-1.5 text-xs capitalize aria-pressed:shadow-xs"
                  onClick={() => change({ [key]: v })}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {(
        [
          ['numbered', 'Question numbers'],
          ['center', 'Center headings'],
          ['round', 'Rounded buttons'],
          ['hideProgress', 'Hide progress'],
        ] as const
      ).map(([k, name]) => (
        <label
          key={k}
          className="flex cursor-pointer items-center justify-between gap-3"
        >
          {name}
          <input
            type="checkbox"
            role="switch"
            className="bg-muted-foreground/35 h-5 w-8 cursor-pointer appearance-none rounded-full p-0.5 before:block before:size-4 before:rounded-full before:bg-white before:shadow-xs checked:bg-indigo-600 checked:before:translate-x-3 motion-safe:before:transition-transform rtl:checked:before:-translate-x-3"
            checked={!!t[k]}
            onChange={() => change({ [k]: !t[k] })}
          />
        </label>
      ))}
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground justify-self-start text-xs underline underline-offset-4"
        onClick={() => s.style({ ...s.presentation, theme: {} })}
      >
        Reset appearance
      </button>
    </div>
  );
}
