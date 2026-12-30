'use client';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';

import { ImportConfirmation } from './import-confirm';
import { useImportControls } from './import-controls';
import { ColumnMapper } from './mapping';
import { MappingWorkspace } from './mapping-workspace';
import {
  availableFields,
  checkMapping,
  type ImportAdapter,
  type Fields,
  type Mapping,
  type Sample,
  type Draft,
  type Preview,
  type Run,
  type PreviewRow,
  type ValueGroup,
  type ValueMapping,
} from './model';
import type { Correction } from './review';
import { ReviewWorkspace } from './review-workspace';

export type ImportStep =
  | 'File'
  | 'Columns'
  | 'Values'
  | 'Review'
  | 'Confirm'
  | 'Progress'
  | 'Results';

export interface ImportReview {
  preview: Preview;
  draft: Readonly<Draft>;
  busy: boolean;
  dirty: boolean;
  decide: (row: PreviewRow, choice: string | null) => void;
  correct?: (row: PreviewRow, field: string, value: string) => void;
  recheck: () => void;
}

export interface ImportMapping {
  groups: ReadonlyArray<ValueGroup>;
  draft: Readonly<Draft>;
  busy: boolean;
  ready: boolean;
  setValues: (field: string, values: ValueMapping) => void;
  recheck: () => void;
}

export interface ImportSource {
  file: File | undefined;
  busy: boolean;
  accept: ReadonlyArray<string>;
  maxBytes: number;
  maxRows: number | undefined;
  choose: (file: File | undefined) => void;
}

export interface ImportColumns {
  columns: Sample['columns'];
  fields: Fields;
  mapping: Mapping;
  suggestions: Mapping;
  busy: boolean;
  check: ReturnType<typeof checkMapping>;
  setMapping: (mapping: Mapping) => void;
}

export interface ImportRequest {
  scope: string;
  requestId: string;
}

export interface ImportWizardProps {
  fields: Fields;
  adapter: ImportAdapter;
  className?: string;
  initialRun?: Run;
  /** Restore a pending start or command on mount, only in the original scope. */
  initialRequest?: ImportRequest;
  /** Persist the key before sending. Clear it only on a known outcome. */
  onPendingRequest?: (scope: string, requestId: string | null) => void;
  pollMs?: number;
  onComplete?: (run: Run) => void;
  onRunChange?: (run: Run) => void;
  onStepChange?: (step: ImportStep) => void;
  templates?: ComponentProps<typeof ColumnMapper>['templates'];
  /** Replace or wrap FileDropzone. The wizard still owns the read and discard actions. */
  renderFile?: (source: ImportSource, dropzone: ReactNode) => ReactNode;
  /** Replace or wrap the positional mapper. Continue still requires a complete mapping. */
  renderColumns?: (columns: ImportColumns, controls: ReactNode) => ReactNode;
  /** Replace the source value mappers. Return undefined for the default controls. */
  renderMapping?: (mapping: ImportMapping, controls: ReactNode) => ReactNode;
  renderReview?: (preview: Preview, draft: Draft) => ReactNode;
  /** Replaces the review panels. Return undefined for the built-in panels. */
  renderReviewBody?: (review: ImportReview, panels: ReactNode) => ReactNode;
  onCancel?: () => void;
  onView?: (run: Run) => void;
  onDownload?: (source: Preview | Run) => void;
  renderEditor?: (p: Correction) => ReactNode;
  renderChanges?: (row: PreviewRow) => ReactNode;
  renderTable?: (rows: ReadonlyArray<PreviewRow>) => ReactNode;
  renderLayout?: (step: ImportStep, content: ReactNode) => ReactNode;
  fileHelp?: ReactNode;
  sampleFile?: () => File;
  destination?: string;
  onDownloadCorrections?: (source: Preview | Run) => void;
  requireMapping?: boolean;
  readOnlyReview?: boolean;
}

export function ImportWizard(props: ImportWizardProps) {
  return (
    <Session
      key={JSON.stringify([props.adapter.scope, props.initialRun?.id])}
      {...props}
    />
  );
}

import type { DialogOptions } from './import-session';

