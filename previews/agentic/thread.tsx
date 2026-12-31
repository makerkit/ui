'use client';

import { ArrowRight, SquareTerminal } from 'lucide-react';

import {
  AgentTranscript,
  AgentQuestion,
  AgentPlan,
  Approval,
  CommandOutput,
  FileDiff,
  ToolCall,
  type AgentToolPart,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

import { planProgress } from './runs';
import { type Thread, type Data, type Reply } from './sandbox';
import { Workers } from './summary';

function Tool({ part }: { part: AgentToolPart<Data> }) {
  const { data, status, title } = part;

  if (data.kind === 'question') return null;

  if (data.kind === 'workers') {
    const agents = data.agents.map((agent) =>
      status === 'cancelled' && agent.status === 'running'
        ? { ...agent, status: 'cancelled' as const, detail: 'Stopped' }
        : agent,
    );

    return <Workers agents={agents} compact />;
  }

  if (data.kind === 'edit') return <FileDiff {...data.file} />;
  const running = status === 'running';
  const exitCode = status === 'failed' ? 1 : 0;
  const isFile = data.kind === 'file';

  return (
    <ToolCall
      status={status}
      defaultOpen={part.id === 'verify'}
      className="text-muted-foreground"
      title={
        <span className="inline-flex flex-wrap items-center gap-x-1.5 font-normal">
          {isFile ? 'Read' : 'Ran'}
          <code className="text-[13px]">{title}</code>
          {!isFile && status === 'failed' && (
            <span className="text-xs text-rose-600 dark:text-rose-400">
              1 failed
            </span>
          )}
        </span>
      }
    >
      {isFile ? (
        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs">
          {data.text}
        </pre>
      ) : (
        <CommandOutput
          command={title}
          output={data.output}
          {...(status === 'cancelled'
            ? {}
            : { exitCode: running ? null : exitCode })}
        />
      )}
    </ToolCall>
  );
}

type Props = {
  thread: Thread;
  send: (prompt: string) => void;
  choose: (allow: boolean) => void;
  implement: (id: string) => void;
  respond: (key: string, value: Reply) => void;
  patch: (values: Partial<Thread>) => void;
};

export default function Conversation({
  thread,
  send,
  choose,
  implement,
  respond,
  patch,
}: Props) {
  const { session, repo } = thread;
  const last = session.turns.at(-1);
  const busy = last?.status === 'running' || last?.status === 'waiting';

  return (
    <AgentTranscript
      session={session}
      className="flex-1"
      contentClassName="mx-auto max-w-[780px] px-3 pb-3 pt-1 @lg:px-6"
      empty={
        <div className="mx-auto max-w-sm pt-16">
          <SquareTerminal className="text-muted-foreground size-7" />
          <h2 className="mt-4 mb-2 text-xl font-semibold tracking-tight">
            Work on {repo.project}
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Try a task in a local sandbox with simulated tools.
          </p>
          {[repo.task, '/plan @' + repo.path, '/test', '/ask'].map((prompt) => (
            <Button
              key={prompt}
              variant="ghost"
              className="w-full justify-between text-start whitespace-normal"
              onClick={() => send(prompt)}
            >
              {prompt}
              <ArrowRight />
            </Button>
          ))}
        </div>
      }
      renderPrompt={(turn) => (
        <div className="bg-muted ms-auto mb-2 w-fit max-w-[92%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap dark:bg-white/10">
          {turn.prompt}
        </div>
      )}
      renderText={(part) => (
        <div className="py-1 text-[15px] leading-relaxed whitespace-pre-wrap">
          {part.text}
        </div>
      )}
      renderTool={(part) => <Tool part={part} />}
      renderRequest={(part, turn) => {
        if (part.data.kind === 'question') {
          const key = turn.id + '/' + part.id;

          const scope = part.data.purpose === 'scope';

          const options = scope
            ? [
                { value: 'test', label: 'Run tests only' },
                { value: 'plan', label: 'Draft a plan' },
                {
                  value: 'fix',
                  label: 'Propose a patch',
                  disabled: thread.plan,
                },
              ]
            : [
                { value: 'done', label: 'Mark complete' },
                { value: 'stop', label: 'Stop remaining checks' },
              ];

          if (part.status !== 'pending') {
            const reply = thread.answers[key];
            let label = 'Stopped';
            if (reply?.kind === 'skip') label = 'Skipped';
            if (reply?.kind === 'text') label = reply.text;

            if (reply?.kind === 'choice')
              label =
                options.find((option) => option.value === reply.value)?.label ??
                label;

            return (
              <p className="text-muted-foreground text-sm wrap-anywhere whitespace-pre-wrap">
                {part.title} · {label}
              </p>
            );
          }

          return (
            <AgentQuestion
              requestKey={session.scopeKey + '/' + session.id + '/' + key}
              title={part.title}
              description={
                scope ? repo.task : 'Manual checkpoint from your plan'
              }
              options={options}
              value={thread.choices[key] ?? null}
              onChange={(value: string) =>
                patch({ choices: { ...thread.choices, [key]: value } })
              }
              onSubmit={(value: string) =>
                respond(key, { kind: 'choice', value })
              }
              onSkip={() => respond(key, { kind: 'skip' })}
              customText={{
                draft: thread.written[key] ?? null,
                onChange: (draft) =>
                  patch({ written: { ...thread.written, [key]: draft } }),
                placeholder: scope
                  ? 'Describe how to approach the plan…'
                  : 'Add a note without marking this check complete…',
                submitLabel: scope ? 'Draft plan' : 'Save note',
                onSubmit: (text) => respond(key, { kind: 'text', text }),
              }}
            />
          );
        }

        if (part.data.kind !== 'edit') return null;
        const file = part.data.file;

        if (part.status !== 'pending')
          return (
            <ToolCall
              status={part.status === 'approved' ? 'succeeded' : part.status}
              title={
                (part.status === 'approved' ? 'Edited ' : part.status + ' ') +
                file.path
              }
            >
              <FileDiff {...file} />
            </ToolCall>
          );

        return (
          <Approval
            title={part.title}
            requestKey={[session.scopeKey, session.id, turn.id, part.id].join(
              '/',
            )}
            className="bg-muted/25 gap-2 rounded-2xl dark:bg-white/[0.025]"
            choices={[
              { value: 'yes', label: 'Allow once', variant: 'default' },
              { value: 'no', label: 'Deny' },
            ]}
            onChoose={(choice) => choose(choice === 'yes')}
          >
            <FileDiff {...file} className="bg-background" />
          </Approval>
        );
      }}
      renderFooter={(turn) => {
        if (turn.status === 'cancelled')
          return (
            <div className="text-muted-foreground text-xs">
              Stopped{' '}
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => send(turn.prompt)}
              >
                Retry
              </Button>
            </div>
          );

        if (turn.status === 'completed' && thread.plans[turn.id]) {
          const latest = turn === last;
          const steps = planProgress(thread, turn.id);

          return (
            <AgentPlan
              title="Implementation plan"
              planKey={session.id + '/' + turn.id}
              steps={steps}
              {...(latest
                ? {
                    onChange: (next: typeof steps) =>
                      patch({ plans: { ...thread.plans, [turn.id]: next } }),
                    description:
                      'Added or rewritten checks pause for your confirmation.',
                    actions: ({ canApprove }: { canApprove: boolean }) => (
                      <Button
                        size="sm"
                        disabled={!canApprove || thread.queue.length > 0}
                        variant="outline"
                        onClick={() => implement(turn.id)}
                      >
                        Implement plan <ArrowRight />
                      </Button>
                    ),
                  }
                : {})}
            />
          );
        }

        return turn.error;
      }}
    />
  );
}
