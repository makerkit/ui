'use client';

import { useEffect, useState } from 'react';

import {
  ImportDialog,
  approvable,
  readCsv,
  type ImportAdapter,
  type ImportReview,
  type Preview,
  type PreviewRow,
} from '@kit/importer';
import { Button } from '@kit/ui/button';

// The demo keeps an immutable plan in memory. A server would authorize each
// page and recheck the target versions under lock before committing the token.
function directory() {
  let revision = 1;

  let plan:
    | { preview: Preview; rows: PreviewRow[]; version: number }
    | undefined;

  const choices = [
    { id: 'update', label: 'Update contact' },
    { id: 'skip', label: 'Keep current' },
  ] as const;

  const adapter: ImportAdapter = {
    scope: 'north-demo:contacts',
    requestId: () => crypto.randomUUID(),
    async preview(draft, { requestId, signal }) {
      const csv = await readCsv(draft.file, { rows: 50, bytes: 10000 });
      signal.throwIfAborted();

      if (csv.headers.join(',') !== 'Name' || !csv.rows.length)
        throw Error('Expected a Name column');

      const version = revision;
      const checked: NonNullable<Preview['checkedDecisions']>[number][] = [];

      const rows = csv.rows.map(([name], index): PreviewRow => {
        const id = String(index + 1);
        const basis = id + ':' + (index ? version : 1);

        const choice = choices.find(
          (c) =>
            draft.decisionBases?.[id] === basis && draft.decisions[id] === c.id,
        );

        if (choice) checked.push({ id, basis, choice: choice.id });

        return {
          id,
          file: draft.file.name,
          row: index + 2,
          values: { name: name ?? '' },
          action: choice?.id ?? 'review',
          match: { label: name || 'Unnamed contact', choices, basis },
        };
      });

      const preview: Preview = {
        token: requestId,
        mode: 'atomic',
        rows: rows.slice(0, 1),
        checkedDecisions: checked,
        counts: {
          total: rows.length,
          created: 0,
          unchanged: 0,
          rejected: 0,
          updated: checked.filter((d) => d.choice === 'update').length,
          skipped: checked.filter((d) => d.choice === 'skip').length,
          pending: rows.length - checked.length,
        },
      };

      plan = { preview, rows, version };
      return preview;
    },
    async start(token, { requestId }) {
      if (
        !plan ||
        plan.preview.token !== token ||
        plan.version !== revision ||
        !approvable(plan.preview)
      )
        return {
          ok: false,
          reason: 'stale-preview',
          message: 'A contact changed. Check the latest matches.',
        };

      const receipt = plan.preview;
      plan = undefined;

      return {
        ok: true,
        value: { id: requestId, status: 'completed', receipt },
      };
    },
  };

  return {
    adapter,
    async page(token: string, index: number) {
      return plan?.preview.token === token ? plan.rows[index] : undefined;
    },
    revise() {
      revision++;
    },
  };
}

function Matches({
  review,
  source,
}: {
  review: ImportReview;
  source: ReturnType<typeof directory>;
}) {
  const [index, navigate] = useState(0);
  const [row, show] = useState<PreviewRow>();
  const [changed, mark] = useState(false);
  const { preview, draft, decide } = review;

  useEffect(() => {
    let live = true;

    void source.page(preview.token, index).then((result) => {
      if (live) show(result);
    });

    return () => {
      live = false;
    };
  }, [source, preview.token, index]);

  function move(next: number) {
    show(undefined);
    navigate(next);
  }

  return (
    <section
      aria-label="Contact matches"
      className="grid gap-5 rounded-xl border p-4 pointer-coarse:[&_button]:min-h-11"
    >
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!index}
          onClick={() => move(index - 1)}
        >
          Previous
        </Button>
        <span className="text-muted-foreground tabular-nums">
          {index + 1} of {preview.counts.total}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={index + 1 >= preview.counts.total}
          onClick={() => move(index + 1)}
        >
          Next
        </Button>
      </div>
      <h4 aria-live="polite" className="text-lg font-medium">
        {row?.match?.label ?? 'Loading contact…'}
      </h4>
      <div className="flex flex-wrap gap-2">
        {row?.match?.choices.map((option) => {
          const selected = draft.decisions[row.id] === option.id;

          return (
            <Button
              type="button"
              key={option.id}
              className="transition-none"
              variant={selected ? 'default' : 'outline'}
              aria-pressed={selected}
              onClick={() => decide(row, selected ? null : option.id)}
            >
              {option.label}
            </Button>
          );
        })}
      </div>
      {index > 0 && (
        <div className="border-t pt-3">
          {changed ? (
            <p role="status">The directory changed. Check the matches again.</p>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                source.revise();
                mark(true);
              }}
            >
              Simulate a directory edit
            </Button>
          )}
          {changed && (
            <Button type="button" variant="secondary" onClick={review.recheck}>
              Check matches
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export function PagedReview() {
  const [source] = useState(directory);

  return (
    <section className="grid justify-items-start gap-3 rounded-xl border p-5">
      <h3 className="text-lg font-semibold">Update the contact directory</h3>
      <p className="text-muted-foreground max-w-prose text-sm">
        Use the sample file to compare two matches, one page at a time.
        Revalidate your choices, then simulate a directory edit on the second
        page to see which decision needs another look.
      </p>
      <ImportDialog
        title="Review contact updates"
        trigger={
          <Button type="button" variant="outline">
            Open directory import
          </Button>
        }
        adapter={source.adapter}
        fields={{ name: { label: 'Name', type: 'text' } }}
        sampleFile={() =>
          new File(['Name\nLina Holt\nRen Ito\n'], 'contacts.csv', {
            type: 'text/csv',
          })
        }
        renderReviewBody={(review) => (
          <Matches key={review.preview.token} review={review} source={source} />
        )}
      />
    </section>
  );
}
