'use client';

import {
  ArrowUpRight,
  BookMarked,
  Check,
  ChevronDown,
  Database,
  MessagesSquare,
  Plus,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  AgentWorkspace,
  Approval,
  EvidencePanel,
  SessionNavigation,
  emitSession,
} from '@kit/agentic';
import { DataTable } from '@kit/data-table';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import {
  RunDetails,
  analyze,
  format,
  questions,
  rows,
  type Evidence,
} from './agentic-workspace/analysis';
import {
  Conversation,
  Logo,
  PromptBar,
} from './agentic-workspace/conversation';
import { Output, type Report } from './agentic-workspace/outputs';
import {
  advance,
  confirm,
  pendingOf,
  runOf,
  sessionFor,
  start,
  type Session,
  type Assumption,
  type Mode,
} from './agentic-workspace/runs';
import { completeDemo } from './demo-completion';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

const title = (s: Session) =>
  questions.find((q) => q.id === s.id)?.name ??
  s.turns[0]?.prompt ??
  'New analysis';

const running = (s: Session) => s.turns.at(-1)?.status === 'running';

export default function Prism({ workspaces }: WorkspaceOptions) {
  const [sessions, update] = useState(() =>
    questions.map(({ id, prompt }) => sessionFor(id, prompt)),
  );

  const [active, select] = useState('revenue');
  const [drafts, edit] = useState<Record<string, string>>({});
  const [reports, save] = useState<Report[]>([]);
  const [review, setReview] = useState<Report>();
  const [evidence, inspect] = useState<Evidence>();
  const [channel, filter] = useState<string>();
  const [history, browse] = useState(false);
  const session = sessions.find((s) => s.id === active)!;
  const turn = session.turns.at(-1);

  const [assumptions, setAssumptions] = useState<Record<string, Assumption>>(
    {},
  );

  const [modes, setMode] = useState<Record<string, Mode | 'auto'>>({});
  const [updates, editUpdate] = useState<Record<string, string>>({});
  const query = runOf(turn);
  const waiting = pendingOf(turn);
  const key = active + '/' + turn?.id;
  const busy = running(session);

  const section = useSection([
    ['Analyst', MessagesSquare],
    ['Data sources', Database],
    ['Saved reports', BookMarked, reports.length],
  ]);

  // Sessions keep running when the user changes pages, including during review.
  const jobs = sessions.filter(running);

  function open(id: string) {
    select(id);
    browse(false);
    if (section.page !== 'Analyst') section.go('Analyst');
  }

  function create() {
    const blank = sessions.find((s) => !s.turns.length);
    if (blank) return open(blank.id);
    const id = crypto.randomUUID();
    update((all) => [sessionFor(id), ...all]);
    open(id);
  }

  function send(prompt: string, suggestion = false, mode?: Mode) {
    if (!prompt.trim() || busy || waiting) return;
    const next = start(session, prompt.trim(), mode);
    update((all) => [next, ...all.filter((s) => s.id !== active)]);
    if (!suggestion) edit((all) => ({ ...all, [active]: '' }));
  }

  function cancel() {
    if (!turn || (!busy && !waiting)) return;

    update((all) =>
      all.map((s) =>
        s === session ? emitSession(s, turn.id, { type: 'cancel' }) : s,
      ),
    );

    if (busy) edit((all) => ({ ...all, [active]: all[active] || turn.prompt }));
  }

  return (
    <>
      {jobs.map((job) => (
        <LocalRun
          key={job.id + '/' + job.cursor}
          session={job}
          update={update}
        />
      ))}
      <Workspace
        {...section}
        workspaces={workspaces}
        name="Prism"
        logo={<Logo />}
        notifications={[
          [
            'Analyst',
            'Quarterly review',
            'Compare orders and revenue across channels with Prism.',
          ],
          [
            'Data sources',
            'Sales ledger updated',
            'Q2 records are ready for all three channels.',
          ],
        ]}
        records={{
          label: 'Conversations',
          items: sessions.map((s) => ({ id: s.id, title: title(s) })),
          open,
        }}
      >
        {section.page === 'Analyst' && (
          <AgentWorkspace
            className="mx-2 mb-2 h-[calc(100dvh-4.25rem)] rounded-2xl border sm:mx-4 [&_[data-slot=agent-header]]:border-b"
            title={
              <Popover open={history} onOpenChange={browse}>
                <h1 className="min-w-0">
                  <PopoverTrigger
                    render={
                      <Button
                        variant="ghost"
                        aria-label="Conversation history"
                        aria-description={title(session)}
                        title={title(session)}
                        className="max-w-full gap-2 px-2 text-base font-semibold tracking-tight"
                      />
                    }
                  >
                    <span className="truncate">{title(session)}</span>
                    <ChevronDown className="text-muted-foreground shrink-0" />
                  </PopoverTrigger>
                </h1>
                <PopoverContent
                  align="start"
                  aria-label="Conversation history"
                  className="w-[min(22rem,90vw)] p-0"
                >
                  <SessionNavigation
                    className="max-h-[min(24rem,60dvh)]"
                    items={sessions}
                    active={active}
                    getId={(s) => s.id}
                    getLabel={title}
                    getActivity={(s) => {
                      if (pendingOf(s.turns.at(-1))) return 'waiting';
                      return running(s) ? 'running' : 'idle';
                    }}
                    onSelect={open}
                    labels={{
                      sessions: 'Conversation history',
                      search: 'Search conversations',
                      recents: 'Recent',
                    }}
                    renderItem={({ item, label, active }) => (
                      <span className="flex items-center gap-2">
                        <MessagesSquare className="text-muted-foreground size-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                        {drafts[item.id] && (
                          <span className="text-muted-foreground text-xs">
                            Draft
                          </span>
                        )}
                        {active && (
                          <Check className="text-primary ms-auto shrink-0" />
                        )}
                      </span>
                    )}
                  />
                </PopoverContent>
              </Popover>
            }
            labels={{ summary: 'Run details', openSummary: 'Open run details' }}
            breakpoints={{ summary: 770 }}
            summaryClassName="bg-muted/20 lg:min-w-64 xl:min-w-72"
            summary={(close) => (
              <RunDetails
                result={
                  query && turn?.status !== 'cancelled'
                    ? analyze(query)
                    : undefined
                }
                running={busy}
                waiting={!!waiting}
                simulation={!!query?.assumption}
                close={close}
                inspect={inspect}
              />
            )}
            actions={
              <Button
                size="sm"
                variant="outline"
                aria-label="New analysis"
                onClick={create}
              >
                <Plus />
                <span className="hidden sm:inline">New analysis</span>
              </Button>
            }
            composer={
              <PromptBar
                mode={modes[active] ?? 'auto'}
                select={(value) =>
                  setMode((all) => ({ ...all, [active]: value }))
                }
                key={'prompt/' + active}
                session={session}
                value={drafts[active] ?? ''}
                change={(text) => edit((all) => ({ ...all, [active]: text }))}
                send={send}
                cancel={cancel}
              />
            }
          >
            <Conversation
              key={active}
              session={session}
              reports={reports}
              updates={updates}
              edit={(id, text) => editUpdate((all) => ({ ...all, [id]: text }))}
              assumption={assumptions[key]}
              change={(value) =>
                setAssumptions((all) => ({ ...all, [key]: value }))
              }
              submit={(value) =>
                update((all) =>
                  all.map((s) => (s === session ? confirm(s, value) : s)),
                )
              }
              cancel={cancel}
              suggest={(prompt, mode) => send(prompt, true, mode)}
              inspect={inspect}
              review={setReview}
              view={() => section.go('Saved reports')}
            />
          </AgentWorkspace>
        )}
        {section.page === 'Data sources' && (
          <section className="space-y-4 px-4 py-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              Data sources
            </h1>
            <p className="text-muted-foreground text-sm">
              Sales ledger · 2027 · Weekly paid orders and revenue in USD,
              excluding refunds and taxes.
            </p>
            <DataTable
              caption="Sales ledger"
              data={
                channel ? rows.filter((row) => row.channel === channel) : rows
              }
              toolbar={
                channel && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => filter(undefined)}
                  >
                    {channel} · Show all channels
                  </Button>
                )
              }
              getRowId={(row) => row.id}
              columns={[
                { accessorKey: 'channel', header: 'Channel' },
                { accessorKey: 'week', header: 'Week' },
                { accessorKey: 'orders', header: 'Q1 orders' },
                { accessorKey: 'current', header: 'Q2 orders' },
                {
                  accessorKey: 'revenue',
                  header: 'Q1 revenue',
                  cell: ({ row }) => format('Revenue', row.original.revenue),
                },
                {
                  accessorKey: 'sales',
                  header: 'Q2 revenue',
                  cell: ({ row }) => format('Revenue', row.original.sales),
                },
              ]}
            />
          </section>
        )}
        {section.page === 'Saved reports' && (
          <section className="space-y-5 px-4 py-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              Saved reports
            </h1>
            {!reports.length && (
              <ScreenEmpty
                icon={BookMarked}
                title="No saved reports yet"
                description="Save a comparison, scenario or team update from the analyst to find it here."
                action={{ label: 'Open analyst', onClick: () => open(active) }}
              />
            )}
            <div className="grid gap-6 xl:grid-cols-2">
              {reports.map((report) => (
                <article key={report.id} className="min-w-0 space-y-3">
                  <h2 className="font-semibold wrap-anywhere">
                    {report.title}
                  </h2>
                  {report.run.mode !== 'brief' && (
                    <p className="text-sm whitespace-pre-line">{report.text}</p>
                  )}
                  <Output run={report.run} text={report.text} />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => open(report.sessionId)}
                  >
                    Open conversation <ArrowUpRight />
                  </Button>
                </article>
              ))}
            </div>
          </section>
        )}
        <Dialog
          open={!!evidence}
          onOpenChange={(v) => {
            if (!v) inspect(undefined);
          }}
        >
          <DialogContent>
            <DialogTitle>Source details</DialogTitle>
            {evidence && (
              <EvidencePanel
                source={evidence.source}
                quote={evidence.quote}
                actions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      filter(evidence.name);
                      inspect(undefined);
                      section.go('Data sources');
                    }}
                  >
                    View ledger records <ArrowUpRight />
                  </Button>
                }
              />
            )}
          </DialogContent>
        </Dialog>
        <Dialog
          open={!!review}
          onOpenChange={(v) => {
            if (!v) setReview(undefined);
          }}
        >
          <DialogContent>
            <DialogTitle>Save report</DialogTitle>
            {review && (
              <Approval
                requestKey={review.id}
                title="Add this analysis to saved reports?"
                choices={[
                  {
                    value: 'save',
                    label: 'Confirm save',
                    disabled: !review.title.trim(),
                  },
                  { value: 'cancel', label: 'Cancel', variant: 'outline' },
                ]}
                onChoose={(action) => {
                  if (action === 'save') {
                    save((all) => [
                      review,
                      ...all.filter((r) => r.id !== review.id),
                    ]);

                    completeDemo();
                  }

                  setReview(undefined);
                }}
              >
                <label className="grid gap-2 text-sm">
                  Report name
                  <Input
                    value={review.title}
                    onChange={(e) =>
                      setReview({ ...review, title: e.target.value })
                    }
                  />
                </label>
                <p className="text-muted-foreground mt-3 text-xs">
                  This version stays in the demo until you reset it. Saving
                  again replaces the previous version.
                </p>
              </Approval>
            )}
          </DialogContent>
        </Dialog>
      </Workspace>
    </>
  );
}

function LocalRun({
  session,
  update,
}: {
  session: Session;
  update: (apply: (all: Session[]) => Session[]) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      update((all) => all.map((s) => (s === session ? advance(s) : s)));
    }, 390);

    return () => clearTimeout(timer);
  }, [session, update]);

  return null;
}
