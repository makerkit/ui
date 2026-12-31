'use client';

import { Aperture, ArrowRight } from 'lucide-react';
import { useState } from 'react';

import { AgentQueue, type QueueDraft } from '@kit/agentic';
import { Button } from '@kit/ui/button';

const requests = [
  { id: 'food', title: 'Crop the menu cover', file: 'Cafe.jpg' },
  { id: 'venue', title: 'Balance the lighting', file: 'Bar.jpg' },
  { id: 'team', title: 'Resize for the team page', file: 'Staff.jpg' },
];

export default function RequestQueue() {
  const [items, reorder] = useState(requests);
  const [draft, edit] = useState<QueueDraft | null>(null);
  const [sent, dispatch] = useState<typeof requests>([]);

  function remove(id: string) {
    reorder((current) => current.filter((row) => row.id !== id));
  }

  function run(item: (typeof requests)[number]) {
    if (draft) return;
    remove(item.id);
    dispatch((current) => [item, ...current]);
  }

  return (
    <div className="bg-card mx-auto max-w-xl min-w-0 space-y-4 rounded-2xl border p-4 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Aperture className="size-4 text-indigo-500" aria-hidden />
        Photo desk
      </div>
      <p className="text-muted-foreground text-sm">
        Reorder retouching requests, revise a brief or send one to the local
        work list.
      </p>
      <AgentQueue
        items={items}
        title="Requests"
        getId={(item) => item.id}
        getText={(item) => item.title}
        onReorder={reorder}
        onRemove={(item) => remove(item.id)}
        onRunNow={run}
        actions={
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={!!draft}
            onClick={() => {
              if (items[0]) run(items[0]);
            }}
          >
            Send next
            <ArrowRight aria-hidden />
          </Button>
        }
        editor={{
          draft,
          onChange: edit,
          onSave: (item, next) => {
            reorder((rows) =>
              rows.map((row) =>
                row.id === item.id && row.title === next.original
                  ? { ...row, title: next.text.trim() }
                  : row,
              ),
            );

            edit(null);
          },
        }}
        renderItem={(item) => (
          <div className="min-w-0">
            <span className="block text-[13px] leading-4 wrap-anywhere">
              {item.title}
            </span>
            <span className="text-muted-foreground text-xs">{item.file}</span>
          </div>
        )}
        empty={<p className="bg-muted rounded-lg p-3 text-sm">Queue cleared</p>}
      />
      <div className="space-y-1 text-xs" role="status">
        <p className="text-muted-foreground">Work list · {sent.length}</p>
        {sent.map((item) => (
          <p className="wrap-anywhere" key={item.id}>
            {item.file} · {item.title}
          </p>
        ))}
      </div>
      {items.length < requests.length && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!!draft}
          onClick={() => {
            reorder(requests);
            dispatch([]);
          }}
        >
          Start over
        </Button>
      )}
    </div>
  );
}
