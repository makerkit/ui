'use client';

import { Film } from 'lucide-react';
import { useState } from 'react';

import {
  AgentTasks,
  type AgentTaskAction,
  type AgentTaskStatus,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

type Export = {
  name: string;
  format: string;
  status: AgentTaskStatus;
  done: number;
};

const batch: Export[] = [
  { name: 'Launch reel', format: '1080p', status: 'running', done: 12 },
  { name: 'Product tour', format: '4K', status: 'failed', done: 6 },
  { name: 'Opening titles', format: '720p', status: 'completed', done: 30 },
];

function controls(job: Export): AgentTaskAction<AgentTaskStatus>[] {
  if (job.status === 'running') return [{ id: 'paused', label: 'Pause' }];
  if (job.status === 'paused') return [{ id: 'running', label: 'Resume' }];
  if (job.status === 'failed') return [{ id: 'running', label: 'Retry' }];
  return [];
}

export default function BackgroundTasks() {
  const [jobs, setJobs] = useState(batch);
  const [active, select] = useState<string | null>('Product tour');

  function advance() {
    setJobs((current) =>
      current.map((job) => {
        if (job.status !== 'running') return job;
        const done = Math.min(30, job.done + 10);
        return { ...job, done, status: done === 30 ? 'completed' : 'running' };
      }),
    );
  }

  return (
    <section className="bg-card mx-auto max-w-xl space-y-3 rounded-2xl border p-4 text-sm shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Film aria-hidden className="size-4" />
          Media exports
        </h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!jobs.some((job) => job.status === 'running')}
          onClick={advance}
        >
          Advance 10 frames
        </Button>
      </header>
      <p className="text-muted-foreground text-xs">
        Simulate the next render batch. Only running jobs advance.
      </p>
      <AgentTasks
        items={jobs}
        showFilters
        getId={(job) => job.name}
        getLabel={(job) => job.name}
        getStatus={(job) => job.status}
        getProgress={(job) => ({
          value: job.done,
          max: 30,
          label: String(job.done) + ' / 30',
        })}
        active={active}
        onSelect={(id) => select(active === id ? null : id)}
        getActions={controls}
        onAction={(item, status) =>
          setJobs((current) =>
            current.map((job) => (job === item ? { ...job, status } : job)),
          )
        }
        renderDetail={({ item }) => (
          <p className="text-muted-foreground px-3 pb-2 text-xs">
            {item.format} ·{' '}
            {item.status === 'failed'
              ? 'Worker disconnected. Retry from the last frame.'
              : String(30 - item.done) + ' frames remaining'}
          </p>
        )}
      />
    </section>
  );
}
