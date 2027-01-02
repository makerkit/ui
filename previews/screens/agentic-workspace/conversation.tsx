'use client';

import {
  ArrowUpRight,
  BookMarked,
  ChartColumnIncreasing,
  ChartNoAxesCombined,
  Check,
  Database,
  FilePenLine,
  SlidersHorizontal,
  Sparkles,
  Triangle,
} from 'lucide-react';

import {
  AgentComposer,
  AgentPlan,
  AgentTranscript,
  Citation,
  ComposerInput,
  ComposerSelect,
  ComposerStop,
  ComposerSubmit,
  ToolCall,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

import { ScreenEmpty } from '../workspace';
import {
  analyze,
  channels,
  followUp,
  questions,
  type Evidence,
} from './analysis';
import {
  CopyText,
  Output,
  ScenarioQuestion,
  reportTitle,
  type Report,
} from './outputs';
import {
  plan,
  runOf,
  type Assumption,
  type Mode,
  type Run,
  type Session,
} from './runs';

export function Logo() {
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-teal-400 to-teal-700 text-white">
      <Triangle className="size-4" strokeWidth={2.5} />
    </span>
  );
}

type Suggest = (prompt: string, mode?: Mode) => void;

export function PromptBar({
  session,
  value,
  change,
  send,
  cancel,
  mode,
  select,
}: {
  session: Session;
  value: string;
  change: (value: string) => void;
  send: (prompt: string, suggestion?: boolean, mode?: Mode) => void;
  cancel: () => void;
  mode: Mode | 'auto';
  select: (mode: Mode | 'auto') => void;
}) {
  const latest = session.turns.at(-1);
  const status = latest?.status;
  const waiting = status === 'waiting';
  const busy = status === 'running';

  return (
    <div className="mx-auto w-full max-w-3xl shrink-0 px-3 py-3 sm:px-5 [@media(max-height:720px)]:py-1.5">
      {latest && status === 'completed' && (
        <Suggestions
          run={runOf(latest)}
          suggest={(prompt, mode) => send(prompt, true, mode)}
        />
      )}
      <AgentComposer
        className="dark:bg-card"
        value={value}
        onChange={change}
        suggestions={[
          {
            id: 'sales',
            trigger: '/',
            label: 'revenue',
            description: 'Compare quarterly sales',
          },
          {
            id: 'orders',
            trigger: '/',
            label: 'orders',
            description: 'Count paid orders',
          },
          {
            id: 'average',
            trigger: '/',
            label: 'aov',
            description: 'Average order value',
          },
          {
            id: 'drivers',
            trigger: '/',
            label: 'drivers',
            description: 'Explain growth by channel',
          },
          {
            id: 'scenario',
            trigger: '/',
            label: 'scenario',
            description: 'Model a change in orders',
          },
          {
            id: 'brief',
            trigger: '/',
            label: 'brief',
            description: 'Draft a team update',
          },
          ...channels.map(({ name }) => ({
            id: name,
            trigger: '@' as const,
            label: name,
          })),
        ]}
        history={session.turns.map((t) => t.prompt)}
        onSubmit={(prompt) => {
          send(prompt, false, mode === 'auto' ? undefined : mode);
          select('auto');
        }}
        pending={busy}
        disabled={waiting}
      >
        <div className="sm:[@media(max-height:720px)]:flex sm:[@media(max-height:720px)]:items-end">
          <ComposerInput
            rows={1}
            className="min-h-8 min-w-0 flex-1"
            label="Ask Prism"
            placeholder={
              waiting
                ? 'Review the scenario above'
                : 'Ask about Q2 sales, orders or growth…'
            }
          />
          <div className="flex items-center gap-2 text-xs sm:[@media(max-height:720px)]:max-w-[54%]">
            <ComposerSelect<Mode | 'auto'>
              label="Analysis mode"
              value={mode}
              items={[
                {
                  value: 'auto',
                  label: 'Auto',
                  icon: <Sparkles className="text-primary size-4" />,
                },
                {
                  value: 'trend',
                  label: 'Compare quarters',
                  icon: <ChartNoAxesCombined />,
                },
                {
                  value: 'drivers',
                  label: 'Explain growth',
                  icon: <ChartColumnIncreasing />,
                },
                {
                  value: 'scenario',
                  label: 'What if',
                  icon: <SlidersHorizontal />,
                },
                {
                  value: 'brief',
                  label: 'Draft update',
                  icon: <FilePenLine />,
                },
              ]}
              onChange={select}
            />
            <span className="text-muted-foreground hidden shrink-0 items-center gap-1.5 sm:flex [@media(max-height:720px)]:hidden">
              <Database className="size-3.5" />
              Sales ledger
            </span>
            <span className="text-muted-foreground ms-auto truncate">
              Simulated agent
            </span>
            {busy ? <ComposerStop onClick={cancel} /> : <ComposerSubmit />}
          </div>
        </div>
      </AgentComposer>
    </div>
  );
}

