'use client';

import { useState } from 'react';

import {
  Approval,
  FileDiff,
  applyHunks,
  type DiffSelection,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

const original =
  'New this month\nThe spring issue arrives on Friday.\nLearn more\n';

export default function NewsletterReview() {
  const [draft, setDraft] = useState(original);
  const [base, setBase] = useState(original);
  const [selection, select] = useState<DiffSelection | null>(null);
  const [result, finish] = useState('');

  const file = {
    path: 'newsletter.md',
    before: base,
    after: base
      .replace('New this month', 'Inside the spring issue')
      .replace('Learn more', 'Read the field guide'),
  };

  const selected = selection?.ids.length ?? 0;
  const stale = draft !== base;

  function review(text: string) {
    setBase(text);
    setDraft(text);
    select(null);
    finish('');
  }

  if (result) {
    const [title, body, link] = draft.split('\n');

    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-xl border p-4">
        <p role="status" className="text-sm font-medium">
          {result}
        </p>
        <article className="bg-muted/40 space-y-2 rounded-lg p-4">
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          <p className="text-muted-foreground text-sm">{body}</p>
          <p className="text-sm font-medium underline underline-offset-4">
            {link}
          </p>
        </article>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => review(original)}
        >
          Start over
        </Button>
      </div>
    );
  }

  return (
    <Approval
      className="mx-auto w-full max-w-xl"
      title="Review newsletter edits"
      requestKey={base === original ? 'spring-v1' : 'spring-v2'}
      choices={[
        {
          value: 'apply',
          label: 'Apply selected',
          disabled: stale || !selected,
          variant: 'default',
        },
        { value: 'keep', label: 'Keep draft' },
      ]}
      onChoose={(choice) => {
        if (choice === 'keep') {
          finish('Draft unchanged');
          return;
        }

        if (!selection || !selected) {
          return;
        }

        const next = applyHunks(file, draft, selection);

        if (next.status === 'applied') {
          setDraft(next.text);
          finish('Draft updated');
        }
      }}
    >
      <p className="text-muted-foreground text-xs leading-relaxed">
        Choose the headline, the link text or both. Changes stay in this local
        draft.
      </p>
      <FileDiff
        {...file}
        selection={selection}
        onSelectionChange={select}
        disabled={stale}
      />
      {stale ? (
        <div
          role="alert"
          className="space-y-2 rounded-lg bg-amber-500/10 p-3 text-xs"
        >
          <p>
            A teammate moved the release to Tuesday. Review the latest draft to
            choose edits again.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => review(draft)}
          >
            Review latest
          </Button>
        </div>
      ) : (
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-1 text-xs">
          <span role="status">{selected} of 2 selected</span>
          {draft === original && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setDraft(draft.replace('Friday', 'Tuesday'))}
            >
              Simulate edit
            </Button>
          )}
        </div>
      )}
    </Approval>
  );
}
