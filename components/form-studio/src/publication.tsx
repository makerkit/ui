'use client';
import { TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';

import { analyzeDefinition } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import {
  changeNames,
  endingName,
  sayIssue,
  sayMisplaced,
  sayWarning,
  sayUnwritten,
} from './diagnostics';
import {
  type AuthoringRemote,
  uid,
  type Studio,
  title,
  type FlowDefinition,
  type AuthoringCandidate,
  type StudioCutover,
  compareDefinitions,
  locateStudioDiagnostic,
  restoreSteps,
  inspectStudioFallthroughChanges,
} from './model';
import { StudioSelect } from './picker';
export type { Revision } from './revision-preview';
import {
  type Revision,
  DesignComparison,
  publicationChecks,
} from './revision-preview';

/** Mistakes show while editing. Everything else can wait for publishing: a new
 * ending has no branch yet, and saying so at once only gets in the way. */
export function FormValidationPanel({
  studio: s,
  warnings = false,
}: {
  studio: Studio;
  warnings?: boolean;
}) {
  const report = useMemo(
    () =>
      analyzeDefinition(s.definition, {
        customFields: s.extensions,
      }),
    [s.definition, s.extensions],
  );

  const misplaced = useMemo(
    () => (warnings ? sayMisplaced(s, s.extensions) : undefined),
    [s, warnings],
  );

  const found = [
    ...(misplaced ? [{ ...misplaced, error: true }] : []),
    ...report.issues.map((issue) => ({
      path: issue.path,
      text: sayIssue(s.definition, issue),
      error: true,
    })),
    ...(warnings
      ? report.warnings.map((warning) => ({
          path: warning.path,
          text: sayWarning(s, warning),
          error: false,
        }))
      : []),
    ...(warnings ? sayUnwritten(s.definition, s.tools) : []),
  ].filter((x, i, all) => all.findIndex((y) => y.text === x.text) === i);

  if (!found.length) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Things to check"
      className={warnings ? 'grid gap-2' : 'flex flex-wrap gap-2 px-4 py-2'}
    >
      {found.map(({ path, text, error }) => {
        const location = locateStudioDiagnostic(s.definition, path);

        return (
          <button
            type="button"
            className="hover:bg-muted flex items-start gap-2 rounded-lg border px-3 py-2 text-start text-[13px] disabled:pointer-events-none"
            key={text}
            disabled={!location}
            onClick={() =>
              location &&
              s.select(location.field ?? { stepId: location.stepId })
            }
          >
            <TriangleAlert
              aria-hidden
              size={15}
              className={
                'mt-0.5 shrink-0 ' +
                (error ? 'text-destructive' : 'text-amber-600')
              }
            />
            <span>{text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Differences({
  studio: s,
  before,
  after,
}: {
  studio: Studio;
  before: FlowDefinition;
  after: FlowDefinition;
}) {
  const diff = compareDefinitions(before, after, s.extensions);

  if (!diff.ok) {
    return <p>Could not compare these versions.</p>;
  }

  const name = changeNames(s.presentation, after, before);

  return (
    <ul className="grid max-h-60 gap-1 overflow-auto text-sm">
      {diff.value.map((change, i) => {
        const node = change.kind === 'removed' ? change.before : change.after;

        return (
          <li key={i}>
            {name(node.kind, node.id)} · {change.kind}{' '}
            {change.kind === 'changed' &&
              [...change.properties, ...(change.moved ? ['moved'] : [])].join(
                ', ',
              )}
          </li>
        );
      })}
      {inspectStudioFallthroughChanges(before, after).map((x) => (
        <li key={x.stepId}>
          {name('step', x.stepId)} now continues to{' '}
          {x.after ? name('step', x.after) : 'the end'}
        </li>
      ))}
    </ul>
  );
}

export function FormPublicationReview({
  studio: s,
  candidate,
  previous,
  confirm,
  pending,
  name,
}: {
  studio: Studio;
  name?: string | undefined;
  candidate: AuthoringCandidate;
  previous: Revision | undefined;
  confirm: (policy: StudioCutover) => void;
  pending: boolean;
}) {
  const [policy, set] = useState<StudioCutover>('finish-drafts');
  const problems = publicationChecks(s);

  const stale =
    candidate.workingVersion !== s.draft.getSnapshot().workingVersion;

  return (
    <div className="grid gap-4">
      <div className="bg-muted/40 rounded-xl border p-4">
        <h3 className="font-semibold tracking-tight">
          {name ?? title(candidate.definition.steps[0]!, candidate.definition)}
        </h3>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {[
            ['Pages', candidate.definition.steps.length],
            [
              'Questions',
              candidate.definition.steps.reduce(
                (n, step) => n + step.fields.length,
                0,
              ),
            ],
            [
              'Branches',
              candidate.definition.steps.reduce(
                (n, step) => n + (step.branches?.length ?? 0),
                0,
              ),
            ],
          ].map(([label, count]) => (
            <div key={label}>
              <span className="text-muted-foreground block text-xs">
                {label}
              </span>
              <strong className="text-xl tabular-nums">{count}</strong>
            </div>
          ))}
        </div>
      </div>
      <p className="text-sm">
        {candidate.expectedPublishedRevisionId
          ? 'New respondents will get this version instead of the published one.'
          : 'This will be the first published version of this form.'}
      </p>
      {previous && (
        <Differences
          studio={s}
          before={previous.definition}
          after={candidate.definition}
        />
      )}
      {previous && <DesignComparison studio={s} revision={previous} />}
      <FormValidationPanel studio={s} warnings />
      {problems.map((p) => (
        <p key={p} role="alert" className="text-destructive text-sm">
          {p}
        </p>
      ))}
      {candidate.expectedPublishedRevisionId && (
        <>
          <label className="grid gap-2 text-[13px] font-medium">
            People who already started
            <StudioSelect
              label="People who already started"
              value={policy}
              onChange={(chosen) => set(chosen as StudioCutover)}
              choices={[
                {
                  value: 'finish-drafts',
                  label: 'Can finish the version they started',
                },
                { value: 'keep-open', label: 'Previous version stays open' },
                {
                  value: 'close-previous',
                  label: 'Close the previous version',
                },
                {
                  value: 'close-all-earlier',
                  label: 'Close every earlier version',
                },
              ]}
            />
          </label>
          <p className="text-muted-foreground text-[13px]">
            Answers stay with the version they were given to. A closed version
            accepts no more answers.
          </p>
        </>
      )}
      <details>
        <summary className="cursor-pointer text-[13px] font-medium">
          View code
        </summary>
        <pre className="max-h-52 overflow-auto text-xs">
          {JSON.stringify(candidate.definition, null, 2)}
        </pre>
      </details>
      {stale && <p role="alert">Draft changed. Reopen review.</p>}
      <Button
        className="bg-indigo-600 text-white hover:bg-indigo-700"
        disabled={pending || stale || problems.length > 0}
        onClick={() => confirm(policy)}
      >
        Confirm publication
      </Button>
    </div>
  );
}

export function FormVersionHistory({
  studio: s,
  revisions,
  close,
}: {
  studio: Studio;
  revisions: ReadonlyArray<Revision>;
  close: () => void;
}) {
  return (
    <div className="grid gap-3">
      {revisions.map((r) => {
        const { steps: _, ...a } = r.definition;
        const { steps: __, ...b } = s.definition;
        const compatible = JSON.stringify(a) === JSON.stringify(b);

        return (
          <section key={r.id} className="grid gap-2 border-b pb-3">
            <b>{r.id}</b>
            <Differences
              studio={s}
              before={s.definition}
              after={r.definition}
            />
            <DesignComparison studio={s} revision={r} />
            {compatible ? (
              <Button
                variant="outline"
                onClick={() => {
                  if (
                    s.apply(
                      restoreSteps(s.definition, r.definition),
                      { stepId: r.definition.steps[0]!.id },
                      undefined,
                      r.presentation,
                      'restore',
                    )
                  ) {
                    close();
                  }
                }}
              >
                Restore to draft
              </Button>
            ) : (
              <p>
                This version has other endings, context or scoring, so it can’t
                be restored here.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

// Outcomes are definition-level metadata. The SDK has no outcome command.
// Require a reviewed, version-checked server baseline instead of faking history.
export function OutcomeEditor({
  studio: s,
  save,
  close,
}: {
  studio: Studio;
  save: (
    candidate: AuthoringCandidate,
    definition: FlowDefinition,
  ) => Promise<AuthoringRemote>;
  close: () => void;
}) {
  const [candidate] = useState(() => s.draft.capture());

  const [items, set] = useState(() =>
    (candidate.definition.outcomes ?? []).map((o) => ({
      ...o,
      label: endingName(s, o.id),
    })),
  );

  const [primary, choose] = useState(candidate.definition.defaultOutcome ?? '');
  const [message, report] = useState('');
  const [pending, wait] = useState(false);
  const { defaultOutcome: _, ...base } = candidate.definition;

  const next = {
    ...base,
    outcomes: items,
    ...(primary && { defaultOutcome: primary }),
  };

  const valid = analyzeDefinition(next, { customFields: s.extensions }).valid;

  async function submit() {
    if (!valid || pending) {
      return;
    }

    wait(true);

    try {
      const remote = await save(candidate, next);

      const result = s.draft.reconcile(
        remote,
        'use-remote',
        candidate.workingVersion,
      );

      if (result.kind !== 'reconciled') {
        throw Error();
      }

      close();
    } catch {
      report(
        'We couldn’t confirm that the endings were saved. Reload the form before trying again.',
      );
    } finally {
      wait(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm">
        Saving here cannot be undone. Answers already given keep the ending they
        were given.
      </p>
      {items.map((o, i) => (
        <label key={o.id}>
          <span className="sr-only">{'Ending ' + (i + 1)}</span>
          <Input
            aria-label={'Ending ' + (i + 1)}
            value={o.label}
            onChange={(e) =>
              set(
                items.map((x) =>
                  x === o ? { ...o, label: e.target.value } : x,
                ),
              )
            }
          />
          <button
            type="button"
            className="text-xs underline"
            onClick={() => {
              set(items.filter((x) => x !== o));

              if (primary === o.id) {
                choose('');
              }
            }}
          >
            Remove ending
          </button>
        </label>
      ))}
      <Button
        variant="outline"
        onClick={() => {
          const id = uid('end');
          set([...items, { id, label: 'Thank you' }]);
          // The only ending is the one people should see.
          if (!items.length) {
            choose(id);
          }
        }}
      >
        Add ending
      </Button>
      {!!items.length && (
        <div className="grid gap-1.5 text-sm">
          <span aria-hidden>Shown unless a branch chooses another</span>
          <StudioSelect
            label="Default ending"
            value={primary}
            onChange={(chosen) => choose(chosen)}
            choices={[
              { value: '', label: endingName(s, undefined) },
              ...items.map((o) => ({ value: o.id, label: o.label })),
            ]}
          />
        </div>
      )}
      {!valid && (
        <p role="alert">
          Every ending needs a name, and no branch may lead to a removed one.
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      <Button
        disabled={!valid || pending || !!message}
        onClick={() => void submit()}
      >
        Save endings
      </Button>
    </div>
  );
}
