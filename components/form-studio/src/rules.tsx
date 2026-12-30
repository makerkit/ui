'use client';
import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { move } from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import { endingName } from './diagnostics';
import {
  type Condition,
  type Studio,
  type Selection,
  type Branch,
  listStudioRuleOperands,
  inspectStudioRoutes,
  title,
  newPage,
} from './model';
import { StudioSelect } from './picker';
export { ConditionEditor } from './condition-editor';
import { ConditionEditor } from './condition-editor';

/** A branch the author is still writing. It is not part of the form, so it
 * leads nobody anywhere, until it says when and where. Leaving drops it. */
export function BranchDraft({
  studio: s,
  location,
  question,
  choices,
  to: first,
  word,
  done,
  cancel,
}: {
  studio: Studio;
  location: Selection;
  question?: string | undefined;
  choices: ReadonlyArray<{ value: string; label: string }>;
  to?: string | undefined;
  word: string;
  done: (when: Condition, to: string) => void;
  cancel: () => void;
}) {
  const [when, tell] = useState<Condition>();
  const [to, lead] = useState(first);
  const root = useRef<HTMLDivElement>(null);

  // The row can start below the edge of the panel.
  useLayoutEffect(() => {
    root.current
      ?.querySelector<HTMLElement>('[data-slot=select-trigger]')
      ?.focus({ preventScroll: true });

    root.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const missing = when ? 'where it leads' : 'when it applies';

  return (
    <div
      ref={root}
      role="group"
      aria-label="New branch"
      className="grid min-w-0 scroll-m-3 gap-2 rounded-xl border border-dashed p-3 [&_section]:border-0 [&_section]:p-0"
    >
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">{word}</span>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label="Discard branch"
          onClick={cancel}
        >
          <X />
        </Button>
      </div>
      <ConditionEditor
        studio={s}
        label="Choose when"
        location={location}
        question={question}
        condition={when}
        open
        onChange={(next) => {
          tell(next);

          if (next && to !== undefined) {
            done(next, to);
          }
        }}
      />
      <StudioSelect
        label="Go to"
        placeholder="Choose where to go"
        value={to ?? '@unset'}
        choices={choices}
        onChange={(next) => {
          lead(next);

          if (when) {
            done(when, next);
          }
        }}
      />
      <p className="text-muted-foreground text-xs">
        Not used yet. Choose{' '}
        {when || to !== undefined
          ? missing
          : 'when it applies and where it leads'}
        .
      </p>
    </div>
  );
}

export function FormRouteEditor({
  studio: s,
  selected,
  draft,
  settled,
}: {
  studio: Studio;
  selected?: number | undefined;
  /** Start a branch, for example one drawn on the graph to a destination. */
  draft?: { to: string } | undefined;
  settled?: (index?: number) => void;
}) {
  const { step, definition: d } = s;
  const page = inspectStudioRoutes(d).find((p) => p.step.id === step.id)!;
  const location = { stepId: step.id };
  const branches = step.branches ?? [];
  const later = d.steps.slice(d.steps.indexOf(step) + 1);

  const update = (items: ReadonlyArray<Branch>) =>
    s.apply([{ type: 'step.branches', ...location, branches: items }]);

  const root = useRef<HTMLElement>(null);
  const [drafting, write] = useState<string | undefined>(draft && step.id);
  // Whatever was used may be gone, and the shortcuts need a place to arrive.
  const stay = () =>
    root.current?.querySelector<HTMLElement>('[data-add-branch]')?.focus();

  const add = () => {
    if (listStudioRuleOperands(d, location).length) {
      write(step.id);
    } else {
      s.report('Add a question before creating a conditional route.');
    }
  };

  const route = (value: string): Branch['to'] =>
    value.startsWith('@') ? { outcome: value.slice(1) } : value || null;

  const choices = [
    {
      value: '',
      label: 'Ending · ' + endingName(s, d.defaultOutcome),
    },
    ...later.map((p) => ({ value: p.id, label: title(p, d) })),
    ...(d.outcomes ?? []).map((o) => ({
      value: '@' + o.id,
      label: 'Ending · ' + endingName(s, o.id),
    })),
  ];

  return (
    <section
      ref={root}
      className="grid min-w-0 gap-3 text-[13px]"
      aria-label="Routing"
    >
      <div className="flex items-center justify-between">
        <strong>Routing</strong>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-add-branch=""
          onClick={add}
        >
          + Branch
        </Button>
      </div>
      {page.routes.map(({ index: i, branch: b }) => {
        const change = (next: Branch) =>
          update(branches.map((item, j) => (i === j ? next : item)));

        const target = b.to;
        let dest = typeof target === 'string' ? target : '';

        if (typeof target === 'object' && target) {
          dest = '@' + target.outcome;
        }

        return (
          <section
            key={step.id + i}
            className={
              'bg-muted/35 grid min-w-0 gap-3 rounded-xl border p-3 ' +
              (selected === i ? 'ring-primary ring-2' : '')
            }
          >
            <div className="flex items-center">
              <span className="font-medium text-indigo-700 dark:text-indigo-300">
                {i === 0 ? 'If' : 'Else if'}
              </span>
              <div className="ms-auto flex">
                {[-1, 1].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!branches[i + n]}
                    aria-label={n < 0 ? 'Earlier branch' : 'Later branch'}
                    onClick={() => update(move(branches, i, i + n))}
                  >
                    {n < 0 ? <ArrowUp /> : <ArrowDown />}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Remove branch"
                  onClick={() => {
                    if (update(branches.filter((_, j) => i !== j))) {
                      stay();
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
            <ConditionEditor
              studio={s}
              label="Edit condition"
              location={location}
              condition={b.when}
              onChange={(when) => when && change({ ...b, when })}
            />
            <span className="font-medium">Then go to</span>
            <StudioSelect
              label="Destination"
              value={String(dest)}
              onChange={(chosen) => change({ ...b, to: route(chosen) })}
              choices={choices}
            />
          </section>
        );
      })}
      {drafting === step.id && (
        <BranchDraft
          key={step.id}
          studio={s}
          location={location}
          question={step.fields.at(-1)?.id}
          choices={choices}
          to={draft?.to}
          word={branches.length ? 'Else if' : 'If'}
          done={(when, to) => {
            if (!update([...branches, { when, to: route(to) }])) {
              return;
            }

            write(undefined);
            stay();
            settled?.(branches.length);
          }}
          cancel={() => {
            write(undefined);
            stay();
            settled?.();
          }}
        />
      )}
      <div className="grid gap-1 rounded-xl border p-3">
        <strong>Otherwise</strong>{' '}
        {later[0]
          ? title(later[0], d)
          : 'Ending · ' + endingName(s, d.defaultOutcome)}
      </div>
      <Button
        size="sm"
        variant="outline"
        type="button"
        onClick={() => {
          const step = newPage();

          s.apply(
            [
              {
                type: 'step.insert',
                step,
                ...(page.fallback && { before: page.fallback }),
              },
            ],
            { stepId: step.id },
          );
        }}
      >
        Insert next page
      </Button>
    </section>
  );
}
