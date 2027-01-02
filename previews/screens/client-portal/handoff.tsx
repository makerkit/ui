'use client';

import { MapPin, Printer } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@kit/data-table';
import { defineFilters } from '@kit/filters';
import { ProgressMetric } from '@kit/metrics';
import { Button } from '@kit/ui/button';

import { useRecordViews } from '../record-views';

const steps = [
  {
    id: 'logo',
    title: 'Verify the primary logo',
    due: '2027-06-08',
    file: 'wordmark',
  },
  {
    id: 'palette',
    title: 'Confirm print colours',
    due: '2027-06-08',
    file: 'palette',
  },
  {
    id: 'proof',
    title: 'Approve packaging V3',
    due: '2027-06-16',
    file: 'packaging-v3',
  },
  { id: 'details', title: 'Check the delivery address', due: '2027-06-18' },
  { id: 'print', title: 'Release files to printer', due: '2027-06-21' },
];

const fields = defineFilters<{ title: string; due: string; status: string }>([
  { id: 'title', label: 'Task', type: 'text' },
  { id: 'due', label: 'Due date', type: 'date' },
  { id: 'status', label: 'Status', type: 'text' },
]);

export function useHandoff({
  decision,
  files,
  inspect,
  review,
  post,
}: {
  decision: 'approved' | 'changes' | null;
  files: ReadonlyArray<{ id: string; url: string }>;
  inspect: (id: string) => void;
  review: () => void;
  post: (message: string) => void;
}) {
  const [done, setDone] = useState(['logo', 'palette']);

  const approved = decision === 'approved';

  const tasks = steps.map((step) => {
    const complete = step.id === 'proof' ? approved : done.includes(step.id);

    const blocked =
      step.id === 'print' && (!approved || !done.includes('details'));

    let status = complete ? 'Complete' : 'To do';

    if (step.id === 'proof' && decision === 'changes')
      status = 'Changes requested';

    if (blocked) status = 'Waiting';

    return {
      ...step,
      status,
      complete,
      blocked,
      thumbnail: files.find((f) => f.id === step.file)?.url,
    };
  });

  const pending = tasks.filter((t) => !t.complete).length;

  function instruction() {
    if (!pending) return 'Print handoff confirmed. All tasks are complete.';

    if (decision === 'changes')
      return 'The studio needs to send a revised proof before print handoff.';

    if (!done.includes('details'))
      return 'Verify delivery to Sola Coffee, 24 Grove Street, Bristol before releasing the files.';

    if (!approved)
      return 'Delivery address verified. Approve packaging V3 to release the files.';

    return 'Packaging V3 approved and delivery address verified. Ready for print handoff.';
  }

  const list = useRecordViews(tasks, fields, {
    scope: 'forma:sola:alex:1:handoff',
    placeholder: 'Find a task…',
    search: (t) => t.title,
    presets: [
      ['All tasks'],
      [
        'Open tasks',
        { field: 'status', operator: 'neq', values: ['Complete'] },
      ],
      ['Done', { field: 'status', operator: 'eq', values: ['Complete'] }],
    ],
  });

  return {
    pending,
    table: (
      <div className="space-y-5">
        <section className="space-y-3 rounded-xl border p-5 **:data-[slot=progress-indicator]:bg-emerald-600">
          <ProgressMetric
            label="Handoff checklist"
            value={tasks.length - pending}
            target={tasks.length}
          />
          <p className="text-muted-foreground text-sm">{instruction()}</p>
        </section>
        <DataTable
          data={list.rows}
          toolbar={list.toolbar}
          caption="Handoff checklist"
          getRowId={(r) => r.id}
          pagination={false}
          layout="auto"
          columns={[
            {
              accessorKey: 'title',
              header: 'Task',
              size: 285,
              cell: ({ row: { original: r } }) => (
                <span className="flex items-center gap-3 py-1 font-medium">
                  <span className="bg-muted text-muted-foreground grid h-9 w-16 shrink-0 place-items-center overflow-hidden rounded-md">
                    {r.thumbnail && (
                      <img src={r.thumbnail} width={64} height={36} alt="" />
                    )}
                    {r.id === 'details' && <MapPin size={17} />}
                    {r.id === 'print' && <Printer size={17} />}
                  </span>
                  {r.title}
                </span>
              ),
            },
            { accessorKey: 'due', header: 'Due date' },
            {
              accessorKey: 'status',
              header: 'Status',
              cell: ({ row: { original: r } }) => (
                <span
                  className={
                    r.complete
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-muted-foreground'
                  }
                >
                  {r.status}
                </span>
              ),
            },
          ]}
          renderRowActions={(task) => {
            const file = task.file;

            if (task.id === 'proof')
              return (
                <Button size="sm" variant="outline" onClick={review}>
                  View approval
                </Button>
              );

            if (file)
              return (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => inspect(file)}
                >
                  View file
                </Button>
              );

            if (task.complete) return null;

            return (
              <Button
                size="sm"
                disabled={task.blocked}
                onClick={() => {
                  setDone([...done, task.id]);

                  post(
                    task.id === 'print'
                      ? 'Confirmed print handoff for packaging V3.'
                      : 'Confirmed the delivery address for Sola Coffee.',
                  );
                }}
              >
                {task.id === 'print' ? 'Confirm handoff' : 'Confirm address'}
              </Button>
            );
          }}
        />
      </div>
    ),
  };
}
