'use client';

import {
  ArrowUpToLine,
  ChevronDown,
  Ellipsis,
  Pause,
  Play,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { AgentQueue } from '@kit/agentic';
import { Button } from '@kit/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kit/ui/dropdown-menu';

import type { Update } from './run-controls';
import { activeRun, nextWork, runNow, tick } from './runs';
import type { FollowUp, Thread } from './sandbox';

type Change = (apply: (current: Thread) => Thread) => void;

export function Clock({ thread, update }: { thread: Thread; update: Update }) {
  const work = nextWork(thread);
  const id = thread.session.id;

  useEffect(() => {
    if (!work) return;
    const delay = 'type' in work && work.type === 'delta' ? 48 : 340;

    const timer = setTimeout(
      () => update(id, (current) => tick(current, work)),
      delay,
    );

    return () => clearTimeout(timer);
  }, [work, id, update]);

  return null;
}

export function Backlog({
  thread,
  change,
  mode,
}: {
  thread: Thread;
  change: Change;
  mode: string;
}) {
  const [collapsed, collapse] = useState(false);
  const open = !collapsed || !!thread.queueDraft;

  const positions = new Map(
    thread.queue.map((item, index) => [item, index + 1]),
  );

  function reorder(queue: FollowUp[]) {
    change((current) =>
      current.queue === thread.queue ? { ...current, queue } : current,
    );
  }

  return (
    <AgentQueue
      items={thread.queue}
      getId={(item) => item.id}
      getText={(item) => item.prompt}
      onRemove={(item) =>
        change((current) => ({
          ...current,
          queue: current.queue.filter((row) => row !== item),
          held: current.queue.length > 1 && current.held,
        }))
      }
      onReorder={reorder}
      className={
        'mt-1 mb-3 px-2! py-1! [&_[data-slot=queue-list]]:max-h-27 ' +
        (open ? '' : '[&_[data-slot=queue-list]]:hidden')
      }
      title={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!!thread.queueDraft}
          aria-expanded={open}
          aria-label={open ? 'Collapse queue' : 'Expand queue'}
          className="text-foreground h-8 gap-1.5 px-1.5 align-middle text-xs"
          onClick={() => collapse(open)}
        >
          <ChevronDown aria-hidden className={open ? '' : '-rotate-90'} />
          {thread.held ? 'On hold' : 'Queued'}
        </Button>
      }
      onRunNow={(item) => change((current) => runNow(current, item))}
      translate={(label) =>
        label === 'Run now' && activeRun(thread) ? 'Interrupt and run' : label
      }
      editor={{
        draft: thread.queueDraft,
        onChange: (queueDraft) =>
          change((current) => ({ ...current, queueDraft })),
        onSave: (item, draft) =>
          change((current) => ({
            ...current,
            queueDraft: null,
            queue: current.queue.map((row) =>
              row === item ? { ...row, prompt: draft.text.trim() } : row,
            ),
          })),
      }}
      renderItem={(item, text) => (
        <div className="flex min-w-0 items-center gap-2 text-[13px]">
          <span
            aria-hidden
            className="text-muted-foreground w-6 shrink-0 text-center text-xs tabular-nums"
          >
            {positions.get(item)}
          </span>
          {text}
          {item.files.length > 0 && (
            <span
              title={item.files.join(', ')}
              className="text-muted-foreground shrink-0"
            >
              +{item.files.length} {item.files.length === 1 ? 'file' : 'files'}
            </span>
          )}
        </div>
      )}
      renderActions={(item, _buttons, actions) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={'Actions for ' + item.prompt}
            disabled={!!thread.queueDraft}
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground"
              />
            }
          >
            <Ellipsis aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            side="top"
            className={'w-[min(17rem,85vw)] ' + mode}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="max-h-24 overflow-auto wrap-anywhere whitespace-pre-wrap">
                {item.prompt}
                {item.files.length > 0 && (
                  <span className="mt-1 block">{item.files.join(', ')}</span>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {thread.queue.length > 3 && item !== thread.queue[0] && (
                <DropdownMenuItem
                  onClick={() =>
                    reorder([
                      item,
                      ...thread.queue.filter((entry) => entry !== item),
                    ])
                  }
                >
                  <ArrowUpToLine aria-hidden />
                  Move to front
                </DropdownMenuItem>
              )}
              {actions.map((action) => (
                <DropdownMenuItem
                  key={action.id}
                  disabled={action.disabled}
                  onClick={action.run}
                  variant={action.id === 'remove' ? 'destructive' : 'default'}
                >
                  {action.icon}
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      actions={
        <Button
          variant="ghost"
          size="sm"
          type="button"
          className="h-8 gap-1.5 px-2 text-xs"
          onClick={() =>
            change((current) => ({ ...current, held: !current.held }))
          }
        >
          {thread.held ? <Play aria-hidden /> : <Pause aria-hidden />}
          {thread.held ? 'Resume queue' : 'Hold queue'}
        </Button>
      }
    />
  );
}
