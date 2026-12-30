'use client';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';

import { useLabels, useTransferLocale } from './controls';
import {
  approvable,
  estimatedCounts,
  type Fields,
  type Draft,
  type Preview,
  type PreviewRow,
} from './model';
import { ValidationReview, ImportPreview, DuplicateResolver } from './review';
import type { ImportWizardProps } from './wizard';

export type ReviewPanel = 'Decisions' | 'Corrections' | 'All rows';

interface ReviewProps {
  busy: boolean;
  fields: Fields;
  draft: Draft;
  preview: Preview;
  dirty: boolean;
  destination: string | undefined;
  notice: string;
  announce: (value: string) => void;
  panel: ReviewPanel;
  selectPanel: (panel: ReviewPanel) => void;
  change: (draft: Draft) => void;
  validate: (draft: Draft) => void;
  onConfirm: () => void;
  readOnlyReview: boolean | undefined;
  renderReview: ImportWizardProps['renderReview'];
  renderReviewBody: ImportWizardProps['renderReviewBody'];
  renderEditor: ImportWizardProps['renderEditor'];
  renderChanges: ImportWizardProps['renderChanges'];
  renderTable: ImportWizardProps['renderTable'];
  previous: ReactNode;
  downloads: ReactNode;
}

export function ReviewWorkspace({
  busy,
  fields,
  draft,
  preview,
  dirty,
  destination,
  notice,
  announce,
  panel,
  selectPanel,
  change,
  validate,
  onConfirm,
  readOnlyReview,
  renderReview,
  renderReviewBody,
  renderEditor,
  renderChanges,
  renderTable,
  previous,
  downloads,
}: ReviewProps) {
  const t = useLabels();
  const locale = useTransferLocale();
  const applied = preview.counts.created + preview.counts.updated;
  const matches = preview.rows.filter((r) => r.match);

  const undecided = matches.filter(
    (r) => r.action === 'review' && !draft.decisions[r.id],
  );

  const issueCount = preview.rows.filter((row) => row.issues?.length).length;
  const choiceArea = useRef<HTMLDivElement>(null);
  const [queue, setQueue] = useState(0);

  function corrected(current: Draft, corrections: Draft['corrections']): Draft {
    const decisions = { ...current.decisions };
    const decisionBases = { ...current.decisionBases };

    for (const id of Object.keys(decisions)) {
      if (decisionBases[id] && current.corrections[id] === corrections[id]) {
        continue;
      }

      delete decisions[id];
      delete decisionBases[id];
      announce(t('Review the affected matches again.'));
    }

    return { ...current, corrections, decisions, decisionBases };
  }

  // Ignore callbacks retained after changing scope, navigating or rechecking.
  // Stage consecutive edits in the same event before React commits the draft.
  const generation = useMemo(
    () => ({ busy, draft, preview, readOnlyReview, fields }),
    [busy, draft, preview, readOnlyReview, fields],
  );

  const { current, close } = useReviewSession(generation);

  const panels = (
    <>
      <div className="flex flex-wrap gap-x-4 border-b @lg:gap-x-6">
        {(['Decisions', 'Corrections', 'All rows'] as const).map((name) => {
          if (
            (name === 'Decisions' && !matches.length) ||
            (name === 'Corrections' && !issueCount)
          ) {
            return null;
          }

          const count = {
            Decisions: undecided.length,
            Corrections: preview.rows.filter((r) => r.issues?.length).length,
            'All rows': preview.rows.length,
          }[name];

          return (
            <button
              type="button"
              key={name}
              aria-pressed={panel === name}
              onClick={() => selectPanel(name)}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:text-foreground flex min-h-11 items-center gap-1.5 border-b-2 border-transparent text-xs font-medium focus-visible:ring-2 @lg:text-sm"
            >
              {t(
                name === 'All rows' &&
                  preview.rows.length < preview.counts.total
                  ? 'Preview'
                  : name,
              )}
              <span
                className={
                  'rounded-md px-1.5 py-0.5 text-xs tabular-nums ' +
                  (panel === name
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted')
                }
              >
                {count.toLocaleString(locale)}
              </span>
            </button>
          );
        })}
      </div>
      {panel === 'Decisions' && (
        <DuplicateResolver
          key={queue}
          rows={matches}
          value={draft.decisions}
          onChange={(decisions) => {
            if (!current()) {
              return;
            }

            const decisionBases = { ...draft.decisionBases };

            for (const r of matches) {
              if (r.match?.basis && decisions[r.id]) {
                decisionBases[r.id] = r.match.basis;
              } else {
                delete decisionBases[r.id];
              }
            }

            change({ ...draft, decisions, decisionBases });
          }}
          renderChanges={renderChanges}
        />
      )}
      {panel === 'Corrections' && (
        <ValidationReview
          key={preview.token}
          fields={fields}
          rows={preview.rows}
          value={draft.corrections}
          onChange={
            readOnlyReview
              ? undefined
              : (corrections) => {
                  if (current()) {
                    change(corrected(draft, corrections));
                  }
                }
          }
          renderEditor={renderEditor}
        />
      )}
      {panel === 'All rows' && (
        <>
          {dirty && (
            <p className="text-muted-foreground text-sm">
              {t('Showing the last check. Draft changes are pending.')}
            </p>
          )}
          <ImportPreview
            rows={preview.rows}
            fields={fields}
            kind="Checked preview"
            renderTable={renderTable}
          />
        </>
      )}
    </>
  );

  function reviewed(row: PreviewRow) {
    const visible = preview.rows.find((candidate) => candidate.id === row.id);
    // App-owned pages can extend a sample, never override a visible row.
    if (!visible) {
      return preview.rows.length < preview.counts.total ? row : undefined;
    }

    return visible.match?.basis === row.match?.basis ? visible : undefined;
  }

  function decide(row: PreviewRow, choice: string | null) {
    const session = current();
    const match = reviewed(row)?.match;

    if (
      !session ||
      !match ||
      (choice !== null &&
        !match.choices.some((o) => !o.restricted && o.id === choice))
    ) {
      return;
    }

    const decisions = { ...session.next.decisions };
    const decisionBases = { ...session.next.decisionBases };

    if (choice === null) {
      delete decisions[row.id];
    } else {
      decisions[row.id] = choice;
    }

    if (choice !== null && match.basis) {
      decisionBases[row.id] = match.basis;
    } else {
      delete decisionBases[row.id];
    }

    session.next = { ...session.next, decisions, decisionBases };
    change(session.next);
  }

  function correct(row: PreviewRow, field: string, value: string) {
    const session = current();

    if (
      !session ||
      readOnlyReview ||
      !Object.hasOwn(fields, field) ||
      fields[field]?.restricted ||
      !reviewed(row)?.issues?.some(
        (issue) => issue.field === field && issue.value !== undefined,
      )
    ) {
      return;
    }

    const corrections = session.next.corrections;

    session.next = corrected(session.next, {
      ...corrections,
      [row.id]: { ...corrections[row.id], [field]: value },
    });

    change(session.next);
  }

  function recheck() {
    const session = current();

    if (!session) {
      return;
    }

    close();
    validate(session.next);
  }

  const custom = renderReviewBody?.(
    {
      preview,
      draft,
      busy,
      dirty,
      decide,
      recheck,
      ...(!readOnlyReview && { correct }),
    },
    panels,
  );

  function goToDecision() {
    selectPanel('Decisions');
    setQueue((i) => i + 1);

    requestAnimationFrame(() =>
      choiceArea.current
        ?.querySelector<HTMLButtonElement>('[data-decision="pending"] button')
        ?.focus(),
    );
  }

  function nextAction() {
    if (undecided.length && custom === undefined) {
      return (
        <Button type="button" onClick={goToDecision}>
          {t('Show next decision')} →
        </Button>
      );
    }

    if (dirty) {
      return (
        <Button type="button" onClick={() => validate(draft)}>
          {t('Revalidate')}
        </Button>
      );
    }

    return (
      <Button type="button" disabled={!approvable(preview)} onClick={onConfirm}>
        {t('Review import')}
      </Button>
    );
  }

  const reviewAction = nextAction();

  // The bounded sample cannot account for matches on other pages. Once the
  // app edits those pages, wait for the next authoritative count.
  const checkedPending = dirty ? 0 : preview.counts.pending;
  const pending = custom === undefined ? undecided.length : checkedPending;
  const provisional = dirty && custom === undefined;

  const estimate = provisional
    ? estimatedCounts(preview, draft.decisions)
    : preview.counts;

  const totalsHeading = dirty ? 'Last checked totals' : 'Checked totals';

  const pendingLabel = dirty
    ? t('Changes pending')
    : applied.toLocaleString(locale) + ' ' + t('to import');

  const instruction =
    preview.mode === 'atomic' && estimate?.rejected
      ? 'Correct all errors to continue.'
      : 'Check outstanding records or refresh this preview.';

  return (
    <>
      <div role="status" className="text-muted-foreground space-y-1 text-sm">
        {notice && <p className="text-foreground font-medium">{notice}</p>}
        {pending > 0 && (
          <span>
            {pending.toLocaleString(locale)}{' '}
            {t(
              pending === 1 ? 'decision required.' : 'decisions required.',
            )}{' '}
          </span>
        )}
        {preview.mode === 'atomic' && estimate.rejected > 0 ? (
          <span className="text-destructive font-medium">
            {t('All rows must pass. Correct the errors before importing.')}
          </span>
        ) : (
          estimate.rejected > 0 && (
            <span>
              {estimate.rejected.toLocaleString(locale)}{' '}
              {t(
                estimate.rejected === 1
                  ? 'row excluded until corrected.'
                  : 'rows excluded until corrected.',
              )}{' '}
            </span>
          )
        )}
        {dirty ? (
          <span>{t('Recheck your edits to update the preview.')}</span>
        ) : (
          <span>{t('Dry run only. No records have been written.')}</span>
        )}
      </div>
      {renderReview?.(preview, draft)}
      <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_17rem] @3xl:gap-7">
        <div
          data-slot="import-review-body"
          ref={choiceArea}
          className="min-w-0 space-y-4"
        >
          {custom === undefined ? panels : custom}
        </div>
        <aside className="min-w-0 space-y-3 rounded-xl border p-4 @3xl:sticky @3xl:top-20">
          <h4 className="text-[15px] font-semibold">
            {t(provisional ? 'Estimated changes' : totalsHeading)}
          </h4>
          {destination && (
            <p className="text-muted-foreground text-sm wrap-anywhere">
              {destination}
            </p>
          )}
          <dl className="space-y-2 border-y py-3 tabular-nums">
            {Object.entries({
              'New records': estimate.created,
              Updates: estimate.updated,
              ...(estimate.unchanged ? { Unchanged: estimate.unchanged } : {}),
              Skipped: estimate.skipped ?? 0,
              Excluded: estimate.rejected,
              ...(estimate.pending ? { 'Needs review': estimate.pending } : {}),
            }).map(([label, n]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt>{t(label)}</dt>
                <dd className="font-medium">{n.toLocaleString(locale)}</dd>
              </div>
            ))}
          </dl>
          {preview.notes?.map((n, i) => (
            <p className="text-muted-foreground text-xs wrap-anywhere" key={i}>
              {n}
            </p>
          ))}
          {!approvable(preview) && !undecided.length && !dirty && (
            <p className="text-sm">
              {t(
                !estimate.total
                  ? 'No rows found. Choose a file with data.'
                  : instruction,
              )}
            </p>
          )}
          <div className="hidden @3xl:grid [&>button]:h-10">{reviewAction}</div>
        </aside>
        <div className="bg-background sticky bottom-0 z-20 flex items-center justify-between gap-2 border-t py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] @3xl:hidden [&>button]:min-h-10 [&>button]:flex-1">
          <span className="text-muted-foreground text-xs">
            {pending
              ? pending.toLocaleString(locale) +
                ' ' +
                t(pending === 1 ? 'decision left' : 'decisions left')
              : pendingLabel}
          </span>
          {reviewAction}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {previous}
        {!dirty && (
          <Button
            type="button"
            variant="outline"
            onClick={() => validate(draft)}
          >
            {t('Revalidate')}
          </Button>
        )}
        {!dirty && preview.counts.rejected > 0 && downloads}
      </div>
    </>
  );
}

function useReviewSession(generation: { busy: boolean; draft: Draft }) {
  const { busy, draft } = generation;
  const active = useRef<{ generation: object; next: Draft } | null>(null);

  useLayoutEffect(() => {
    active.current = busy ? null : { generation, next: draft };

    return () => {
      active.current = null;
    };
  }, [busy, draft, generation]);

  function current() {
    const value = active.current;
    return value?.generation === generation ? value : null;
  }

  function close() {
    active.current = null;
  }

  return { current, close };
}
