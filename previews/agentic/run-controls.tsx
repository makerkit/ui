'use client';

import {
  GitFork,
  History,
  ListChecks,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import { useState } from 'react';

import {
  AgentTasks,
  FileDiff,
  RevisionHistory,
  SourceContext,
  type AgentTaskAction,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';

import { activeRun, checkpoint, stateOf } from './runs';
import { stop, type Thread, type Checkpoint } from './sandbox';

export type Update = (id: string, apply: (current: Thread) => Thread) => void;

export function RunList({
  threads,
  active,
  select,
  update,
  mode,
}: {
  threads: Thread[];
  active: string;
  select: (id: string) => void;
  update: Update;
  mode: string;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = threads.filter(activeRun).length;

  function actions(thread: Thread): AgentTaskAction[] {
    if (!activeRun(thread)) return [];

    const pause = thread.paused
      ? { id: 'resume', label: 'Resume', icon: <Play /> }
      : { id: 'pause', label: 'Pause', icon: <Pause /> };

    const cancel = { id: 'cancel', label: 'Stop run', icon: <Square /> };
    return stateOf(thread) === 'waiting' ? [cancel] : [pause, cancel];
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground gap-1.5 text-xs"
            aria-label="Background tasks"
            title="Background tasks"
          />
        }
      >
        <ListChecks />
        <span className="hidden @xl:inline">Tasks</span>
        {activeCount > 0 && (
          <span className="bg-muted rounded px-1 tabular-nums">
            {activeCount}
          </span>
        )}
      </DialogTrigger>
      <DialogContent
        className={
          'text-foreground max-h-[85dvh] overflow-y-auto sm:max-w-xl ' + mode
        }
      >
        <DialogTitle>Background tasks</DialogTitle>
        <AgentTasks
          items={threads.filter((t) => t.session.turns.length > 0)}
          active={active}
          getId={(t) => t.session.id}
          getLabel={(t) => t.title}
          getStatus={stateOf}
          getActions={actions}
          showFilters
          onSelect={(id) => {
            select(id);
            setOpen(false);
          }}
          onAction={(item, action) =>
            update(item.session.id, (current) => {
              if (!activeRun(current)) return current;
              if (action === 'cancel') return stop(current);

              if (current.session.turns.at(-1)?.status !== 'running')
                return current;

              return { ...current, paused: action === 'pause' };
            })
          }
        />
      </DialogContent>
    </Dialog>
  );
}

export function Versions({
  thread,
  update,
  onFork,
  mode,
}: {
  thread: Thread;
  update: Update;
  onFork: (source: Checkpoint) => void;
  mode: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, pick] = useState<string | null>(null);
  const { versions, session } = thread;

  const previous =
    versions.find((item) => item.id === selected) ?? versions[0]!;

  const canRestore = !activeRun(thread) && !thread.plan && !thread.queue.length;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        pick(null);
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="icon"
            className="text-muted-foreground size-8"
            variant="ghost"
            aria-label="Checkpoints"
            title="Checkpoints"
          />
        }
      >
        <History />
      </DialogTrigger>
      <DialogContent
        className={
          'text-foreground max-h-[85dvh] overflow-y-auto sm:max-w-2xl ' + mode
        }
      >
        <DialogTitle>Checkpoints</DialogTitle>
        <p className="text-muted-foreground text-sm">
          Compare a saved version to the current file or start a new session
          from it. Each approved edit creates a checkpoint.
        </p>
        <RevisionHistory
          items={versions}
          getId={(v) => v.id}
          getLabel={(v) => v.label}
          selectedId={previous.id}
          onSelect={(item) => pick(item.id)}
          scopeKey={session.scopeKey + '/' + session.id}
          {...(canRestore
            ? {
                onRestore: (request: {
                  head: Checkpoint;
                  revision: Checkpoint;
                }) => {
                  update(session.id, (current) => checkpoint(current, request));
                  pick(null);
                },
              }
            : {})}
        />
        {previous.text !== thread.text ? (
          <FileDiff
            path={thread.repo.path}
            before={thread.text}
            after={previous.text}
          />
        ) : (
          <pre className="bg-muted text-foreground overflow-auto rounded-lg p-3 font-mono text-xs">
            {previous.text}
          </pre>
        )}
        {!canRestore && versions.length > 1 && (
          <p className="text-muted-foreground text-xs">
            Restore is available in Build mode with no running or queued work.
          </p>
        )}
        <Button
          type="button"
          size="sm"
          className="justify-self-start"
          onClick={() => {
            onFork(previous);
            setOpen(false);
          }}
        >
          <GitFork />
          Fork from checkpoint
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function Files({
  thread,
  onChange,
}: {
  thread: Thread;
  onChange: (files: string[]) => void;
}) {
  const { repo, versions, files } = thread;
  const [path, view] = useState<string | null>(null);

  const sources = [
    {
      id: repo.path,
      title: repo.path,
      text: thread.text,
      revision: versions[0]!.id,
    },
    { id: repo.spec, title: repo.spec, text: repo.test, revision: '0' },
  ];

  const selected = sources.find((item) => item.id === path);

  return (
    <section className="space-y-2">
      <h3 className="px-1 font-medium">Context</h3>
      <SourceContext
        sources={sources}
        selectedIds={files}
        onSelectionChange={onChange}
        activeId={path}
        onInspect={(source) => view(source.id === path ? null : source.id)}
        label="Session files"
      />
      {selected && (
        <pre className="bg-muted rounded-md p-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap">
          {selected.text}
        </pre>
      )}
    </section>
  );
}