function Suggestions({
  run,
  suggest,
}: {
  run: Run | undefined;
  suggest: Suggest;
}) {
  const next = run && followUp(analyze(run));
  const change = run?.assumption;

  const whatIf = change
    ? 'What if ' +
      change.channel +
      ' orders changed by ' +
      change.percent +
      '%?'
    : 'What if we changed the number of Q2 orders?';

  return (
    <div className="[&_svg]:text-primary mb-1 grid grid-cols-2 gap-1.5 px-0.5 py-1 sm:flex sm:flex-wrap [&_button]:rounded-full [&_button]:text-xs max-[360px]:[&_button]:text-[11px] max-sm:[&_button]:gap-1 max-sm:[&_button]:px-1 max-[390px]:[&_svg]:hidden">
      {next && (
        <Button
          size="sm"
          variant="outline"
          className="border-primary/25 bg-primary/5 text-primary"
          aria-description={next.prompt}
          onClick={() => suggest(next.prompt)}
        >
          <ArrowUpRight />
          {next.label}
          {next.prompt.startsWith('Show orders for ') && (
            <span aria-hidden="true" className="hidden sm:inline">
              · Orders
            </span>
          )}
        </Button>
      )}
      {run?.mode !== 'drivers' && (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            suggest(
              'What drove ' +
                (run?.metric.toLowerCase() ?? 'revenue') +
                ' growth across channels?',
              'drivers',
            )
          }
        >
          <ChartColumnIncreasing />
          Explain growth
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={() => suggest(whatIf, 'scenario')}
      >
        <SlidersHorizontal />
        {change ? 'Edit assumptions' : 'What if…'}
      </Button>
      {run?.mode !== 'brief' && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => suggest('Draft a team update', 'brief')}
        >
          <FilePenLine />
          Draft update
        </Button>
      )}
    </div>
  );
}

