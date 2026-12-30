'use client';
import { useMemo, useRef, useState } from 'react';

import { PropertyChanges } from '@kit/properties';
import { ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  WorkflowBuilder,
  isMapping,
  type Binding,
  AttemptDetails,
  type Step,
  StateMachineBuilder,
  WorkflowViewer,
  WorkflowTemplates,
  WorkflowVersionHistory,
  WorkflowPreview,
  executionOverlay,
  validateWorkflow,
  Choice,
  type SaveRequest,
  type SaveResult,
  type TransitionPolicy,
  type WorkflowWrite,
  type Draft,
  type Workflow,
  type WorkflowRun,
  type BuilderProps,
} from '@kit/workflow-builder';

import { registry, budgetRule, conditionSummary, usd } from './configuration';
import {
  crm,
  formFields,
  targets,
  operations,
  evaluate,
  owners,
  draft,
  sample,
  simulate,
  templates,
  large,
  type Sample,
} from './domain';
export const scopeKey = 'north/ada/access-1';
function Inputs({
  id,
  value,
  onChange,
}: {
  id: string;
  value: Sample;
  onChange: (v: Sample) => void;
}) {
  const patch = (fields: Partial<Sample>) => onChange({ ...value, ...fields });

  function choice(
    label: string,
    key: 'decision' | 'category',
    choices: string[],
  ) {
    return (
      <div className="w-44">
        <Choice
          label={label}
          value={value[key]}
          options={choices.map((id) => ({ id, label: id }))}
          onChange={(v) => patch({ [key]: v })}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      {['booking', 'vendor', 'support', 'import'].includes(id) ? null : (
        <label>
          Budget (USD)
          <Input
            type="number"
            value={Number.isFinite(value.budget) ? value.budget : ''}
            onChange={(e) => patch({ budget: e.target.valueAsNumber })}
          />
        </label>
      )}
      {id === 'crm' && (
        <label>
          Company
          <Input
            value={value.company}
            onChange={(e) => patch({ company: e.target.value })}
          />
        </label>
      )}
      {id === 'import' && (
        <label>
          Failed rows
          <Input
            type="number"
            value={Number.isFinite(value.failed) ? value.failed : ''}
            onChange={(e) => patch({ failed: e.target.valueAsNumber })}
          />
        </label>
      )}
      {id === 'vendor' && (
        <label>
          <input
            type="checkbox"
            checked={value.international}
            onChange={(e) => patch({ international: e.target.checked })}
          />{' '}
          International
        </label>
      )}
      {['vendor', 'document', 'purchase'].includes(id) &&
        choice('Decision', 'decision', [
          'pending',
          'approved',
          'rejected',
          ...(id === 'purchase' ? [] : ['changes']),
        ])}
      {id === 'support' &&
        choice('Category', 'category', ['Billing', 'Technical', 'Other'])}
      {id === 'booking' && (
        <>
          <label>
            <input
              type="checkbox"
              checked={value.active}
              onChange={(e) => patch({ active: e.target.checked })}
            />{' '}
            Active
          </label>
          <label>
            <input
              type="checkbox"
              checked={value.rescheduled}
              onChange={(e) => patch({ rescheduled: e.target.checked })}
            />{' '}
            Rescheduled
          </label>
        </>
      )}
      <label>
        <input
          type="checkbox"
          checked={value.failure}
          onChange={(e) => patch({ failure: e.target.checked })}
        />{' '}
        Simulate delivery failure
      </label>
    </div>
  );
}

function Changes({ before, after }: { before: Draft; after: Draft }) {
  const rows = after.definition.nodes.flatMap((n) => {
    const old = before.definition.nodes.find((p) => p.id === n.id);
    if (!old || old.type !== n.type) return [];

    if (
      n.type === 'map' &&
      isMapping(old.config.mapping) &&
      isMapping(n.config.mapping)
    ) {
      const previous = old.config.mapping;
      const current = n.config.mapping;

      const source = (binding: Binding | undefined) => {
        if (!binding) return 'Unmapped';
        const ref = binding.value;

        const label =
          ref && typeof ref === 'object'
            ? (formFields.find((f) => f.id === ref.field)?.label ??
              'Upstream field')
            : 'Constant';

        return [
          label,
          operations.find((op) => op.id === binding.transform)?.label,
        ]
          .filter(Boolean)
          .join(' · ');
      };

      return targets.flatMap((t) => {
        const a = source(previous[t.id]),
          b = source(current[t.id]);

        if (a === b) return [];

        return [
          { id: n.id + '/' + t.id, label: n.name + ' · ' + t.label, a, b },
        ];
      });
    }

    const describe = (step: Step) => {
      if (step.type === 'condition') return conditionSummary(step.config);

      if (step.type === 'assign')
        return (
          owners.find((o) => o.id === step.config.owner)?.label ??
          'Unavailable owner'
        );

      if (step.type === 'task' && typeof step.config.title === 'string')
        return step.config.title;

      return step.name;
    };

    const a = describe(old),
      b = describe(n);

    return a === b ? [] : [{ id: n.id, label: n.name, a, b }];
  });

  return (
    <div className="grid gap-2">
      {rows.map((r) => (
        <div key={r.id} className="grid gap-1 rounded-lg border p-3 text-sm">
          <strong>{r.label}</strong>
          <span className="text-muted-foreground">{r.a}</span>
          <span>→ {r.b}</span>
        </div>
      ))}
      {(before.definition.name !== after.definition.name ||
        before.definition.nodes.length !== after.definition.nodes.length) && (
        <PropertyChanges
          fields={{
            name: { type: 'text', label: 'Name' },
            count: { type: 'number', label: 'Step count' },
          }}
          before={{
            name: before.definition.name,
            count: before.definition.nodes.length,
          }}
          after={{
            name: after.definition.name,
            count: after.definition.nodes.length,
          }}
        />
      )}
    </div>
  );
}

function outcome(w: Workflow, input: Sample, id: string) {
  try {
    const { events, effects } = evaluate(w, input);
    const i = events.findIndex((e) => e.node === id);
    const target = effects[i + 1]?.step;
    const via = events[i + 1]?.via;
    const route = w.edges.find((e) => e.id === via);
    const data = effects[i]?.data;
    const amount = data?.budget ?? input.budget;
    if (i < 0 || !target || !route || typeof amount !== 'number') return;

    return {
      amount,
      label: (route.output === 'yes' ? 'Yes' : 'No') + ' → ' + target.name,
    };
  } catch {
    return;
  }
}

function Decision({
  w,
  step,
  input,
  change,
}: {
  w: Workflow;
  step: Step;
  input: Sample;
  change: (s: Sample) => void;
}) {
  const rule = budgetRule(step.config);
  if (!rule || !rule.value) return null;
  const result = outcome(w, input, step.id);
  const t = Number(rule.value);

  const unavailable = Number.isFinite(input.budget)
    ? 'This sample did not reach a valid route.'
    : 'Enter a sample budget.';

  return (
    <section className="grid gap-2 border-t pt-3">
      <div className="flex items-center justify-between">
        <strong>Try an enquiry</strong>
        <span className="text-muted-foreground text-xs">Simulation only</span>
      </div>
      <label className="grid gap-1">
        <span className="text-muted-foreground text-xs">
          Sample budget (USD)
        </span>
        <Input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(input.budget) ? input.budget : ''}
          onChange={(e) => change({ ...input, budget: e.target.valueAsNumber })}
        />
      </label>
      <div
        role="status"
        className="grid gap-1 rounded-lg border border-blue-500/20 bg-blue-500/5 p-2.5 text-xs"
      >
        {result ? (
          <>
            <strong className="text-sm text-blue-700 dark:text-blue-300">
              {result.label}
            </strong>
            Resolved budget {usd.format(result.amount)} ·{' '}
            {conditionSummary(step.config)}
          </>
        ) : (
          unavailable
        )}
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer py-1 font-medium">
          Test both routes
        </summary>
        {[t - 1, t, t + 1].map((amount, i) => (
          <div className="flex justify-between gap-2 py-1 tabular-nums" key={i}>
            {usd.format(amount)}
            <span>
              {outcome(w, { ...input, budget: amount }, step.id)?.label ??
                'Unavailable'}
            </span>
          </div>
        ))}
      </details>
    </section>
  );
}
export function Versions({
  versions,
  current,
  restore,
}: {
  versions: Draft[];
  current: Draft;
  restore: (value: Draft) => void;
}) {
  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <ActivityTimeline
        items={versions.map((v, i) => ({
          id: v.definition.revision,
          kind: 'created' as const,
          subject: 'Published revision ' + v.definition.revision,
          createdAt: new Date(Date.UTC(2027, 0, 20 - i)).toISOString(),
        }))}
      />
      <WorkflowVersionHistory
        versions={versions}
        current={current}
        restore={restore}
        review={(before, after) => <Changes before={before} after={after} />}
      />
    </div>
  );
}
const dealTransitions: TransitionPolicy = ({ source, target }) => {
  if (source === 'lead' && target === 'won') return { permissions: [] };

  if (target === 'won')
    return {
      permissions: [{ id: 'close', label: 'Close deal' }],
      guards: [{ id: 'manager', label: 'Manager approval' }],
      requireGuard: source !== 'proposal',
    };

  const action = target === 'lost' ? 'close' : 'update';
  return { permissions: [{ id: action, label: action }], guards: [] };
};

