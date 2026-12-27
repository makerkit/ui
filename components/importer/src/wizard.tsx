'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';

import { FileDropzone, Check, useLabels } from './controls';
import { ColumnMapper, ValueMapper } from './mapping';
import {
  approvable,
  estimatedCounts,
  availableFields,
  checkMapping,
  matchOption,
  mappedValue,
  suggestColumns,
  type ImportAdapter,
  type Fields,
  type Sample,
  type Draft,
  type Preview,
  type Run,
  type PreviewRow,
  type ValueGroup,
} from './model';
import { useOperation } from './operation';
import { ImportProgress, ImportResults, Totals } from './progress';
import {
  ValidationReview,
  ImportPreview,
  DuplicateResolver,
  type Correction,
} from './review';
export type ImportStep =
  | 'File'
  | 'Columns'
  | 'Values'
  | 'Review'
  | 'Confirm'
  | 'Progress'
  | 'Results';
export interface ImportWizardProps {
  fields: Fields;
  adapter: ImportAdapter;
  initialRun?: Run;
  pollMs?: number;
  onComplete?: (run: Run) => void;
  onRunChange?: (run: Run) => void;
  onStepChange?: (step: ImportStep) => void;
  renderReview?: (preview: Preview, draft: Draft) => ReactNode;
  onCancel?: () => void;
  onView?: (run: Run) => void;
  onDownload?: (source: Preview | Run) => void;
  renderEditor?: (p: Correction) => ReactNode;
  renderChanges?: (row: PreviewRow) => ReactNode;
  renderTable?: (rows: readonly PreviewRow[]) => ReactNode;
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
function Session({
  fields,
  adapter,
  initialRun,
  pollMs = 2500,
  onComplete,
  onRunChange,
  onStepChange,
  renderReview,
  onView,
  onDownload,
  onCancel,
  renderEditor,
  renderTable,
  renderChanges,
  renderLayout,
  fileHelp,
  sampleFile,
  destination,
  onDownloadCorrections,
  requireMapping,
  readOnlyReview,
}: ImportWizardProps) {
  const t = useLabels();
  const [stage, set] = useState<ImportStep>('File'),
    [file, choose] = useState<File>(),
    [sample, setSample] = useState<Sample>(),
    [groups, setGroups] = useState<readonly ValueGroup[]>([]);
  const [draft, edit] = useState<Draft>(),
    [preview, show] = useState<Preview>(),
    [dirty, invalidate] = useState(false),
    [ok, agree] = useState(false);
  const op = useOperation<Run>(
    adapter,
    initialRun,
    (r) =>
      ['queued', 'validating', 'processing', 'preparing'].includes(r.status),
    pollMs,
  );
  const { run, busy, error, unknown } = op;
  const runStep =
    run?.status === 'completed' && run.receipt ? 'Results' : 'Progress';
  const step = run ? runStep : stage;
  const sourceStep = sample ? 'Columns' : 'File';
  const phases =
    adapter.sample || adapter.distinct
      ? ['File', 'Match', 'Review', 'Confirm']
      : ['File', 'Review', 'Confirm'];
  const phase = step === 'Columns' || step === 'Values' ? 'Match' : step;
  const [stale, setStale] = useState(false);
  const [notice, announce] = useState('');
  const [panel, selectPanel] = useState<ReviewPanel>('Decisions');
  const alert = useRef<HTMLParagraphElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (stale) alert.current?.focus();
  }, [stale]);
  const totals = preview?.counts;
  const applied = totals ? totals.created + totals.updated : 0;
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  const reported = useRef<Run | undefined>(undefined);
  const notified = useRef('');
  useEffect(() => {
    if (previous.current !== step) {
      previous.current = step;
      heading.current?.focus();
      onStepChange?.(step);
    }
    if (run && run !== reported.current) {
      reported.current = run;
      onRunChange?.(run);
    }
    if (run?.status === 'completed' && notified.current !== run.id) {
      notified.current = run.id;
      onComplete?.(run);
    }
  }, [step, run, onComplete, onStepChange, onRunChange]);
  function restart() {
    op.reset();
    setStale(false);
    announce('');
    choose(undefined);
    setSample(undefined);
    notified.current = '';
    edit(undefined);
    show(undefined);
    setGroups([]);
    agree(false);
    invalidate(false);
    set('File');
  }
  function checked(p: Preview) {
    setStale(false);
    const decisions = { ...draft?.decisions };
    const refreshed = new Map(p.rows.map((row) => [row.id, row]));
    let lost = 0;
    for (const [id, choice] of Object.entries(decisions)) {
      const row = refreshed.get(id);
      if (
        !row?.match ||
        row.action === 'review' ||
        row.match.basis !== draft?.decisionBases?.[id] ||
        !row.match.choices.some((o) => !o.restricted && o.id === choice)
      ) {
        delete decisions[id];
        lost++;
      }
    }
    edit((current) => (current ? { ...current, decisions } : current));
    announce(
      lost
        ? lost +
            ' ' +
            t(
              lost === 1
                ? 'decision changed. Review the latest match.'
                : 'decisions changed. Review the latest matches.',
            )
        : '',
    );
    if (p.rows.some((r) => r.action === 'review')) selectPanel('Decisions');
    else if (p.rows.some((r) => r.issues?.length)) selectPanel('Corrections');
    else selectPanel(p.rows.some((r) => r.match) ? 'Decisions' : 'All rows');
    if (stage === 'Review')
      requestAnimationFrame(() => heading.current?.focus());
    show(p);
    agree(false);
    invalidate(false);
    set('Review');
  }
  function validate(next: Draft) {
    // A failed refresh must leave the previous result ineligible for approval.
    invalidate(true);
    agree(false);
    void op.perform((ctx) => adapter.preview(next, ctx), checked);
  }
  function afterMapping(next: Draft) {
    if (!adapter.distinct) return validate(next);
    void op.perform(
      async (ctx) => {
        const values = await adapter.distinct!(next, ctx);
        if (!values.length)
          return {
            preview: await adapter.preview(next, {
              ...ctx,
              requestId: adapter.requestId(),
            }),
          };
        return { groups: values };
      },
      (result) => {
        if (result.preview) {
          setGroups([]);
          checked(result.preview);
          return;
        }
        const list = result.groups!;
        setGroups(list);
        edit({
          ...next,
          values: Object.fromEntries(
            list.map((g) => [
              g.field,
              Object.fromEntries(
                g.values.map((v) => [
                  v.source,
                  v.suggestion ?? matchOption(v.source, g.options),
                ]),
              ),
            ]),
          ),
        });
        set('Values');
      },
    );
  }
  function begin(input = file) {
    if (!input) return;
    const file = input;
    if (draft?.file === file && sample) {
      set('Columns');
      return;
    }

    const base: Draft = {
      file,
      mapping: [],
      values: {},
      decisions: {},
      corrections: {},
    };
    if (!adapter.sample) {
      edit(base);
      afterMapping(base);
      return;
    }
    void op.perform(
      (ctx) => adapter.sample!(file, ctx),
      (data) => {
        const mapping =
          data.suggestions ?? suggestColumns(data.columns, fields);
        if (mapping.length !== data.columns.length)
          throw Error('Invalid mapping');
        const next = {
          ...base,
          mapping,
          ...(data.reference ? { reference: data.reference } : {}),
        };
        edit(next);
        setSample(data);
        if (
          requireMapping ||
          !checkMapping(mapping, fields).valid ||
          mapping.includes(null)
        )
          set('Columns');
        else afterMapping(next);
      },
    );
  }
  function change(next: Draft) {
    edit(next);
    invalidate(true);
    agree(false);
  }
  const [discard, setDiscard] = useState<{
    message: string;
    apply: () => void;
  }>();
  function resetMapping(next: Draft) {
    const apply = () => {
      if (next.mapping !== draft?.mapping) setGroups([]);
      change({ ...next, corrections: {}, decisions: {}, decisionBases: {} });
    };
    if (
      draft &&
      (Object.keys(draft.corrections).length ||
        Object.keys(draft.decisions).length)
    ) {
      setDiscard({
        message: t('Changing this mapping clears corrections and decisions.'),
        apply,
      });
    } else apply();
  }
  function replaceFile(next?: File) {
    const apply = () => {
      restart();
      choose(next);
    };
    if (
      !run &&
      draft &&
      (sample || preview || Object.keys(draft.values).length)
    )
      setDiscard({
        message: t(
          'This removes the current file, mappings and draft changes.',
        ),
        apply,
      });
    else apply();
  }
  const ready = groups.every((g) =>
    g.values.every((v) => {
      const id = mappedValue(draft?.values[g.field], v.source);
      return id === null
        ? g.allowIgnore
        : !!id && g.options.some((o) => o.id === id && !o.restricted);
    }),
  );
  const back = (to: ImportStep) => (
    <Button type="button" variant="outline" onClick={() => set(to)}>
      {t('Back to')} {t(to)}
    </Button>
  );
  const actions = (primary: ReactNode, other?: ReactNode) => (
    <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap gap-2">{other}</div>
      <div className="max-sm:flex-1 max-sm:[&>button]:min-h-10 max-sm:[&>button]:w-full">
        {primary}
      </div>
    </div>
  );
  const summary = preview && (
    <>
      <Totals planned counts={preview.counts} />
      {preview.notes?.map((n, i) => (
        <p key={i} className="text-xs wrap-anywhere text-muted-foreground">
          {n}
        </p>
      ))}
    </>
  );
  const matches = preview?.rows.filter((r) => r.match) ?? [];
  const downloads = (source: Preview | Run) => (
    <>
      {onDownload && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onDownload(source)}
        >
          {t(
            onDownloadCorrections
              ? 'Original rejected rows'
              : 'Download rejected rows',
          )}
        </Button>
      )}
      {onDownloadCorrections &&
        ('token' in source ? source.rows : source.receipt?.rows)?.some(
          (row) =>
            row.action === 'rejected' &&
            row.corrected &&
            Object.entries(row.corrected).some(
              ([key, value]) => value !== row.original?.[key],
            ),
        ) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onDownloadCorrections(source)}
          >
            {t('Download with corrections')}
          </Button>
        )}
    </>
  );
  function progressLabel() {
    if (unknown) return 'Checking request…';
    if (run) return 'Updating status…';
    if (stage === 'File') return 'Reading file…';
    return stage === 'Confirm' && !stale
      ? 'Starting import…'
      : 'Checking records…';
  }
  const confirmTitle = applied
    ? [
        t('Import'),
        applied.toLocaleString(),
        t('of'),
        totals?.total.toLocaleString(),
        t(totals?.total === 1 ? 'record?' : 'records?'),
      ].join(' ')
    : t('No records will change');
  const content = (
    <section className="@container min-w-0 space-y-4 text-sm [&_button]:scroll-my-24 [&_input]:scroll-my-24">
      {!run && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-[13px]">
          {file && step !== 'File' && (
            <span
              className="min-w-0 max-w-[50%] truncate font-medium"
              title={file.name}
            >
              {file.name}
              {totals && step !== 'Columns' && step !== 'Values'
                ? ' · ' +
                  totals.total.toLocaleString() +
                  ' ' +
                  t(totals.total === 1 ? 'row' : 'rows')
                : ''}
            </span>
          )}
          <ol className="flex flex-wrap gap-2 text-muted-foreground">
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
                      ? 'flex font-semibold text-foreground'
                      : 'hidden @lg:flex') + ' items-center gap-1.5'
                  }
                >
                  {i > 0 && (
                    <span className="mx-1 hidden h-px w-5 bg-border @lg:block" />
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
                File: 'Choose a source file',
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
        {step === 'File' && (
          <>
            <FileDropzone
              files={file ? [file] : []}
              accept={adapter.accept}
              maxBytes={adapter.maxBytes}
              maxRows={adapter.maxRows}
              busy={busy}
              onChange={(list) => replaceFile(list[0])}
            />
            {availableFields(fields).some(
              ([, f]) => f.required && f.default === undefined,
            ) && (
              <p className="text-sm text-muted-foreground">
                {t('Required fields')} ·{' '}
                {availableFields(fields)
                  .filter(([, f]) => f.required && f.default === undefined)
                  .map(([, f]) => f.label)
                  .join(', ')}
              </p>
            )}
            {(fileHelp || (sampleFile && !file)) && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-3">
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
              <span className="text-xs text-muted-foreground">
                {t('No records will be written until you confirm.')}
              </span>,
            )}
          </>
        )}
        {step === 'Columns' && sample && draft && (
          <>
            <ColumnMapper
              columns={sample.columns}
              fields={fields}
              value={draft.mapping}
              suggestions={sample.suggestions}
              onResolved={() => continueButton.current?.focus()}
              onChange={(mapping) =>
                resetMapping({ ...draft, mapping, values: {} })
              }
            />
            {actions(
              <Button
                type="button"
                ref={continueButton}
                disabled={!checkMapping(draft.mapping, fields).valid}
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
          <>
            {groups.map((g) => (
              <div key={g.field} className="space-y-2">
                <strong>{g.label}</strong>
                <ValueMapper
                  values={g.values}
                  options={g.options}
                  value={draft.values[g.field] ?? {}}
                  allowIgnore={g.allowIgnore}
                  onChange={(v) =>
                    resetMapping({
                      ...draft,
                      values: { ...draft.values, [g.field]: v },
                    })
                  }
                />
              </div>
            ))}
            {!ready && (
              <p role="status" className="text-sm text-muted-foreground">
                {t(
                  'Choose a destination for each unmatched value to continue.',
                )}
              </p>
            )}
            {actions(
              <Button
                type="button"
                disabled={!ready}
                onClick={() => validate(draft)}
              >
                {t('Check records')}
              </Button>,
              back(sample ? 'Columns' : 'File'),
            )}
          </>
        )}
        {step === 'Review' && draft && preview && (
          <ReviewWorkspace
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
            renderEditor={renderEditor}
            renderChanges={renderChanges}
            renderTable={renderTable}
            previous={back(groups.length ? 'Values' : sourceStep)}
            downloads={downloads(preview)}
          />
        )}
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
                className="font-medium text-destructive"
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
                  {t('Confirm import')} · {applied.toLocaleString()}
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
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {t(run ? 'Close' : 'Cancel')}
          </Button>
        )}
      </div>
      {discard && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setDiscard(undefined);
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
  return renderLayout ? renderLayout(step, content) : content;
}
export function ImportDialog({
  title,
  ...props
}: ImportWizardProps & { title: string }) {
  const [open, set] = useState(false),
    t = useLabels();
  return (
    <Dialog open={open} onOpenChange={set}>
      <Button type="button" onClick={() => set(true)}>
        {title}
      </Button>
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-3xl">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {t('Closing this window does not stop a submitted job.')}
        </DialogDescription>
        <ImportWizard
          {...props}
          onCancel={() => {
            set(false);
            props.onCancel?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

type ReviewPanel = 'Decisions' | 'Corrections' | 'All rows';
interface ReviewProps {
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
  renderEditor: ImportWizardProps['renderEditor'];
  renderChanges: ImportWizardProps['renderChanges'];
  renderTable: ImportWizardProps['renderTable'];
  previous: ReactNode;
  downloads: ReactNode;
}
function ReviewWorkspace({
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
  renderEditor,
  renderChanges,
  renderTable,
  previous,
  downloads,
}: ReviewProps) {
  const t = useLabels();
  const applied = preview.counts.created + preview.counts.updated;
  const estimate = estimatedCounts(preview, draft.decisions);
  const matches = preview.rows.filter((r) => r.match);
  const undecided = matches.filter(
    (r) => r.action === 'review' && !draft.decisions[r.id],
  );
  const issueCount = preview.rows.filter((row) => row.issues?.length).length;
  const choiceArea = useRef<HTMLDivElement>(null);
  const [queue, setQueue] = useState(0);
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
    if (undecided.length)
      return (
        <Button type="button" onClick={goToDecision}>
          {t('Show next decision')} →
        </Button>
      );
    if (dirty)
      return (
        <Button type="button" onClick={() => validate(draft)}>
          {t('Revalidate')}
        </Button>
      );
    return (
      <Button type="button" disabled={!approvable(preview)} onClick={onConfirm}>
        {t('Review import')}
      </Button>
    );
  }
  const reviewAction = nextAction();
  const pendingLabel = dirty
    ? t('Changes pending')
    : applied + ' ' + t('to import');
  const instruction =
    preview.mode === 'atomic' && estimate?.rejected
      ? 'Correct all errors to continue.'
      : 'Check outstanding records or refresh this preview.';
  return (
    <>
      <div role="status" className="space-y-1 text-sm text-muted-foreground">
        {notice && <p className="font-medium text-foreground">{notice}</p>}
        {undecided.length > 0 && (
          <span>
            {undecided.length}{' '}
            {t(
              undecided.length === 1
                ? 'decision required.'
                : 'decisions required.',
            )}{' '}
          </span>
        )}
        {preview.mode === 'atomic' && estimate.rejected > 0 ? (
          <span className="font-medium text-destructive">
            {t('All rows must pass. Correct the errors before importing.')}
          </span>
        ) : (
          estimate.rejected > 0 && (
            <span>
              {estimate.rejected}{' '}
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
        <div ref={choiceArea} className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-x-4 border-b @lg:gap-x-6">
            {(['Decisions', 'Corrections', 'All rows'] as const).map((name) => {
              if (
                (name === 'Decisions' && !matches.length) ||
                (name === 'Corrections' && !issueCount)
              )
                return null;
              const count = {
                Decisions: undecided.length,
                Corrections: preview.rows.filter((r) => r.issues?.length)
                  .length,
                'All rows': preview.rows.length,
              }[name];
              return (
                <button
                  type="button"
                  key={name}
                  aria-pressed={panel === name}
                  onClick={() => selectPanel(name)}
                  className="flex min-h-11 items-center gap-1.5 border-b-2 border-transparent text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:text-foreground @lg:text-sm"
                >
                  {t(
                    name === 'All rows' && preview.rows.length < estimate.total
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
                    {count}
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
              onChange={(decisions) =>
                change({
                  ...draft,
                  decisions,
                  decisionBases: Object.fromEntries(
                    matches.flatMap((r) =>
                      r.match?.basis && decisions[r.id]
                        ? [[r.id, r.match.basis]]
                        : [],
                    ),
                  ),
                })
              }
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
                      const decisions = Object.fromEntries(
                        Object.entries(draft.decisions).filter(
                          ([id]) =>
                            draft.decisionBases?.[id] &&
                            draft.corrections[id] === corrections[id],
                        ),
                      );
                      if (
                        Object.keys(decisions).length !==
                        Object.keys(draft.decisions).length
                      )
                        announce(t('Review the affected matches again.'));
                      change({ ...draft, corrections, decisions });
                    }
              }
              renderEditor={renderEditor}
            />
          )}
          {panel === 'All rows' && (
            <>
              {dirty && (
                <p className="text-sm text-muted-foreground">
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
        </div>
        <aside className="min-w-0 space-y-3 rounded-xl border p-4 @3xl:sticky @3xl:top-20">
          <h4 className="text-[15px] font-semibold">
            {t(dirty ? 'Estimated changes' : 'Checked totals')}
          </h4>
          {destination && (
            <p className="text-sm wrap-anywhere text-muted-foreground">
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
                <dd className="font-medium">{n.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          {preview.notes?.map((n, i) => (
            <p className="text-xs wrap-anywhere text-muted-foreground" key={i}>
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
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-2 border-t bg-background py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] @3xl:hidden [&>button]:min-h-10 [&>button]:flex-1">
          <span className="text-xs text-muted-foreground">
            {undecided.length
              ? undecided.length +
                ' ' +
                t(undecided.length === 1 ? 'decision left' : 'decisions left')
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
