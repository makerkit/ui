'use client';
import { useEffect, useRef, useState } from 'react';

import { ActivityTimeline } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  WorkflowBuilder,
  WorkflowPreview,
  WorkflowRunViewer,
  WorkflowVersionHistory,
  executionOverlay,
  type Registry,
  type WorkflowRun,
  type Draft,
  type SaveRequest,
  type SaveResult,
} from '@kit/workflow-builder';

import { registry } from './configuration';

const steps: Registry = registry
  .filter((s) =>
    [
      'form',
      'map',
      'condition',
      'deal',
      'assign',
      'notify',
      'review',
      'approve',
      'task',
      'delay',
      'end',
    ].includes(s.type),
  )
  .map((s) => {
    if (s.type === 'delay')
      return {
        ...s,
        name: 'Wait for follow-up',
        defaults: { ...s.defaults, days: 3 },
        summary: (v) => Number(v.days) + ' days',
        Inspector: ({ value, onChange }) => (
          <label className="grid gap-2">
            Days before follow-up
            <Input
              type="number"
              min={1}
              max={30}
              value={Number(value.days)}
              onChange={(e) =>
                onChange({ ...value, days: Number(e.target.value) })
              }
            />
            <span className="text-muted-foreground text-xs">
              One day takes 400 ms in this preview.
            </span>
          </label>
        ),
      };

    if (s.type === 'notify')
      return {
        ...s,
        defaults: { audience: 'Sales owner' },
        Inspector: ({ value, onChange }) => (
          <div className="grid gap-2">
            <span>Inbox recipient</span>
            {['Sales owner', 'Reviewer'].map((audience) => (
              <label key={audience} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="recipient"
                  checked={value.audience === audience}
                  onChange={() => onChange({ audience })}
                />
                {audience}
              </label>
            ))}
          </div>
        ),
      };

    return s;
  });

type Row = {
  id: string;
  revision: string;
  status: string;
  node: string;
  reason: string;
  company: string | null;
  owner: string | null;
  tasks: number;
};

type Data = { draft: Draft; versions: Draft[]; runs: Row[] };
type Session = Data & { token: string };
class ServerResponseError extends Error {}

async function post<T>(op: string, token = '', body: object = {}) {
  const response = await fetch('/api/workflows-demo', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op, token, ...body }),
  });

  if (!response.ok) throw Error('Local server unavailable.');
  const result = await response.json();
  if (result.message) throw new ServerResponseError(result.message);
  return result as T;
}
export default function Live() {
  const [cloud, choose] = useState(true);

  return (
    <Workspace
      key={String(cloud)}
      cloud={cloud}
      change={() => choose(!cloud)}
    />
  );
}
function Workspace({ cloud, change }: { cloud: boolean; change: () => void }) {
  const [session, start] = useState<Session>();
  const [failed, fail] = useState(false);
  // Strict Mode replays effects. A keyed workspace must only allocate one tenant.
  const opening = useRef<Promise<Session> | null>(null);

  useEffect(() => {
    let live = true;
    opening.current ??= post<Session>('init', '', { cloud });

    void opening.current.then(
      (s) => {
        if (live) start(s);
      },
      () => {
        if (live) fail(true);
      },
    );

    return () => {
      live = false;
    };
  }, [cloud]);

  if (!session)
    return (
      <div className="grid gap-3 p-6 text-sm" role="status">
        {failed
          ? 'Start the local Stack integration to open North Studio.'
          : 'Opening North Studio…'}
        <Button
          variant="outline"
          className="justify-self-start"
          onClick={change}
        >
          Use {cloud ? 'local runner' : 'Cloudflare'}
        </Button>
      </div>
    );

  return <Editor initial={session} cloud={cloud} change={change} />;
}

