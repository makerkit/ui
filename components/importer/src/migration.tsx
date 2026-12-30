'use client';
import { useId, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { FileDropzone, useLabels } from './controls';
import { reconciles, approvable, type Preview, type Run } from './model';
import { ImportProgress } from './progress';

export interface MigrationStep {
  id: string;
  label: string;
  dependsOn?: ReadonlyArray<string>;
  file?: File;
  stagedName?: string;
  preview?: Preview;
  run?: Run;
  blocked?: string;
}
export function migrationReady(steps: ReadonlyArray<MigrationStep>) {
  const ready = new Set<string>();

  return (
    !!steps.length &&
    steps.every((s) => {
      if (
        !s.id ||
        s.blocked ||
        ready.has(s.id) ||
        !s.preview ||
        !approvable(s.preview) ||
        !(s.file || s.stagedName) ||
        s.dependsOn?.some((id) => !ready.has(id))
      ) {
        return false;
      }

      ready.add(s.id);
      return true;
    })
  );
}
export function MigrationWizard({
  steps,
  run,
  busy = false,
  onFile,
  onPreview,
  onConfirm,
  onResume,
  onStop,
  renderStep,
}: {
  steps: ReadonlyArray<MigrationStep>;
  run?: Run | undefined;
  busy?: boolean;
  onFile: (id: string, file: File | undefined) => void;
  onPreview: () => void;
  onConfirm: (tokens: ReadonlyArray<string>) => void;
  onResume?: (() => void) | undefined;
  onStop?: (() => void) | undefined;
  renderStep?: (step: MigrationStep) => ReactNode;
}) {
  const t = useLabels();
  const prefix = useId();

  const counts = steps.flatMap((step) =>
    step.preview ? [step.preview.counts] : [],
  );

  const total = counts.reduce((n, c) => n + c.total, 0);
  const rejected = counts.reduce((n, c) => n + c.rejected, 0);
  const ready = counts.reduce((n, c) => n + c.created + c.updated, 0);
  const next = steps.find((s) => s.run?.status !== 'completed');
  const checked = counts.length === steps.length && steps.length > 0;

  return (
    <fieldset disabled={busy} className="@container min-w-0 space-y-4 text-sm">
      <div role="status" className="space-y-1">
        {!run && checked && (
          <h3 className="text-lg font-semibold tabular-nums">
            {ready} {t('of')} {total} {t('rows to write')} · {rejected}{' '}
            {t('excluded')}
            {total > ready + rejected && (
              <>
                {' '}
                · {total - ready - rejected} {t('other rows')}
              </>
            )}
          </h3>
        )}
        {busy && <p>{t('Checking files and dependencies…')}</p>}
        <p className="text-muted-foreground">
          {t(
            'Files run in dependency order. Stopping leaves committed work in place.',
          )}
        </p>
      </div>
      <ol className="divide-y rounded-xl border px-4">
        {steps.map((s, i) => {
          const c = s.run?.receipt?.counts ?? s.preview?.counts;

          return (
            <li
              key={s.id}
              tabIndex={-1}
              id={prefix + '-' + s.id}
              className="focus-visible:ring-ring grid min-w-0 scroll-mt-20 gap-x-4 gap-y-1 py-3 focus-visible:ring-2 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
            >
              <div>
                <strong className="font-semibold">
                  {i + 1}. {s.label}
                </strong>
                {s.dependsOn?.length ? (
                  <p className="text-muted-foreground text-xs">
                    {t('Requires')} ·{' '}
                    {s.dependsOn.map((id) => (
                      <button
                        className="me-2 py-1 underline underline-offset-2"
                        key={id}
                        type="button"
                        onClick={() =>
                          document.getElementById(prefix + '-' + id)?.focus()
                        }
                      >
                        {steps.find((step) => step.id === id)?.label ?? id}
                      </button>
                    ))}
                  </p>
                ) : null}
                {s.blocked && (
                  <p className="text-muted-foreground text-xs">{s.blocked}</p>
                )}
              </div>
              <div className="min-w-0 space-y-1">
                {!run && !s.stagedName ? (
                  <FileDropzone
                    compact
                    label={s.label}
                    busy={busy}
                    files={s.file ? [s.file] : []}
                    onChange={(files) => onFile(s.id, files[0])}
                  />
                ) : (
                  <span className="wrap-anywhere">
                    {s.stagedName ?? s.file?.name}
                  </span>
                )}
                {s.run && (
                  <p className="font-medium">
                    {t(
                      s.run.status === 'completed' ? 'Committed' : s.run.status,
                    )}{' '}
                    {s.run.message}
                  </p>
                )}
                {c && (
                  <p className="text-xs tabular-nums">
                    {c.created} {t('new')} · {c.updated} {t('updates')} ·{' '}
                    <span
                      className={
                        c.rejected ? 'text-destructive font-medium' : ''
                      }
                    >
                      {c.rejected} {t('excluded')}
                    </span>
                    {!!c.pending && (
                      <>
                        {' '}
                        · {c.pending} {t('pending')}
                      </>
                    )}
                  </p>
                )}
                {renderStep?.(s)}
              </div>
            </li>
          );
        })}
      </ol>
      {run ? (
        <>
          <ImportProgress run={run} />
          {run.receipt?.reconciled &&
            reconciles(run.receipt.counts) &&
            !run.receipt.counts.pending &&
            run.status === 'completed' && <p>{t('Migration reconciled')}</p>}
          {next && run.canResume && (
            <p>
              {t('Resume from')} · {next.label}
            </p>
          )}
          {run.canResume && onResume && (
            <Button type="button" onClick={onResume}>
              {t('Resume migration')}
            </Button>
          )}
          {run.canStop && onStop && (
            <Button type="button" variant="outline" onClick={onStop}>
              {t('Request stop')}
            </Button>
          )}
        </>
      ) : (
        <div className="bg-background sticky bottom-0 flex flex-wrap gap-2 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={steps.some((s) => !s.file && !s.stagedName)}
            onClick={onPreview}
          >
            {t('Check all files')}
          </Button>
          {checked && !ready && (
            <p role="status">
              {t(
                'There are no new or updated rows. Review the files before continuing.',
              )}
            </p>
          )}
          <Button
            type="button"
            disabled={!ready || !migrationReady(steps)}
            onClick={() => onConfirm(steps.map((s) => s.preview!.token))}
          >
            {t('Confirm migration')}
          </Button>
        </div>
      )}
    </fieldset>
  );
}
