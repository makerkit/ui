'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { WorkflowBuilder, type BuilderProps } from './builder';
import type { Overlay } from './canvas';
import type { Registry } from './controls';
import {
  compareDrafts,
  instantiate,
  restoreDraft,
  validateWorkflow,
  type Draft,
  type Workflow,
} from './model';
export type Attempt = {
  id: string;
  node: string;
  via?: string;
  status: string;
  time: string;
  duration: number;
  attempt: number;
  input?: string;
  output?: string;
  error?: string;
};
export type WorkflowRun = {
  id: string;
  snapshot: Draft;
  events: Array<Attempt>;
  status: string;
};
export function executionOverlay(run: WorkflowRun): Overlay {
  // Absence of an event is not evidence a step was skipped.
  const nodes: Record<string, string> = {};
  const edges: Record<string, string> = {};

  for (const event of run.events) {
    nodes[event.node] = event.status;

    if (event.via) {
      edges[event.via] = event.status;
    }
  }

  return { nodes, edges };
}
export function WorkflowViewer(
  props: Omit<BuilderProps, 'onChange' | 'onSave' | 'onPublish'>,
) {
  return <WorkflowBuilder {...props} readOnly />;
}
function eventTime(time: string) {
  const date = new Date(time);

  return Number.isNaN(date.valueOf())
    ? time
    : date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'medium',
      });
}
export function AttemptDetails({ events }: { events: Array<Attempt> }) {
  return (
    <ol className="grid gap-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="border-l-2 px-3">
          <strong>
            {e.status} · attempt {e.attempt}
          </strong>
          <p className="text-muted-foreground text-xs">
            <time dateTime={e.time} title={e.time} suppressHydrationWarning>
              {eventTime(e.time)}
            </time>{' '}
            · {e.duration} ms
          </p>
          {e.input && <p>Input · {e.input}</p>}
          {e.output && <p>Output · {e.output}</p>}
          {e.error && <p className="text-destructive">{e.error}</p>}
        </li>
      ))}
    </ol>
  );
}
type RunProps = {
  run: WorkflowRun;
  scopeKey: string;
  registry: Registry;
  timeline?: (run: WorkflowRun) => ReactNode;
  retryLabel?: string;
  retry?: (run: WorkflowRun) => void;
  resume?: (run: WorkflowRun) => void;
  cancel?: (run: WorkflowRun) => void;
};
export function WorkflowRunViewer({
  run,
  scopeKey,
  registry,
  timeline,
  retry,
  retryLabel = 'Retry',
  resume,
  cancel,
}: RunProps) {
  const last = run.events.at(-1);

  const focus =
    last && ['waiting', 'failed'].includes(last.status) ? last.node : undefined;

  return (
    <div className="grid min-w-0 gap-3">
      <WorkflowViewer
        key={run.id}
        {...(focus ? { initialSelection: focus } : {})}
        scopeKey={JSON.stringify([scopeKey, run.id])}
        value={run.snapshot}
        registry={registry}
        overlay={executionOverlay(run)}
        toolbar={
          <>
            <span>
              {run.id} · {run.status}
            </span>
            {retry && (
              <Button size="sm" onClick={() => retry(run)}>
                {retryLabel}
              </Button>
            )}
            {resume && (
              <Button size="sm" onClick={() => resume(run)}>
                Resume
              </Button>
            )}
            {cancel && (
              <Button size="sm" onClick={() => cancel(run)}>
                Cancel run
              </Button>
            )}
          </>
        }
        details={(step) => (
          <AttemptDetails
            events={run.events.filter((e) => e.node === step.id)}
          />
        )}
      />
      {timeline?.(run) ?? <AttemptDetails events={run.events} />}
    </div>
  );
}
export function WorkflowPreview<T>({
  draft,
  input,
  simulate,
  result: external,
  onResult,
  children,
}: {
  draft: Draft;
  input: T;
  simulate: (draft: Draft, input: T) => Promise<WorkflowRun> | WorkflowRun;
  result?: WorkflowRun | undefined;
  onResult: (run: WorkflowRun | undefined) => void;
  children: ReactNode;
}) {
  const [local, set] = useState<WorkflowRun>();
  const result = external ?? local;
  const [pending, busy] = useState(false);
  const [failed, fail] = useState(false);
  const token = useRef(0);

  const [previous, remember] = useState({ draft, input });

  if (previous.draft !== draft || !Object.is(previous.input, input)) {
    remember({ draft, input });
    busy(false);
    fail(false);
    set(undefined);
  }

  useLayoutEffect(() => {
    const cancel = () => {
      token.current++;
    };

    return cancel;
  }, [draft, input]);

  async function run() {
    const request = ++token.current;
    set(undefined);
    onResult(undefined);
    busy(true);
    fail(false);

    try {
      const next = await simulate(
        structuredClone(draft),
        structuredClone(input),
      );

      if (request === token.current) {
        set(next);
        onResult(next);
      }
    } catch {
      if (request === token.current) {
        fail(true);
      }
    } finally {
      if (request === token.current) {
        busy(false);
      }
    }
  }

  return (
    <section className="grid min-w-0 gap-3 text-sm">
      <strong>Simulation · no live actions</strong>
      {children}
      <div className="flex gap-2">
        <Button disabled={pending} onClick={run}>
          Run simulation
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            token.current++;
            busy(false);
            set(undefined);
            onResult(undefined);
            fail(false);
          }}
        >
          Reset
        </Button>
      </div>
      {failed && (
        <p role="alert">
          Simulation unavailable. Review the inputs and routes.
        </p>
      )}
      {result && (
        <div role="status" className="grid gap-3">
          <strong className="capitalize">
            {result.status} · {result.events.length} steps
          </strong>
          <AttemptDetails events={result.events} />
        </div>
      )}
    </section>
  );
}
export function WorkflowVersionHistory({
  versions,
  current,
  restore,
  review,
}: {
  versions: Array<Draft>;
  current: Draft;
  restore: (next: Draft) => void;
  review?: (before: Draft, after: Draft) => ReactNode;
}) {
  return (
    <div className="grid gap-3">
      {versions
        .filter(
          (v) =>
            v.definition.id === current.definition.id &&
            v.definition.mode === current.definition.mode,
        )
        .map((v) => {
          const diff = compareDrafts(v, current);

          return (
            <details
              key={v.definition.revision}
              className="rounded-lg border p-3"
            >
              <summary>
                Revision {v.definition.revision} · {diff.changes.length}{' '}
                business changes {diff.layoutChanged && ' · layout changed'}
              </summary>
              <ul>
                {diff.changes.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
              {review?.(v, current)}
              <Button
                variant="outline"
                onClick={() => restore(restoreDraft(current, v))}
              >
                Restore into draft
              </Button>
            </details>
          );
        })}
    </div>
  );
}
export function WorkflowTemplates({
  templates,
  registry,
  onChoose,
}: {
  templates: Array<Workflow>;
  registry: Registry;
  onChoose: (value: Draft) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((w) => {
        const errors = validateWorkflow(w, registry).filter(
          (p) => p.severity === 'error',
        );

        return (
          <article key={w.id} className="grid gap-3 rounded-xl border p-4">
            <strong>{w.name}</strong>
            <p className="text-muted-foreground text-sm">
              {errors[0]?.message ?? w.description ?? w.nodes.length + ' steps'}
            </p>
            <Button
              disabled={!!errors.length}
              variant="outline"
              onClick={() =>
                onChoose(instantiate(w, () => crypto.randomUUID()))
              }
            >
              Use template
            </Button>
          </article>
        );
      })}
    </div>
  );
}
