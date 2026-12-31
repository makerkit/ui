'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  Circle,
  CircleSlash,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Textarea } from '@kit/ui/textarea';

import {
  changePlan,
  inspectPlan,
  samePlanStep,
  type AgentPlanStep,
  type AgentStepStatus,
  type PlanMutation,
} from './planning';

export interface AgentPlanSummary {
  completed: number;
  total: number;
  canApprove: boolean;
}

export interface AgentPlanProps {
  steps: ReadonlyArray<AgentPlanStep>;
  onChange?: (steps: Array<AgentPlanStep>) => void;
  /** Change this to discard open editors when the authorized plan changes. */
  planKey?: string;
  createId?: () => string;
  title?: ReactNode;
  description?: ReactNode;
  pending?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  actions?: ReactNode | ((summary: AgentPlanSummary) => ReactNode);
  renderDetails?: (step: AgentPlanStep) => ReactNode;
  renderStatus?: (step: AgentPlanStep) => ReactNode;
  className?: string;
  translate?: (label: string) => string;
}

type Draft = {
  original?: AgentPlanStep;
  title: string;
  description: string;
  dependsOn: ReadonlyArray<string>;
};

const identity = (text: string) => text;
const newId = () => crypto.randomUUID();

const statusIcon = {
  completed: Check,
  pending: Circle,
  running: LoaderCircle,
  failed: X,
  blocked: LockKeyhole,
  skipped: CircleSlash,
};

const tone: Record<AgentStepStatus, string> = {
  completed: 'bg-emerald-600 text-white',
  pending: 'text-muted-foreground',
  running: 'bg-sky-500/10 text-sky-600 dark:text-sky-300',
  failed: 'bg-destructive/10 text-destructive',
  blocked: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  skipped: 'text-muted-foreground',
};

