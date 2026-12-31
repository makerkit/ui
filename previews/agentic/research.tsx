'use client';

import {
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  Columns2,
  Pause,
  Play,
  Route,
  Telescope,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  AgentPlan,
  Citation,
  EvidencePanel,
  RevisionComparison,
  RevisionHistory,
  SourceContext,
  SubagentGroup,
  type AgentPlanStep,
  type SourceQuote,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import {
  analyze,
  compareResearch,
  dollars,
  duration,
  initial,
  library,
  version,
  workers,
  type Evidence,
  type Report,
  type Scope,
} from './research-data';

type Inspection = { source: Evidence; quote?: SourceQuote };
type Run = { scope: Scope; step: number; paused: boolean };

type Desk = {
  reports: ReadonlyArray<Report>;
  selected: Report;
  run: Run | null;
};

function save(desk: Desk, scope: Scope, restored?: Report): Desk {
  const report: Report = {
    id: String(desk.reports.length + 1),
    ids: scope.ids,
    extra: scope.extra,
    snapshot: restored?.snapshot ?? analyze(scope),
    ...(restored && { restored: restored.id }),
  };

  return { reports: [report, ...desk.reports], selected: report, run: null };
}

function scopeOf(report: Report) {
  return { ids: report.ids, extra: report.extra };
}

function Paper({
  scope,
  result,
  name,
  inspect,
  compact = false,
}: {
  scope: Scope;
  result: Report['snapshot'];
  name: string;
  inspect: (inspection: Inspection) => void;
  compact?: boolean;
}) {
  const max = Math.max(1, result.cost ?? 0, result.revenue ?? 0);
  const negative = result.net !== null && result.net < 0;

  const rows = [
    { label: 'Contribution', value: result.revenue, color: 'bg-emerald-500' },
    {
      label: 'Route costs',
      value: result.cost,
      color: 'bg-stone-400 dark:bg-stone-500',
    },
  ];

  return (
    <article
      data-slot="research-paper"
      className="bg-card text-card-foreground min-w-0 space-y-5 rounded-xl border p-4 shadow-xs @lg:p-6"
    >
      <header className="space-y-3">
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <BookOpen className="size-3.5" aria-hidden />
            {name}
          </span>
          <span>
            {result.refs.length} sources ·{' '}
            {scope.extra ? '20 extra stops' : 'Observed volume'}
          </span>
        </div>
        <h3
          className={
            'font-serif leading-tight tracking-tight ' +
            (compact ? 'text-2xl' : 'text-3xl @lg:text-4xl')
          }
        >
          {result.conclusion}
        </h3>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {result.decision}
        </p>
      </header>

      {result.ready && result.net !== null && (
        <section className="space-y-4 rounded-lg bg-stone-100/80 p-4 dark:bg-stone-900/70">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-muted-foreground text-xs">
                Net per Friday
              </div>
              <div
                className={
                  'text-3xl font-semibold tracking-tight tabular-nums ' +
                  (negative
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400')
                }
              >
                {result.net > 0 && '+'}
                {dollars(result.net)}
              </div>
            </div>
            <div className="text-sm">
              <span className="text-muted-foreground block text-xs">
                Break-even
              </span>
              <strong className="font-semibold">
                {result.breakEven} stops
              </strong>
            </div>
          </div>
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-xs"
            >
              <span>{row.label}</span>
              <span className="font-mono tabular-nums">
                {dollars(row.value ?? 0)}
              </span>
              <div className="col-span-2 h-2 rounded-full bg-stone-200 dark:bg-stone-800">
                <div
                  className={row.color + ' h-full rounded-full'}
                  style={{
                    width: String(((row.value ?? 0) / max) * 100) + '%',
                  }}
                />
              </div>
            </div>
          ))}
          <p className="text-muted-foreground text-xs leading-relaxed">
            {result.stops} stops × {dollars(result.contribution ?? 0)} −{' '}
            {dollars(result.vehicle ?? 0)} hire
            {result.payroll > 0
              ? ' − ' + dollars(result.payroll) + ' staffing'
              : ''}
          </p>
        </section>
      )}

      <div className="space-y-4">
        {result.findings.map((finding) => (
          <section key={finding.heading} className="space-y-1">
            <h4 className="text-sm font-semibold">{finding.heading}</h4>
            <p className="text-muted-foreground text-sm leading-6">
              {finding.body}{' '}
              {result.refs.map(({ source, quote }, i) =>
                finding.sources.includes(source.id) ? (
                  <Citation
                    key={source.id}
                    source={source}
                    quote={quote}
                    label={'Inspect ' + source.title}
                    onInspect={() => inspect({ source, quote })}
                    className="ms-1 h-5 min-w-5 rounded-full bg-emerald-600/10 px-1.5 align-super text-[10px] font-semibold text-emerald-800 hover:bg-emerald-600/25 dark:text-emerald-300"
                  >
                    {i + 1}
                  </Citation>
                ) : null,
              )}
            </p>
          </section>
        ))}
        {!result.ready && (
          <div className="space-y-2 py-1 motion-safe:animate-pulse" aria-hidden>
            <div className="bg-muted h-2.5 w-3/4 rounded-full" />
            <div className="bg-muted h-2.5 w-full rounded-full" />
            <div className="bg-muted h-2.5 w-1/2 rounded-full" />
          </div>
        )}
      </div>
      <footer className="text-muted-foreground flex flex-wrap items-center gap-1 border-t pt-3 text-xs">
        {result.refs.map(({ source, quote }, i) => (
          <Button
            key={source.id}
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => inspect({ source, quote })}
          >
            {i + 1}. {source.title}
            <ArrowUpRight aria-hidden className="size-3" />
          </Button>
        ))}
        {!result.refs.length && 'Awaiting evidence'}
      </footer>
    </article>
  );
}