export default function Studio({
  initial = crm,
  initialAnswers,
  scope = scopeKey,
  mode = 'edit',
  selected,
}: {
  initial?: Workflow;
  initialAnswers?: Partial<Sample>;
  scope?: string;
  mode?: 'edit' | 'versions' | 'simulation' | 'viewer' | 'issues' | 'outline';
  selected?: string;
}) {
  const [value, update] = useState(() => draft(structuredClone(initial)));
  const [ids, select] = useState(selected ? [selected] : []);
  const [input, change] = useState({ ...sample, ...initialAnswers });

  const [run, show] = useState<WorkflowRun>();

  const [versions, set] = useState<Draft[]>(() =>
    initial.revision === '0' ||
    !initial.nodes.length ||
    validateWorkflow(initial, registry).some((i) => i.severity === 'error')
      ? []
      : [
          draft(initial),
          draft({
            ...initial,
            name: 'Previous ' + initial.name,
            revision: '0',
          }),
        ],
  );

  const revision = useRef(initial.revision),
    [conflict, simulateConflict] = useState(false);

  const [generation, reset] = useState(0);
  const [drop, loseResponse] = useState(false);
  const [auto, autosave] = useState(false);
  const [writes, count] = useState(0);
  const [paused, pause] = useState(false);
  const [unresolved, track] = useState<WorkflowWrite>();

  const receipt = useRef<{
    intent: WorkflowWrite;
    revision: string;
    available: boolean;
  } | null>(null);

  const w = value.definition;

  const decision = w.nodes.find(
    (n) => ids[0] === n.id && n.type === 'condition',
  );

  const automatic = useMemo(() => {
    if (!decision || !budgetRule(decision.config)) return;

    try {
      return simulate(value, input);
    } catch {
      return;
    }
  }, [decision, value, input]);

  function setInput(next: Sample) {
    show(undefined);
    change(next);
  }

  function edit(next: Draft) {
    show(undefined);
    update(next);
  }

  async function save(req: SaveRequest, release = false): Promise<SaveResult> {
    if (mode === 'versions') count((n) => n + 1);
    await new Promise((resolve) => setTimeout(resolve, 250));

    if (conflict || req.expectedRevision !== revision.current)
      return {
        status: 'conflict',
        message:
          'Another editor saved this workflow. Recover your changes in a new draft.',
      };

    if (
      release &&
      validateWorkflow(
        req.draft.definition,
        registry,
        [],
        undefined,
        dealTransitions,
      ).some((p) => p.severity === 'error')
    )
      return { status: 'conflict', message: 'Fix validation errors.' };

    const next = String(Number(revision.current) + 1);
    revision.current = next;

    if (release)
      set((list) => [
        {
          ...req.draft,
          definition: { ...req.draft.definition, revision: next },
        },
        ...list,
      ]);

    if (drop) {
      receipt.current = {
        intent: { ...req, operation: release ? 'publish' : 'save' },
        revision: next,
        available: false,
      };

      throw Error('Response lost.');
    }

    return { status: 'saved', revision: next };
  }

  const Builder = w.mode === 'machine' ? StateMachineBuilder : WorkflowBuilder;

  const settings: BuilderProps = {
    scopeKey: scope + '/' + generation,
    registry,
    value,
    selection: ids,
    onSelectionChange: select,
    permissions: ['update', 'close', 'approve'],
    transitionPolicy: dealTransitions,
    className: 'h-[max(540px,calc(100dvh-102px))]',
    ...(mode === 'simulation' ? { initialPanel: 'test' as const } : {}),
    ...(mode === 'versions' || mode === 'issues' || mode === 'outline'
      ? { initialPanel: mode }
      : {}),
    ...(run ? { overlay: executionOverlay(run) } : {}),
    ...(automatic ? { inspectorOverlay: executionOverlay(automatic) } : {}),
  };

  if (mode === 'viewer') return <WorkflowViewer {...settings} />;

  return (
    <main className="grid min-w-0 gap-4 p-2 sm:p-4">
      {mode === 'versions' && (
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={drop}
              onChange={(e) => loseResponse(e.target.checked)}
            />
            Lose response and first receipt check
          </label>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => autosave(e.target.checked)}
            />
            Enable autosave
          </label>
          <span>Write requests · {writes}</span>
          {(unresolved || paused) && (
            <button
              type="button"
              className="underline"
              onClick={() => pause(!paused)}
            >
              {paused ? 'Reopen editor' : 'Leave editor'}
            </button>
          )}
        </div>
      )}
      <Builder
        {...settings}
        loading={paused}
        {...(unresolved && { initialWrite: unresolved })}
        {...(mode === 'versions' && {
          onPendingWrite: (intent, requestId) =>
            track((current) => {
              if (intent) return intent;
              return current?.requestId === requestId ? undefined : current;
            }),
        })}
        {...(auto ? { autosaveMs: 400 } : {})}
        {...(versions[0] ? { liveVersion: versions[0] } : { unsaved: true })}
        review={(before, after) => <Changes before={before} after={after} />}
        versionPanel={(restore) => (
          <>
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={conflict}
                onChange={(e) => simulateConflict(e.target.checked)}
              />
              Simulate save conflict
            </label>
            {versions.length ? (
              <Versions versions={versions} current={value} restore={restore} />
            ) : (
              <p>No published versions for this copy.</p>
            )}
          </>
        )}
        details={(step) => (
          <>
            {step.type === 'condition' && (
              <Decision w={w} step={step} input={input} change={setInput} />
            )}
            {run && (
              <AttemptDetails
                events={run.events.filter((e) => e.node === step.id)}
              />
            )}
          </>
        )}
        onChange={edit}
        onSave={(req) => save(req)}
        onPublish={(req) => save(req, true)}
        onReconcile={async (intent) => {
          const entry = receipt.current;

          if (!entry || JSON.stringify(entry.intent) !== JSON.stringify(intent))
            return {
              status: 'unknown',
              message: 'Receipt unavailable for this request.',
            };

          if (!entry.available) {
            entry.available = true;

            return {
              status: 'unknown',
              message: 'Receipt check failed. Check again.',
            };
          }

          return { status: 'saved', revision: entry.revision };
        }}
        onRecover={(local) => {
          track(undefined);
          simulateConflict(false);
          select([]);
          set([]);
          change(sample);
          revision.current = '0';

          edit({
            ...local,
            definition: {
              ...local.definition,
              id: crypto.randomUUID(),
              revision: '0',
              name: local.definition.name + ' copy',
            },
          });

          reset((n) => n + 1);
        }}
        testPanel={
          w.mode === 'automation' ? (
            <WorkflowPreview
              draft={value}
              input={input}
              simulate={simulate}
              result={run}
              onResult={show}
            >
              <Inputs
                id={
                  typeof initial.meta?.templateId === 'string'
                    ? initial.meta.templateId
                    : initial.id
                }
                value={input}
                onChange={setInput}
              />
            </WorkflowPreview>
          ) : undefined
        }
      />
    </main>
  );
}
export function VersionDemo() {
  const [south, switchTeam] = useState(false);
  const scope = south ? 'south/ada/access-2' : scopeKey;

  return (
    <div>
      <Button
        className="mx-4 mt-3"
        variant="outline"
        size="sm"
        onClick={() => switchTeam(!south)}
      >
        Switch to {south ? 'North' : 'South'} workspace
      </Button>
      <Studio
        key={scope}
        scope={scope}
        initial={
          south
            ? { ...crm, name: 'South enquiries', nodes: [], edges: [] }
            : crm
        }
        mode="versions"
      />
    </div>
  );
}
export function Gallery() {
  const [chosen, pick] = useState<Workflow>();

  return (
    <div className="grid gap-4 p-4">
      {chosen ? (
        <>
          <Button variant="outline" onClick={() => pick(undefined)}>
            Back to templates
          </Button>
          <Studio initial={chosen} />
        </>
      ) : (
        <WorkflowTemplates
          templates={templates.map((t) => ({
            ...t,
            meta: { ...t.meta, templateId: t.id },
          }))}
          registry={registry}
          onChoose={(d) => pick(d.definition)}
        />
      )}
    </div>
  );
}
export function Scale() {
  const [count, change] = useState(50);

  return (
    <div>
      <div className="flex gap-2 px-4 pt-3">
        {[10, 50, 100, 250].map((size) => (
          <Button
            variant={size === count ? 'default' : 'outline'}
            size="sm"
            key={size}
            onClick={() => change(size)}
          >
            {size} steps
          </Button>
        ))}
      </div>
      <Studio key={count} initial={large(count)} />
    </div>
  );
}