function Editor({
  initial,
  cloud,
  change,
}: {
  initial: Session;
  cloud: boolean;
  change: () => void;
}) {
  const { token } = initial;

  const [wide] = useState(
    () => window.matchMedia('(min-width: 1400px)').matches,
  );

  const [draft, edit] = useState(initial.draft);
  const [versions, setVersions] = useState(initial.versions);
  const [runs, update] = useState(initial.runs);
  const [view, inspect] = useState<WorkflowRun>();
  const [fixture, preview] = useState<WorkflowRun>();
  const [budget, input] = useState('7500');
  const [pending, busy] = useState(false);
  const [message, report] = useState('');
  const [generation, reset] = useState(0);
  const [backup, preserve] = useState<Draft>();
  const latest = useRef(draft);

  function changeDraft(next: Draft) {
    latest.current = next;
    edit(next);
  }

  const last = useRef('');
  const submission = useRef<{ budget: number; key: string } | null>(null);

  const progressing = runs.some(
    (r) =>
      ['queued', 'running'].includes(r.status) ||
      r.reason === 'timer' ||
      r.reason === 'retry',
  );

  useEffect(() => {
    if (
      pending ||
      message ||
      (!progressing && !runs.some((r) => r.status === 'waiting'))
    )
      return;

    let active = true;

    const timer = setTimeout(
      () => {
        void post<Data>('refresh', token).then(
          (data) => {
            if (active) update(data.runs);
          },
          () => {
            if (active)
              report('Could not refresh. Retry to check the latest run.');
          },
        );
      },
      progressing ? 650 : 2000,
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [runs, progressing, pending, message, token]);

  async function act(op: string, row?: Row) {
    busy(true);
    report('');

    try {
      if (op === 'inspect') {
        inspect(
          (await post<{ run: WorkflowRun }>(op, token, { runId: row?.id })).run,
        );

        return;
      }

      if (op === 'submit')
        submission.current ??= {
          budget: Number(budget),
          key: crypto.randomUUID(),
        };

      const data = await post<Data>(
        op,
        token,
        op === 'submit'
          ? submission.current!
          : { runId: row?.id, node: row?.node, key: last.current },
      );

      if (op === 'submit') submission.current = null;

      if (op === 'recover') {
        preserve(latest.current);
        changeDraft(data.draft);
        preview(undefined);
        setVersions(data.versions);
        reset((n) => n + 1);
      }

      update(data.runs);
    } catch (e) {
      report(e instanceof Error ? e.message : 'Refresh to verify the result.');
    } finally {
      busy(false);
    }
  }

  async function reconcile(
    request: SaveRequest,
    error?: unknown,
  ): Promise<SaveResult> {
    try {
      const current = await post<
        Data & { receipt: { revision: string } | null }
      >('recover', token, { key: request.requestId });

      if (current.receipt) {
        setVersions(current.versions);
        return { status: 'saved', revision: current.receipt.revision };
      }

      // Transport failure can race the original commit. A missing receipt
      // alone cannot establish that the request finished without writing.
      if (error instanceof ServerResponseError)
        return { status: 'conflict', message: error.message };

      return {
        status: 'unknown',
        message: 'No receipt yet. Check the saved revision again.',
      };
    } catch {
      return {
        status: 'unknown',
        message: 'Check the saved revision before retrying.',
      };
    }
  }

  async function write(op: string, request: SaveRequest): Promise<SaveResult> {
    last.current = request.requestId;

    try {
      const data = await post<Data & { revision: string }>(op, token, {
        request,
      });

      setVersions(data.versions);
      return { status: 'saved', revision: data.revision };
    } catch (e) {
      return reconcile(request, e);
    }
  }

  if (view)
    return (
      <section className="grid gap-3 p-4">
        <div className="flex items-center gap-3 text-sm">
          <Button
            size="sm"
            variant="outline"
            onClick={() => inspect(undefined)}
          >
            Back to studio
          </Button>
          Published revision {view.snapshot.definition.revision} · {view.status}
        </div>
        <WorkflowRunViewer
          registry={steps}
          run={view}
          scopeKey={token + '/' + view.id}
          timeline={(r) => (
            <ActivityTimeline
              items={r.events
                .filter((e) => e.status !== 'skipped')
                .map((e) => ({
                  id: e.id,
                  createdAt: e.time,
                  kind: 'created' as const,
                  subject:
                    (r.snapshot.definition.nodes.find((n) => n.id === e.node)
                      ?.name ?? e.node) +
                    ' · ' +
                    e.status +
                    ' · attempt ' +
                    e.attempt +
                    (e.error ? ' · ' + e.error : ''),
                }))}
            />
          )}
        />
      </section>
    );

  return (
    <main data-studio="" className="grid min-w-0 gap-3 p-3 text-sm">
      <header className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="font-semibold">North Studio · Enquiries</h2>
          <p className="text-muted-foreground text-xs">
            {cloud ? 'Cloudflare Workflows · Miniflare' : 'Local Stack runner'}{' '}
            · PGlite · 400 ms per day
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={change} disabled={pending}>
          New {cloud ? 'local' : 'Cloudflare'} workspace
        </Button>
        <label className="flex items-center gap-2">
          Budget ($)
          <Input
            type="number"
            className="h-8 w-24"
            min={0}
            max={10000000}
            value={budget}
            disabled={pending || !!submission.current}
            onChange={(e) => {
              input(e.target.value);
              preview(undefined);
            }}
          />
        </label>
        <Button
          size="sm"
          disabled={
            pending ||
            !budget ||
            Number(budget) < 0 ||
            Number(budget) > 10000000
          }
          onClick={() => void act('submit')}
        >
          {submission.current
            ? 'Retry submission'
            : 'Submit form · v' + versions[0]?.definition.revision}
        </Button>
        {(runs.length > 0 || message) && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => void act('refresh')}
          >
            Refresh
          </Button>
        )}
      </header>
      {message && <div role="alert">{message}</div>}
      {backup && (
        <aside className="flex flex-wrap items-center gap-2">
          Server copy loaded. Compare your unsaved changes before publishing.
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              changeDraft({
                ...backup,
                definition: {
                  ...backup.definition,
                  revision: draft.definition.revision,
                },
              });

              preserve(undefined);
            }}
          >
            Apply local edits
          </Button>
          <Button size="sm" variant="ghost" onClick={() => preserve(undefined)}>
            Keep server copy
          </Button>
        </aside>
      )}
      {runs.length > 0 && (
        <ol
          aria-label="Recent runs"
          className="max-h-36 divide-y overflow-auto rounded-lg border"
        >
          {runs.map((r, i) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center gap-2 px-3 py-1.5"
            >
              <span className="font-medium">
                v{r.revision} · {r.status}
              </span>
              <span className="text-muted-foreground mr-auto text-xs">
                {[
                  r.company,
                  r.owner,
                  r.reason,
                  r.tasks + ' task' + (r.tasks === 1 ? '' : 's'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {r.reason === 'approval' && (
                <>
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => void act('approved', r)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => void act('rejected', r)}
                  >
                    Reject
                  </Button>
                </>
              )}
              {['waiting', 'running', 'queued'].includes(r.status) && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => void act('cancel', r)}
                >
                  Cancel run
                </Button>
              )}
              {r.status === 'failed' && r.reason === 'RETRY' && (
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() => void act('retry', r)}
                >
                  Retry
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                aria-label={'Inspect run ' + (i + 1)}
                disabled={pending}
                onClick={() => void act('inspect', r)}
              >
                Inspect
              </Button>
            </li>
          ))}
        </ol>
      )}
      <WorkflowBuilder
        key={generation}
        registry={steps}
        scopeKey={token + '/' + generation}
        value={draft}
        {...(wide ? { initialSelection: 'map-1' } : {})}
        className="h-[max(560px,calc(100dvh-180px))]"
        {...(versions[0] ? { liveVersion: versions[0] } : {})}
        onSave={(req) => write('save', req)}
        onPublish={(req) => write('publish', req)}
        onReconcile={(request) => reconcile(request)}
        onRecover={() => void act('recover')}
        onChange={(d) => {
          changeDraft(d);
          preview(undefined);
        }}
        versionPanel={(restore) => (
          <WorkflowVersionHistory
            versions={versions}
            current={draft}
            restore={restore}
          />
        )}
        {...(fixture ? { overlay: executionOverlay(fixture) } : {})}
        onTest={() => preview(undefined)}
        testPanel={
          <WorkflowPreview
            draft={draft}
            input={Number(budget)}
            result={fixture}
            onResult={preview}
            simulate={async (draft, budget) =>
              (
                await post<{ run: WorkflowRun }>('simulate', token, {
                  request: { draft },
                  budget,
                })
              ).run
            }
          >
            <p>Stack simulation · ${budget} · No writes</p>
          </WorkflowPreview>
        }
      />
    </main>
  );
}