function Status({ status, label }: { status: AgentStepStatus; label: string }) {
  const Icon = statusIcon[status];

  return (
    <span
      title={label}
      className={
        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ' +
        tone[status]
      }
    >
      <Icon
        aria-hidden
        className={
          status === 'running'
            ? 'size-3.5 motion-safe:animate-spin'
            : 'size-3.5'
        }
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

function StepEditor({
  draft,
  edit,
  earlier,
  disabled,
  stale,
  onSave,
  onCancel,
  t,
}: {
  draft: Draft;
  edit: (value: Draft) => void;
  earlier: ReadonlyArray<AgentPlanStep>;
  disabled: boolean;
  stale: boolean;
  onSave: () => void;
  onCancel: () => void;
  t: (text: string) => string;
}) {
  const locked = disabled || stale;
  const valid = !locked && !!draft.title.trim();

  return (
    <div
      data-slot="plan-editor"
      className="bg-muted/30 grid gap-3 rounded-xl border p-3 text-sm"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) {
          return;
        }

        if (event.key === 'Escape' && !disabled) {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <label className="grid gap-1 text-xs font-medium">
        {t('Step title')}
        <Input
          autoFocus
          value={draft.title}
          disabled={locked}
          onChange={(event) => edit({ ...draft, title: event.target.value })}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.nativeEvent.isComposing &&
              event.keyCode !== 229
            ) {
              event.preventDefault();

              if (valid) {
                onSave();
              }
            }
          }}
        />
      </label>
      <label className="grid gap-1 text-xs font-medium">
        {t('Details')}
        <Textarea
          value={draft.description}
          disabled={locked}
          onChange={(event) =>
            edit({ ...draft, description: event.target.value })
          }
        />
      </label>
      {earlier.length > 0 && (
        <fieldset
          disabled={locked}
          className="max-h-36 min-w-0 space-y-1 overflow-auto text-xs"
        >
          <legend className="mb-1 font-medium">{t('Depends on')}</legend>
          {earlier.map((step) => (
            <label key={step.id} className="flex items-center gap-2 py-0.5">
              <input
                type="checkbox"
                checked={draft.dependsOn.includes(step.id)}
                onChange={(event) =>
                  edit({
                    ...draft,
                    dependsOn: event.target.checked
                      ? [...draft.dependsOn, step.id]
                      : draft.dependsOn.filter((id) => id !== step.id),
                  })
                }
              />
              <span className="min-w-0 wrap-anywhere">{step.title}</span>
            </label>
          ))}
        </fieldset>
      )}
      {stale && (
        <p role="alert" className="text-destructive text-xs">
          {t('The plan changed. Cancel and review the current steps.')}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={onCancel}
        >
          {t('Cancel')}
        </Button>
        <Button type="button" size="sm" disabled={!valid} onClick={onSave}>
          {t('Save step')}
        </Button>
      </div>
    </div>
  );
}

type Controls = ReturnType<ReturnType<typeof inspectPlan>['controls']>;

function StepControls({
  step,
  controls,
  locked,
  change,
  onEdit,
  t,
}: {
  step: AgentPlanStep;
  controls: Controls;
  locked: boolean;
  change: (intent: PlanMutation) => void;
  onEdit: () => void;
  t: (text: string) => string;
}) {
  const { id, title } = step;

  const buttons = [
    { name: 'Edit', icon: Pencil, active: controls.edit, click: onEdit },
    {
      name: 'Move up',
      icon: ArrowUp,
      active: controls.up,
      click: () => change({ type: 'move', id, direction: 'up' }),
    },
    {
      name: 'Move down',
      icon: ArrowDown,
      active: controls.down,
      click: () => change({ type: 'move', id, direction: 'down' }),
    },
    {
      name: 'Remove',
      icon: Trash2,
      active: controls.remove,
      click: () => change({ type: 'remove', id }),
    },
  ];

  return (
    <div className="text-muted-foreground flex flex-wrap items-center">
      {buttons.map(({ name, icon: Icon, active, click }) => (
        <Button
          type="button"
          key={name}
          size="icon-sm"
          variant="ghost"
          aria-label={t(name) + ' ' + title}
          title={active ? t(name) : t('Check prerequisites and locked steps')}
          disabled={locked || !active}
          onClick={click}
        >
          <Icon aria-hidden />
        </Button>
      ))}
    </div>
  );
}

export function AgentPlan(props: AgentPlanProps) {
  return <PlanView key={props.planKey} {...props} />;
}

function PlanView({
  steps,
  title,
  description,
  children,
  pending = false,
  disabled = false,
  actions,
  onChange,
  createId = newId,
  renderStatus,
  renderDetails,
  className = '',
  translate: t = identity,
}: AgentPlanProps) {
  const heading = useId();
  const model = inspectPlan(steps);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, report] = useState(false);
  const locked = pending || disabled;
  const mutating = locked || !!draft || !!model.problem;

  const summary = {
    completed: model.completed,
    total: model.total,
    canApprove: !mutating && !!steps.length,
  };

  const editing = draft?.original;

  const earlier = editing
    ? steps.slice(
        0,
        steps.findIndex((row) => row.id === editing.id),
      )
    : steps;

  const outdated = !!editing && !samePlanStep(editing, model.find(editing.id));

  const stale =
    !!draft &&
    (outdated ||
      !!model.problem ||
      !onChange ||
      draft.dependsOn.some((id) => !earlier.some((item) => item.id === id)));

  function change(intent: PlanMutation) {
    if (!onChange || locked) {
      return;
    }

    const result = changePlan(steps, intent);

    if (!result) {
      report(true);
      return;
    }

    onChange(result);
    report(false);
    setDraft(null);
  }

  function begin(step?: AgentPlanStep) {
    report(false);

    setDraft({
      ...(step && { original: step }),
      title: step?.title ?? '',
      description: step?.description ?? '',
      dependsOn: step?.dependsOn ?? [],
    });
  }

  function save() {
    if (!draft || !draft.title.trim() || stale || locked) {
      return;
    }

    const changes = {
      title: draft.title.trim(),
      description: draft.description,
      dependsOn: draft.dependsOn,
    };

    if (draft.original) {
      change({ type: 'edit', original: draft.original, changes });
    } else {
      change({
        type: 'add',
        step: { id: createId(), ...changes, status: 'pending' },
      });
    }
  }

  const editor = draft && (
    <StepEditor
      draft={draft}
      earlier={earlier}
      disabled={locked}
      stale={stale}
      edit={setDraft}
      onSave={save}
      onCancel={() => {
        report(false);
        setDraft(null);
      }}
      t={t}
    />
  );

  const footer = typeof actions === 'function' ? actions(summary) : actions;

  return (
    <section
      aria-labelledby={heading}
      aria-busy={pending}
      data-slot="agent-plan"
      className={
        'bg-background/60 min-w-0 space-y-3 rounded-2xl border p-3.5 text-sm ' +
        className
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={heading} className="font-semibold wrap-anywhere">
          {title ?? t('Plan')}
        </h3>
        <span
          role="status"
          className="text-muted-foreground text-xs tabular-nums"
        >
          {model.completed} / {model.total} {t('completed')}
        </span>
      </header>
      {description && (
        <div className="text-muted-foreground text-sm">{description}</div>
      )}
      {model.problem && (
        <p role="alert" className="text-destructive text-xs">
          {t('Review step titles, IDs and prerequisite order.')}
        </p>
      )}
      <ol className="divide-y">
        {steps.map((step, i) => {
          const permissions = model.controls(step.id);
          const status = step.status ?? 'pending';
          const custom = renderStatus?.(step);
          const details = renderDetails?.(step);
          const editingHere = editing?.id === step.id && !model.problem;

          return (
            <li
              key={model.problem ? i : step.id}
              data-status={status}
              className="min-w-0 py-2.5"
            >
              {editingHere ? (
                editor
              ) : (
                <>
                  <div className="flex flex-wrap items-start gap-2">
                    {custom === undefined ? (
                      <Status status={status} label={t(status)} />
                    ) : (
                      custom
                    )}
                    <div className="min-w-32 flex-1 space-y-1 wrap-anywhere">
                      <p className="font-medium">{step.title}</p>
                      {details === undefined
                        ? step.description && (
                            <p className="text-muted-foreground text-[13px] whitespace-pre-wrap">
                              {step.description}
                            </p>
                          )
                        : details}
                      {!!step.dependsOn?.length && (
                        <p className="text-muted-foreground text-xs">
                          {t('After')}{' '}
                          {step.dependsOn
                            .map(
                              (id) =>
                                model.find(id)?.title ?? t('Missing step'),
                            )
                            .join(', ')}
                        </p>
                      )}
                    </div>
                    {onChange && permissions.edit && (
                      <StepControls
                        step={step}
                        controls={permissions}
                        locked={mutating}
                        change={change}
                        onEdit={() => begin(step)}
                        t={t}
                      />
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {(!editing || !model.find(editing.id) || model.problem) && editor}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {t('The step could not be saved. Check its ID and prerequisites.')}
        </p>
      )}
      {onChange && !draft && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={mutating}
          onClick={() => begin()}
        >
          <Plus aria-hidden />
          {t('Add step')}
        </Button>
      )}
      {children}
      {footer && (
        <fieldset
          disabled={!summary.canApprove}
          className="flex min-w-0 flex-wrap items-center justify-end gap-2 border-t pt-3"
        >
          {footer}
        </fieldset>
      )}
    </section>
  );
}