export function Conversation({
  session,
  reports,
  updates,
  edit,
  assumption,
  change,
  submit,
  cancel,
  suggest,
  inspect,
  review,
  view,
}: {
  session: Session;
  reports: Report[];
  updates: Record<string, string>;
  edit: (id: string, text: string) => void;
  assumption: Assumption | undefined;
  change: (value: Assumption) => void;
  submit: (value: Assumption) => void;
  cancel: () => void;
  suggest: Suggest;
  inspect: (evidence: Evidence) => void;
  review: (report: Report) => void;
  view: () => void;
}) {
  const latest = session.turns.at(-1);

  return (
    <AgentTranscript
      session={session}
      className="flex-1"
      contentClassName="mx-auto max-w-3xl px-3 py-5 has-[[data-slot=screen-empty]]:grid has-[[data-slot=screen-empty]]:min-h-full sm:px-5 [@media(max-height:720px)]:py-2"
      follow={
        session.turns.length > 1 ||
        latest?.status === 'running' ||
        latest?.status === 'waiting'
      }
      empty={
        <ScreenEmpty
          icon={Sparkles}
          title="What should we explore?"
          description="Compare revenue, orders or average order value for Q1 and Q2 2027. Use / for actions and @ for channels."
        >
          <div className="mt-4 grid w-full max-w-lg gap-2">
            {[
              ...questions.map((q) => q.prompt),
              'What if partner orders fell by 20%?',
              'Draft a team update about Q2 sales',
            ].map((prompt) => (
              <Button
                variant="outline"
                className="h-auto w-full justify-between py-3 text-start whitespace-normal"
                key={prompt}
                onClick={() => suggest(prompt)}
              >
                {prompt}
                <ArrowUpRight />
              </Button>
            ))}
          </div>
        </ScreenEmpty>
      }
      renderPrompt={(t) => (
        <div className="ms-auto mb-2 flex max-w-[95%] items-start gap-2 [@media(max-height:720px)]:mb-0">
          <p className="bg-muted min-w-0 rounded-2xl rounded-ee-sm px-4 py-2.5 wrap-anywhere whitespace-pre-wrap [@media(max-height:720px)]:py-1.5">
            {t.prompt}
          </p>
          <span
            aria-hidden
            className="mt-1 hidden size-8 shrink-0 place-items-center rounded-full bg-sky-500/15 text-xs font-medium text-sky-700 sm:grid dark:text-sky-300"
          >
            A
          </span>
        </div>
      )}
      renderRequest={(part, t) => {
        if (part.status !== 'pending' || !part.data.assumption) return null;

        return (
          <ScenarioQuestion
            id={session.id + '/' + t.id}
            value={assumption ?? part.data.assumption}
            change={change}
            submit={submit}
            cancel={cancel}
          />
        );
      }}
      renderTool={(part) => (
        <div className="flex items-start gap-3">
          <span className="flex items-center gap-2 pt-0.5 font-semibold">
            <Logo />
            <span className="hidden sm:block">Prism</span>
          </span>
          <ToolCall
            key={part.status}
            title={part.title}
            status={part.status}
            defaultOpen={part.status === 'running'}
            className="text-muted-foreground min-w-0 flex-1 [&_button]:w-max [&_button]:text-xs"
          >
            <AgentPlan
              title="Analysis steps"
              steps={plan(part.data, part.status)}
              className="text-foreground"
            />
          </ToolCall>
        </div>
      )}
      renderText={(part, t) => {
        const run = runOf(t);

        if (!run) return <p>{part.text}</p>;

        const result = analyze(run);
        const id = session.id + '/' + t.id;
        const report = reports.find((r) => r.id === id);
        const text = updates[id] ?? part.text;
        const saved = report?.text === text;
        const brief = run.mode === 'brief';
        const [first, ...rest] = part.text.split('\n');

        return (
          <div className="space-y-3 [@media(max-height:720px)]:space-y-1.5">
            <p className="leading-relaxed text-pretty whitespace-pre-line">
              {brief ? (
                'Here’s a draft you can edit before sharing.'
              ) : (
                <>
                  <strong className="font-medium">{first}</strong>
                  {rest.length > 0 && '\n' + rest.join('\n')}
                </>
              )}
              &nbsp;
              <span
                role="group"
                aria-label="Sources"
                className="inline-flex align-middle"
              >
                {result.sources.map((item, i) => (
                  <Citation
                    key={item.name}
                    source={item.source}
                    quote={item.quote}
                    onInspect={() => inspect(item)}
                  >
                    {i + 1}
                  </Citation>
                ))}
              </span>
            </p>
            <Output
              run={run}
              text={text}
              edit={(value) => edit(id, value)}
              original={part.text}
            />
            <div className="text-muted-foreground flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={!text.trim()}
                onClick={() =>
                  saved
                    ? view()
                    : review({
                        id,
                        title: report?.title ?? reportTitle(run),
                        run,
                        text,
                        sessionId: session.id,
                      })
                }
              >
                {saved ? <Check /> : <BookMarked />}
                {saved ? 'View reports' : 'Save report'}
              </Button>
              {!brief && <CopyText text={text} />}
            </div>
          </div>
        );
      }}
    />
  );
}
