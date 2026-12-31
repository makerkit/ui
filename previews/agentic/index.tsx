'use client';

import { Moon, Sun } from 'lucide-react';
import { useState, useCallback } from 'react';

import { AgentWorkspace } from '@kit/agentic';
import { Button } from '@kit/ui/button';

import { Clock, Backlog } from './backlog';
import Navigation from './navigation';
import Prompt from './prompt';
import { RunList, Versions, Files, type Update } from './run-controls';
import { answer, fork, submit } from './runs';
import {
  initialThreads,
  makeThread,
  changes,
  workers,
  start,
  stop,
  decide,
  type Thread,
} from './sandbox';
import Summary from './summary';
import Conversation from './thread';

export default function CodingAgent() {
  const [threads, setThreads] = useState(initialThreads);
  const [active, select] = useState('1');
  const [dark, setDark] = useState(false);
  const thread = threads.find((item) => item.session.id === active)!;

  const { repo, session, text, plan, draft, files, thorough, suggestions } =
    thread;

  const turn = session.turns.at(-1);
  const waiting = turn?.status === 'waiting';
  const running = turn?.status === 'running';
  const dirty = text !== repo.before;

  const mode = dark
    ? 'dark [--background:#19191b]! [--muted:#303033]! [--muted-foreground:#aaaab0]! [--border:#333335]!'
    : '';

  const update = useCallback<Update>((id, apply) => {
    setThreads((all) =>
      all.map((current) =>
        current.session.id === id ? apply(current) : current,
      ),
    );
  }, []);

  function change(apply: (current: Thread) => Thread) {
    update(active, apply);
  }

  function patch(values: Partial<Thread>) {
    change((current) => ({ ...current, ...values }));
  }

  function send(prompt: string) {
    const id = crypto.randomUUID();
    change((current) => submit(current, prompt, id));
  }

  function add(item: Thread) {
    setThreads((all) => [item, ...all]);
    select(item.session.id);
  }

  const lastPart = turn?.parts.at(-1);

  const clarifying =
    waiting &&
    lastPart?.type === 'request' &&
    lastPart.data.kind === 'question';

  return (
    <div className={'@container ' + mode} data-testid="coding-agent">
      {threads.map((item) => (
        <Clock key={item.session.id} thread={item} update={update} />
      ))}
      <AgentWorkspace
        className="h-[clamp(540px,calc(100dvh-74px),1160px)] text-sm [[data-ready]_&]:h-[clamp(706px,calc(100dvh-230px),1100px)]"
        title={thread.title || 'New chat'}
        actions={
          <>
            <RunList
              threads={threads}
              active={active}
              update={update}
              select={select}
              mode={mode}
            />
            <Versions
              key={active}
              thread={thread}
              update={update}
              mode={mode}
              onFork={(source) =>
                add(fork(thread, source, crypto.randomUUID()))
              }
            />
            <Button
              type="button"
              aria-label={dark ? 'Use light theme' : 'Use dark theme'}
              size="icon"
              variant="ghost"
              className="text-muted-foreground size-8"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
          </>
        }
        navigationClassName="bg-muted/50 dark:bg-[#262628]"
        dialogClassName={mode}
        navigation={(close, overlay) => (
          <Navigation
            items={threads.map((item) => ({
              id: item.session.id,
              title: item.title || 'New chat',
              project: item.repo.project,
              busy:
                !item.paused && item.session.turns.at(-1)?.status === 'running',
              waiting: item.session.turns.at(-1)?.status === 'waiting',
            }))}
            active={active}
            onClose={close}
            onSelect={(id) => {
              select(id);
              if (overlay) close();
            }}
            onNew={(project) => {
              add(makeThread(crypto.randomUUID(), project));
              if (overlay) close();
            }}
          />
        )}
        summary={(close, overlay) => (
          <Summary
            key={active}
            project={repo.project}
            branch={repo.branch}
            files={changes(thread)}
            agents={workers(session)}
            proposed={waiting && !clarifying}
            onClose={close}
            {...(dirty && !running && !waiting && !plan && !thread.queue.length
              ? {
                  onRevert: () => {
                    change((current) => ({
                      ...start({ ...current, files: [] }, '/undo'),
                      draft: current.draft,
                      files: current.files,
                    }));

                    if (overlay) close();
                  },
                }
              : {})}
          >
            <Files
              thread={thread}
              onChange={(value) => patch({ files: value })}
            />
          </Summary>
        )}
        composer={
          <div
            key={active}
            className="mx-auto w-full max-w-[780px] shrink-0 px-3 pb-4 @lg:px-6"
          >
            <div
              role="status"
              className="text-muted-foreground flex min-h-7 items-center gap-2 px-1 text-xs"
            >
              {waiting && (
                <>
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  {clarifying ? 'Waiting for input' : 'Waiting for permission'}
                </>
              )}
              {running && (
                <>
                  <span className="size-1.5 rounded-full bg-violet-400 motion-safe:animate-pulse" />
                  {thread.paused ? 'Paused' : 'Working…'}
                </>
              )}
              {turn?.status === 'completed' && 'Completed'}
              <span className="ms-auto truncate">
                {repo.project} · Local sandbox
              </span>
            </div>
            {thread.queue.length > 0 && (
              <Backlog thread={thread} change={change} mode={mode} />
            )}
            <Prompt
              queued={thread.queue.length > 0}
              value={draft}
              onChange={(value) => patch({ draft: value })}
              onSubmit={send}
              onStop={() => change(stop)}
              history={session.turns.map((item) => item.prompt)}
              running={running}
              waiting={waiting}
              plan={plan}
              onPlanChange={(value) => patch({ plan: value })}
              thorough={thorough}
              onThoroughChange={(value) => patch({ thorough: value })}
              files={files}
              onFilesChange={(value) => patch({ files: value })}
              suggestions={suggestions}
            />
          </div>
        }
      >
        <Conversation
          thread={thread}
          send={send}
          choose={(allow) =>
            change((current) =>
              current.session === session ? decide(current, allow) : current,
            )
          }
          respond={(key, value) =>
            change((current) => answer(current, key, value))
          }
          patch={patch}
          implement={(id) =>
            change((current) => ({
              ...start({ ...current, plan: false, files: [] }, '/fix', id),
              draft: current.draft,
              files: current.files,
            }))
          }
        />
      </AgentWorkspace>
    </div>
  );
}
