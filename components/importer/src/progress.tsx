'use client';
import { Button } from '@kit/ui/button';
import { Progress } from '@kit/ui/progress';

import { useLabels, useTransferLocale } from './controls';
import {
  reconciles,
  type Run,
  type Counts,
  type Fields,
  type ExportRun,
} from './model';
import { ImportPreview } from './review';
export function Totals({
  counts: c,
  planned = false,
}: {
  counts: Counts;
  planned?: boolean;
}) {
  const t = useLabels();
  const locale = useTransferLocale();

  return (
    <dl className="bg-muted/50 grid grid-cols-3 gap-3 rounded-lg px-4 py-3 sm:flex sm:flex-wrap sm:justify-between">
      {Object.entries({
        Total: c.total,
        [planned ? 'To create' : 'Created']: c.created,
        [planned ? 'To update' : 'Updated']: c.updated,
        Unchanged: c.unchanged,
        Rejected: c.rejected,
        ...(c.skipped ? { Skipped: c.skipped } : {}),
        [planned ? 'Needs review' : 'Pending']: c.pending,
      }).map(([name, n]) => (
        <div
          key={name}
          className={
            name === 'Rejected' && n
              ? 'border-destructive border-s-2 ps-2 font-medium'
              : ''
          }
        >
          <dt className="text-xs">{t(name)}</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">
            {n.toLocaleString(locale)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function ImportProgress({
  run,
  onResume,
  onRetry,
}: {
  run: Run;
  onResume?: () => void;
  onRetry?: () => void;
}) {
  const t = useLabels(),
    c = run.receipt?.counts ?? run.counts;

  const label =
    run.status === 'completed' && c?.rejected
      ? 'Completed with rejections'
      : run.status;

  const mismatch =
    run.receipt?.reconciled === false ||
    (!!c && (!reconciles(c) || (run.status === 'completed' && c.pending > 0)));

  return (
    <div className="space-y-3">
      <div role="status" className="wrap-anywhere">
        <strong>{t(mismatch ? 'Needs attention' : label)}</strong>
        {run.step && <> · {run.step}</>}{' '}
        {run.files?.length && <> · {run.files.join(', ')}</>}
      </div>
      {run.message && <p>{run.message}</p>}
      {mismatch && (
        <p role="alert">
          {t(
            'Counts do not reconcile. Check the original run before continuing.',
          )}
        </p>
      )}
      {c && <Totals counts={c} />}
      {['queued', 'preparing', 'validating', 'processing'].includes(
        run.status,
      ) && (
        <>
          <Progress
            aria-label={t('Import progress')}
            value={
              c?.total && reconciles(c)
                ? (100 * (c.total - c.pending)) / c.total
                : null
            }
          />
          <p className="text-muted-foreground">
            {c && reconciles(c) && (
              <>
                {c.total - c.pending} / {c.total} {t('processed')} ·{' '}
              </>
            )}
            {t('Closing this view does not request a stop.')}
          </p>
        </>
      )}
      <details className="text-muted-foreground text-xs wrap-anywhere">
        <summary className="cursor-pointer">{t('Run details')}</summary>
        <p className="mt-2">{run.id}</p>
        {[run.started, run.finished ?? run.updated].filter(Boolean).join(' → ')}
      </details>
      {run.canResume && onResume && (
        <Button type="button" onClick={onResume}>
          {t('Resume')}
        </Button>
      )}
      {onRetry && (
        <Button type="button" onClick={onRetry}>
          {t('Retry')}
        </Button>
      )}
    </div>
  );
}
export function ImportResults({ run, fields }: { run: Run; fields: Fields }) {
  const t = useLabels();

  return (
    <div className="space-y-4">
      <ImportProgress run={run} />
      {run.receipt && (
        <>
          {run.receipt.reconciled &&
            reconciles(run.receipt.counts) &&
            !run.receipt.counts.pending && (
              <p>{t('All records accounted for')}</p>
            )}
          {run.receipt.notes?.map((n, i) => (
            <p key={i} className="text-xs wrap-anywhere">
              {n}
            </p>
          ))}
          {run.receipt.rows.length > 0 && (
            <details className="space-y-3">
              <summary className="cursor-pointer font-medium">
                {t('Inspect receipt rows')} · {run.receipt.rows.length}
              </summary>
              <ImportPreview
                rows={run.receipt.rows}
                fields={fields}
                kind="Receipt"
              />
            </details>
          )}
        </>
      )}
    </div>
  );
}
export function ExportProgress({
  run,
  onDownload,
  onCancel,
  onRetry,
}: {
  run: ExportRun;
  onDownload?: (() => void) | undefined;
  onCancel?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
}) {
  const t = useLabels(),
    active = ['queued', 'requested', 'processing'].includes(run.status);

  return (
    <div className="space-y-3">
      <div role="status" className="wrap-anywhere">
        <strong>
          {t(run.status === 'ready' ? 'Ready for download' : run.status)}
        </strong>{' '}
        <details className="text-muted-foreground text-xs">
          <summary className="cursor-pointer">{t('Export ID')}</summary>
          {run.id}
        </details>
      </div>
      {run.message && <p>{run.message}</p>}
      {active && (
        <Progress
          aria-label={t('Export progress')}
          value={
            run.rows !== undefined && run.total
              ? (100 * run.rows) / run.total
              : null
          }
        />
      )}
      <p className="text-muted-foreground text-xs">
        {run.rows !== undefined && (
          <>
            {run.rows} {t('rows')}{' '}
          </>
        )}
        {run.bytes !== undefined && <>{run.bytes} B </>}
        {run.expiresAt && (
          <>
            {t('Expires')} {run.expiresAt}
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {run.status === 'ready' && onDownload && (
          <Button type="button" onClick={onDownload}>
            {t('Download')}
          </Button>
        )}
        {active && onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('Cancel export')}
          </Button>
        )}
        {!active && onRetry && (
          <Button type="button" variant="outline" onClick={onRetry}>
            {t('Request another export')}
          </Button>
        )}
      </div>
    </div>
  );
}