function Progress({ scope, run }: { scope: Scope; run: Run | null }) {
  const steps: Array<AgentPlanStep> = workers.map((worker) => {
    let status: AgentPlanStep['status'] = 'pending';

    if (run) {
      status = run.step >= worker.end ? 'completed' : 'running';
    }

    const records = library.filter(
      (item) => scope.ids.includes(item.id) && worker.uses.includes(item.id),
    );

    return {
      id: worker.id,
      title: worker.title,
      status,
      description:
        records.map((item) => item.title).join(' · ') || 'No records selected',
    };
  });

  if (!run) {
    return (
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium">
          Investigation plan · 3 checks
        </summary>
        <AgentPlan steps={steps} title="Parallel checks" className="mt-3" />
      </details>
    );
  }

  const agents = workers.map((worker, index) => {
    const complete = run.step >= worker.end;

    return {
      id: worker.id,
      name: worker.name,
      status: complete ? ('succeeded' as const) : ('running' as const),
      detail: steps[index]?.description,
    };
  });

  return (
    <div className="space-y-2">
      <div
        role="progressbar"
        aria-label="Investigation progress"
        aria-valuenow={run.step}
        aria-valuemin={0}
        aria-valuemax={duration}
        className="bg-muted h-1.5 overflow-hidden rounded-full"
      >
        <div
          className="h-full rounded-full bg-emerald-600"
          style={{ width: String((run.step / duration) * 100) + '%' }}
        />
      </div>
      <SubagentGroup
        agents={agents}
        defaultOpen
        renderSummary={(counts) =>
          run.paused
            ? 'Paused · ' + String(counts.succeeded) + ' of 3 finished'
            : undefined
        }
      />
    </div>
  );
}