function Session(
  props: ImportWizardProps & {
    dialog?: DialogOptions & {
      open: boolean;
      setOpen: (open: boolean) => void;
    };
  },
) {
  const sessionState = useImportControls(props);

  const {
    t,
    locale,
    open,
    stage,
    set,
    file,
    choose,
    sample,
    groups,
    draft,
    preview,
    dirty,

    op,
    run,
    busy,
    error,
    unknown,
    step,
    sourceStep,
    phases,
    phase,
    stale,

    notice,
    announce,
    panel,
    selectPanel,

    continueButton,
    totals,

    heading,
    restart,
    validate,
    afterMapping,
    begin,
    change,
    discard,
    setDiscard,
    toggle,
    resetMapping,
    replaceFile,
    locked,
    dialog,
    fields,
    adapter,
    className,
    renderMapping,
    renderReview,
    renderReviewBody,

    onCancel,
    renderEditor,
    renderTable,
    renderChanges,
    renderLayout,
    fileHelp,
    sampleFile,
    destination,
    readOnlyReview,
    sourceControl,
    columnControl,
    back,
    actions,

    downloads,
    progressLabel,
    confirmTitle,
  } = sessionState;

  const content = open && (
    <section
      data-slot="import-wizard"
      className={
        '@container min-w-0 space-y-4 text-sm [&_button]:scroll-my-24 [&_input]:scroll-my-24 ' +
        (className ?? '')
      }
    >
      {!run && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-[13px]">
          {file && step !== 'File' && (
            <span
              className="max-w-[50%] min-w-0 truncate font-medium"
              title={file.name}
            >
              {file.name}
              {totals && step !== 'Columns' && step !== 'Values'
                ? ' · ' +
                  totals.total.toLocaleString(locale) +
                  ' ' +
                  t(totals.total === 1 ? 'row' : 'rows')
                : ''}
            </span>
          )}
          <ol className="text-muted-foreground flex flex-wrap gap-2">
            {phases.map((name, i) => {
              const current = name === phase,
                done = i < phases.indexOf(phase);

              const past = done
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'bg-muted';

              return (
                <li
                  key={name}
                  aria-current={current ? 'step' : undefined}
                  className={
                    (current
                      ? 'text-foreground flex font-semibold'
                      : 'hidden @lg:flex') + ' items-center gap-1.5'
                  }
                >
                  {i > 0 && (
                    <span className="bg-border mx-1 hidden h-px w-5 @lg:block" />
                  )}
                  <span
                    className={
                      'grid size-5 place-items-center rounded-full text-xs ' +
                      (current ? 'bg-primary text-primary-foreground' : past)
                    }
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  {t(name)}
                </li>
              );
            })}
          </ol>
        </div>
      )}
      <h3
        tabIndex={-1}
        ref={heading}
        className="scroll-mt-20 text-2xl font-semibold tracking-tight outline-none"
      >
        {step === 'Confirm' && totals
          ? confirmTitle
          : t(
              {
                File: unknown ? 'Check request' : 'Choose a source file',
                Columns: 'Match your columns',
                Values: 'Match source values',
                Review: 'Review proposed changes',
                Confirm: 'Confirm import',
                Progress: 'Import status',
                Results: 'Import receipt',
              }[step],
            )}
      </h3>
      <fieldset disabled={busy || !!unknown} className="min-w-0 space-y-4">
        {step === 'File' && !unknown && (
          <>
            {sourceControl()}
            {availableFields(fields).some(
              ([, f]) => f.required && f.default === undefined,
            ) && (
              <p className="text-muted-foreground text-sm">
                {t('Required fields')} ·{' '}
                {availableFields(fields)
                  .filter(([, f]) => f.required && f.default === undefined)
                  .map(([, f]) => f.label)
                  .join(', ')}
              </p>
            )}
            {(fileHelp || (sampleFile && !file)) && (
              <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg p-3">
                {sampleFile && !file && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const next = sampleFile();
                      restart();
                      choose(next);
                      begin(next);
                    }}
                  >
                    {t('Use sample data')}
                  </Button>
                )}
                {fileHelp}
              </div>
            )}
            {actions(
              <Button type="button" disabled={!file} onClick={() => begin()}>
                {adapter.sample ? t('Read columns') : t('Check file')}
              </Button>,
              <span className="text-muted-foreground text-xs">
                {t('No records will be written until you confirm.')}
              </span>,
            )}
          </>
        )}
        {step === 'Columns' && sample && draft && (
          <>
            {columnControl(sample, draft)}
            {actions(
              <Button
                type="button"
                ref={continueButton}
                disabled={
                  locked ||
                  draft.mapping.length !== sample.columns.length ||
                  !checkMapping(draft.mapping, fields).valid
                }
                onClick={() =>
                  groups.length ? set('Values') : afterMapping(draft)
                }
              >
                {t('Continue')}
              </Button>,
              back('File'),
            )}
          </>
        )}
        {step === 'Values' && draft && (
          <MappingWorkspace
            draft={draft}
            groups={groups}
            busy={busy || !!unknown || !!discard}
            renderMapping={renderMapping}
            resetMapping={resetMapping}
            validate={validate}
            actions={(primary) =>
              actions(primary, back(sample ? 'Columns' : 'File'))
            }
          />
        )}
        {step === 'Review' && draft && preview && (
          <ReviewWorkspace
            busy={busy || !!unknown}
            fields={fields}
            draft={draft}
            preview={preview}
            dirty={dirty}
            destination={destination}
            notice={notice}
            announce={announce}
            panel={panel}
            selectPanel={selectPanel}
            change={change}
            validate={validate}
            onConfirm={() => set('Confirm')}
            readOnlyReview={readOnlyReview}
            renderReview={renderReview}
            renderReviewBody={renderReviewBody}
            renderEditor={renderEditor}
            renderChanges={renderChanges}
            renderTable={renderTable}
            previous={back(groups.length ? 'Values' : sourceStep)}
            downloads={downloads(preview)}
          />
        )}
        <ImportConfirmation session={sessionState} />
      </fieldset>
      {busy && (
        <div role="status">
          {t(progressLabel())}{' '}
          {stage !== 'Confirm' && !run && !unknown && (
            <Button type="button" variant="ghost" onClick={op.cancel}>
              {t('Cancel check')}
            </Button>
          )}
        </div>
      )}
      {error && !(stale && step === 'Confirm') && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {unknown && (
        <p className="wrap-anywhere">
          {!error &&
            t(
              'Outcome unknown. Check the original request before trying again.',
            )}{' '}
          {unknown}{' '}
          {adapter.lookup && (
            <Button type="button" disabled={busy} onClick={op.recover}>
              {t('Check request')}
            </Button>
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {!unknown &&
          !busy &&
          step !== 'File' &&
          (!run || ['completed', 'failed', 'stopped'].includes(run.status)) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => replaceFile()}
            >
              {t('Start over')}
            </Button>
          )}
        {(onCancel || dialog) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (dialog) {
                toggle(false);
              }

              onCancel?.();
            }}
          >
            {t(
              run || unknown || (stage === 'Confirm' && busy)
                ? 'Close'
                : 'Cancel',
            )}
          </Button>
        )}
      </div>
      {discard && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDiscard(undefined);
            }
          }}
        >
          <DialogContent>
            <DialogTitle>{t('Discard draft changes?')}</DialogTitle>
            <DialogDescription>{discard.message}</DialogDescription>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDiscard(undefined)}
              >
                {t('Keep editing')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  discard.apply();
                  setDiscard(undefined);
                }}
              >
                {t('Discard changes')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );

  const screen = open && renderLayout ? renderLayout(step, content) : content;

  if (!dialog) {
    return screen;
  }

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger
        render={dialog.trigger ?? <Button type="button">{dialog.title}</Button>}
      />
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-3xl">
        <DialogTitle>{dialog.title}</DialogTitle>
        <DialogDescription>
          {t('Closing this window does not stop a submitted job.')}
        </DialogDescription>
        {screen}
      </DialogContent>
    </Dialog>
  );
}

export function ImportDialog({
  title,
  trigger,
  ...props
}: ImportWizardProps & DialogOptions) {
  const [open, setOpen] = useState(false);

  return (
    <Session
      key={JSON.stringify([props.adapter.scope, props.initialRun?.id])}
      {...props}
      dialog={{ title, trigger, open, setOpen }}
    />
  );
}
