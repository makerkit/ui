'use client';

import { CalendarDays } from 'lucide-react';
import { useState } from 'react';

import { AgentQuestion, type QuestionTextDraft } from '@kit/agentic';
import { Button } from '@kit/ui/button';

const sessions = [
  {
    value: 'photo',
    label: 'Studio photography',
    description: '10 am · 2 credits',
    cost: 2,
  },
  {
    value: 'print',
    label: 'Screen printing',
    description: '1 pm · 2 credits',
    cost: 2,
  },
  {
    value: 'collage',
    label: 'Paper collage',
    description: '3 pm · 1 credit',
    cost: 1,
  },
];

const chosen = (ids: string[]) =>
  sessions.filter((item) => ids.includes(item.value));

const cost = (ids: string[]) =>
  chosen(ids).reduce((sum, item) => sum + item.cost, 0);

type Result =
  | { kind: 'schedule'; ids: string[] }
  | { kind: 'note'; text: string }
  | { kind: 'skipped' };

export default function StructuredQuestion() {
  const [selection, select] = useState<string[]>([]);
  const [draft, edit] = useState<QuestionTextDraft | null>(null);
  const [result, save] = useState<Result | null>(null);

  if (result) {
    return (
      <section className="bg-card mx-auto max-w-md space-y-4 rounded-2xl border p-4 text-sm shadow-xs">
        <h3 className="flex items-center gap-2 font-semibold">
          <CalendarDays className="size-4" aria-hidden />
          Your workshop plan
        </h3>
        {result.kind === 'skipped' && <p>Skipped. No workshops scheduled.</p>}
        {result.kind === 'note' && (
          <div>
            <p className="text-muted-foreground mb-1 text-xs">
              Custom request · No workshops scheduled
            </p>
            <p className="wrap-anywhere whitespace-pre-wrap">{result.text}</p>
          </div>
        )}
        {result.kind === 'schedule' &&
          chosen(result.ids).map((item) => (
            <p key={item.value}>
              {item.label}
              <span className="text-muted-foreground block text-xs">
                {item.description}
              </span>
            </p>
          ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => save(null)}
        >
          Edit choices
        </Button>
      </section>
    );
  }

  return (
    <AgentQuestion
      requestKey="studio-saturday-v1"
      title="Which workshops should I schedule?"
      description="Choose two sessions for Saturday. Your pass includes three credits."
      multiple
      min={2}
      max={2}
      options={sessions}
      value={selection}
      onChange={select}
      validate={(ids) =>
        cost(ids) > 3
          ? 'Over budget. Swap a workshop for Paper collage.'
          : undefined
      }
      onSubmit={(ids) => save({ kind: 'schedule', ids })}
      onSkip={() => save({ kind: 'skipped' })}
      customText={{
        draft,
        onChange: edit,
        placeholder: 'Describe a different workshop or time…',
        submitLabel: 'Save request',
        onSubmit: (text) => save({ kind: 'note', text }),
      }}
      submitLabel="Build my schedule"
      className="bg-card mx-auto max-w-md shadow-xs"
    >
      {!draft?.active && (
        <span className="text-muted-foreground text-xs">
          {cost(selection)} of 3 credits
        </span>
      )}
    </AgentQuestion>
  );
}