export default function DeepResearch() {
  const [desk, setDesk] = useState<Desk>({
    reports: [initial],
    selected: initial,
    run: null,
  });

  const [draft, setDraft] = useState<Scope>({
    ids: library.map((item) => item.id),
    extra: 0,
  });

  const [inspection, inspect] = useState<Inspection | null>(null);
  const [compare, setCompare] = useState(false);
  const { reports, selected, run } = desk;
  const head = reports[0]!;
  const baseline = selected.id === head.id ? reports[1] : selected;
  const busy = !!run;

  const changed =
    draft.extra !== selected.extra ||
    draft.ids.length !== selected.ids.length ||
    draft.ids.some((id) => !selected.ids.includes(id));

  useEffect(() => {
    if (!run || run.paused) {
      return;
    }

    const timer = setTimeout(() => {
      setDesk((current) => {
        if (current.run !== run) {
          return current;
        }

        const step = run.step + 1;

        return step >= duration
          ? save(current, run.scope)
          : { ...current, run: { ...run, step } };
      });
    }, 600);

    return () => clearTimeout(timer);
  }, [run]);

  function launch() {
    setCompare(false);

    setDesk((current) => {
      if (current.run) {
        return {
          ...current,
          run: { ...current.run, paused: !current.run.paused },
        };
      }

      return { ...current, run: { scope: draft, step: 0, paused: false } };
    });
  }

  let action = reports.length === 1 ? 'Run investigation' : 'Regenerate report';

  if (run) {
    action = run.paused ? 'Resume' : 'Pause';
  }

  return (
    <div
      data-testid="deep-research"
      className="bg-muted/20 text-foreground @container mx-auto max-w-6xl min-w-0 overflow-hidden rounded-2xl border"
    >
      <header className="bg-background flex flex-wrap items-center justify-between gap-4 border-b px-4 py-5 @2xl:px-6">
        <div className="min-w-0 space-y-2">
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
            <Telescope
              aria-hidden
              className="size-4 text-emerald-700 dark:text-emerald-400"
            />
            Harbor Produce <span aria-hidden>·</span> Fictional research desk
          </div>
          <h2 className="text-xl font-semibold tracking-tight @2xl:text-2xl">
            Should we add a Friday delivery route?
          </h2>
        </div>
        <Button
          type="button"
          disabled={!draft.ids.length}
          onClick={launch}
          className="bg-emerald-800 text-white hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600"
        >
          {run && !run.paused ? <Pause aria-hidden /> : <Play aria-hidden />}
          {action}
        </Button>
      </header>
      <div className="grid min-w-0 items-start gap-5 p-3 @2xl:p-5 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="Research report" className="min-w-0 space-y-4">
          {!run && (
            <RevisionHistory
              items={reports}
              selectedId={selected.id}
              getId={(item) => item.id}
              getLabel={version}
              onSelect={(item) => {
                setDesk({ ...desk, selected: item });
                setDraft(scopeOf(item));
                setCompare(false);
              }}
              onRestore={({ head: expected, revision }) => {
                if (expected.id !== head.id) {
                  throw new Error('History changed');
                }

                setCompare(false);
                setDraft(scopeOf(revision));
                setDesk(save(desk, revision, revision));
              }}
              actions={
                baseline && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-pressed={compare}
                    onClick={() => setCompare(!compare)}
                  >
                    <Columns2 aria-hidden />
                    {compare ? 'Show report' : 'Compare reports'}
                  </Button>
                )
              }
            />
          )}
          <div
            role="status"
            className="text-muted-foreground text-xs leading-relaxed"
          >
            {run &&
              (run.paused
                ? 'Investigation paused. Resume to continue.'
                : 'Reviewing the selected evidence. Your last report stays in history.')}
            {!run &&
              changed &&
              (head.id === '1' && draft.ids.includes('payroll')
                ? 'New evidence · The evening shift memo is ready. Run the investigation to check the original estimate.'
                : 'Scope changed. Run again to update the figures.')}
            {!run &&
              !changed &&
              (selected.restored
                ? 'Restored from report ' +
                  selected.restored +
                  '. Earlier versions are preserved.'
                : 'Select a numbered citation to verify the exact passage.')}
          </div>
          {run && <Progress run={run} scope={run.scope} />}
          {compare && baseline ? (
            <>
              <p className="bg-muted/70 rounded-lg p-3 text-sm font-medium">
                {compareResearch(baseline, head)}
              </p>
              <RevisionComparison
                before={baseline}
                after={head}
                className="grid min-w-0 gap-3 @5xl:grid-cols-2"
                renderRevision={(report) => (
                  <Paper
                    name={version(report)}
                    result={report.snapshot}
                    scope={report}
                    inspect={inspect}
                    compact
                  />
                )}
              />
            </>
          ) : (
            <Paper
              name={run ? 'Working notes' : version(selected)}
              scope={run?.scope ?? selected}
              result={run ? analyze(run.scope, run.step) : selected.snapshot}
              inspect={inspect}
            />
          )}
        </section>
        <aside
          aria-label="Investigation scope"
          className="bg-background min-w-0 space-y-5 rounded-xl border p-4"
        >
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Route className="text-muted-foreground size-4" aria-hidden />
              Route volume
            </h3>
            <div className="bg-muted flex min-w-0 flex-wrap gap-1 rounded-lg p-1">
              {[0, 20].map((extra) => (
                <Button
                  key={extra}
                  type="button"
                  size="sm"
                  disabled={busy}
                  aria-pressed={draft.extra === extra}
                  variant="ghost"
                  className={
                    'flex-1 text-xs ' +
                    (draft.extra === extra
                      ? 'bg-background shadow-xs'
                      : 'text-muted-foreground')
                  }
                  onClick={() => setDraft({ ...draft, extra })}
                >
                  {extra === 0 ? 'Observed' : '+20 stops'}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span className="flex items-center gap-2">
                <ChartNoAxesCombined
                  aria-hidden
                  className="text-muted-foreground size-4"
                />
                Evidence
              </span>
              <span className="text-muted-foreground text-xs font-normal">
                {draft.ids.length} / {library.length} included
              </span>
            </h3>
            <SourceContext
              sources={library}
              selectedIds={draft.ids}
              disabled={busy}
              onSelectionChange={(ids) => setDraft({ ...draft, ids })}
              activeId={inspection?.source.id ?? null}
              onInspect={(source) => inspect({ source })}
            />
            {!draft.ids.length && (
              <p role="alert" className="text-destructive text-xs">
                Include at least one source to run.
              </p>
            )}
          </div>
          {!run && <Progress scope={draft} run={null} />}
        </aside>
      </div>
      <Dialog
        open={!!inspection}
        onOpenChange={(open) => {
          if (!open) {
            inspect(null);
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogTitle className="sr-only">Research evidence</DialogTitle>
          {inspection && (
            <EvidencePanel
              {...inspection}
              className="min-w-0 space-y-4"
              onClose={() => inspect(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
