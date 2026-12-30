'use client';
import { Button } from '@kit/ui/button';

import { Check } from './controls';
import { useImportControls } from './import-controls';
import { approvable } from './model';
import { ImportProgress, ImportResults } from './progress';

export function ImportConfirmation({
  session,
}: {
  session: ReturnType<typeof useImportControls>;
}) {
  const {
    t,
    locale,
    draft,
    preview,
    dirty,
    invalidate,
    ok,
    agree,
    op,
    run,
    error,
    step,
    stale,
    setStale,
    alert,
    applied,
    validate,
    fields,
    adapter,
    onView,
    renderChanges,
    destination,
    back,
    actions,
    summary,
    matches,
    downloads,
  } = session;

  return (
    <>
      {' '}
      {step === 'Confirm' && preview && (
        <>
          <p className="wrap-anywhere">
            {t('No writes yet. This action cannot be undone here.')}
          </p>
          {destination && <p className="font-medium">{destination}</p>}
          {summary}
          {!applied && (
            <p>
              {t(
                'All rows are unchanged, skipped or excluded. Go back to review or choose a different file.',
              )}
            </p>
          )}
          {matches.some((row) => row.action === 'update') && (
            <div className="space-y-3">
              {matches
                .filter((row) => row.action === 'update')
                .map((row) => (
                  <div key={row.id} className="space-y-2">
                    <strong>
                      {row.label ?? row.match?.label} · {t('Row')} {row.row}
                    </strong>
                    {renderChanges?.(row) ??
                      row.match?.changes?.map((c) => (
                        <p key={c.field}>
                          {c.field} · {c.current} → {c.result ?? c.incoming}
                        </p>
                      ))}
                  </div>
                ))}
            </div>
          )}
          <p>
            {t(
              {
                atomic: 'All records must succeed together.',
                partial: 'Only valid records will be imported.',
                batches:
                  'Each batch commits independently. Earlier batches remain saved after a failure.',
              }[preview.mode],
            )}{' '}
            {preview.resumable && t('Processing can resume.')}{' '}
            {t(
              preview.stoppable
                ? 'You can request a stop.'
                : 'Once started, this import cannot be stopped.',
            )}
          </p>
          {!stale && preview.acknowledgement && (
            <Check checked={ok} onChange={agree}>
              {preview.acknowledgement}
            </Check>
          )}
          {stale && (
            <p
              role="alert"
              tabIndex={-1}
              ref={alert}
              className="text-destructive font-medium"
            >
              {error || t('This preview is out of date. Check it again.')}
            </p>
          )}
          {actions(
            stale && draft ? (
              <Button type="button" onClick={() => validate(draft)}>
                {t('Check latest changes')}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={
                  !applied ||
                  dirty ||
                  !approvable(preview) ||
                  (!!preview.acknowledgement && !ok)
                }
                onClick={() =>
                  op.submit(
                    (ctx) => adapter.start(preview.token, ctx),
                    () => {
                      agree(false);
                      invalidate(true);
                      setStale(true);
                    },
                  )
                }
              >
                {t('Confirm import')} · {applied.toLocaleString(locale)}
              </Button>
            ),
            back('Review'),
          )}
        </>
      )}
      {run && (
        <>
          {run.receipt && (
            <div className="flex flex-wrap gap-2">
              {onView && (
                <Button type="button" onClick={() => onView(run)}>
                  {t('View records')}
                </Button>
              )}
              {run.receipt.counts.rejected > 0 && downloads(run)}
            </div>
          )}
          {step === 'Results' ? (
            <ImportResults run={run} fields={fields} />
          ) : (
            <ImportProgress run={run} />
          )}
          <div className="flex flex-wrap gap-2">
            {adapter.status && (
              <Button
                type="button"
                variant="outline"
                onClick={() => op.refresh()}
              >
                {t('Refresh status')}
              </Button>
            )}
            {adapter.command && run.canResume && (
              <Button
                type="button"
                onClick={() =>
                  op.submit((ctx) => adapter.command!(run.id, 'resume', ctx))
                }
              >
                {t('Resume')}
              </Button>
            )}
            {adapter.command && run.canStop && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  op.submit((ctx) => adapter.command!(run.id, 'stop', ctx))
                }
              >
                {t('Request stop')}
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}
