'use client';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { FileDropzone } from './controls';
import { useImportSession } from './import-session';
import type { DialogOptions } from './import-session';
import { ColumnMapper } from './mapping';
import {
  availableFields,
  checkMapping,
  importFileProblem,
  suggestColumns,
  type Mapping,
  type Sample,
  type Draft,
  type Preview,
  type Run,
} from './model';
import { Totals } from './progress';
import type { ImportStep, ImportWizardProps } from './wizard';

export function useImportControls(
  props: ImportWizardProps & {
    dialog?: DialogOptions & {
      open: boolean;
      setOpen: (open: boolean) => void;
    };
  },
) {
  const sessionState = useImportSession(props);

  const {
    t,
    locale,
    stage,
    set,
    file,
    preview,
    run,
    busy,
    unknown,
    stale,
    sourceError,
    reportSourceError,
    continueButton,
    totals,
    applied,
    resetMapping,
    replaceFile,
    locked,
    generation,
    active,
    fields,
    adapter,
    templates,
    renderFile,
    renderColumns,
    onDownload,
    onDownloadCorrections,
  } = sessionState;

  function sourceControl() {
    function select(next: File | undefined) {
      if (active.current !== generation) {
        return;
      }

      const problem = next && importFileProblem(next, adapter);
      reportSourceError(problem ?? '');

      if (problem || next === file) {
        return;
      }

      active.current = null;
      replaceFile(next);
    }

    const defaults = (
      <FileDropzone
        files={file ? [file] : []}
        accept={adapter.accept}
        maxBytes={adapter.maxBytes}
        maxRows={adapter.maxRows}
        busy={busy}
        onChange={(list) => select(list[0])}
      />
    );

    const custom = renderFile?.(
      {
        file,
        busy: locked,
        accept: adapter.accept ?? ['.csv'],
        maxBytes: adapter.maxBytes ?? 2_000_000,
        maxRows: adapter.maxRows,
        choose: select,
      },
      defaults,
    );

    return (
      <div data-slot="import-file" className="space-y-2">
        {custom === undefined ? defaults : custom}
        {sourceError && (
          <p role="alert" className="text-destructive">
            {t(sourceError)}
          </p>
        )}
      </div>
    );
  }

  function columnControl(sample: Sample, draft: Draft) {
    const allowed = Object.fromEntries(availableFields(fields));

    function setMapping(mapping: Mapping) {
      if (
        active.current !== generation ||
        mapping.length !== sample.columns.length
      ) {
        return;
      }

      const copy = [...mapping];

      if (
        copy.some(
          (id, i) =>
            id !== draft.mapping[i] &&
            id !== null &&
            (typeof id !== 'string' ||
              (id !== '' && !Object.hasOwn(allowed, id))),
        )
      ) {
        return;
      }

      if (copy.every((id, i) => draft.mapping[i] === id)) {
        return;
      }

      active.current = null;
      resetMapping({ ...draft, mapping: copy, values: {} });
    }

    const defaults = (
      <ColumnMapper
        columns={sample.columns}
        fields={fields}
        value={draft.mapping}
        suggestions={sample.suggestions}
        templates={templates ?? []}
        onResolved={() => continueButton.current?.focus()}
        onChange={setMapping}
      />
    );

    const custom = renderColumns?.(
      {
        columns: sample.columns,
        fields: allowed,
        mapping: draft.mapping,
        suggestions:
          sample.suggestions ?? suggestColumns(sample.columns, fields),
        busy: locked,
        check: checkMapping(draft.mapping, fields),
        setMapping,
      },
      defaults,
    );

    return (
      <div data-slot="import-columns">
        {custom === undefined ? defaults : custom}
      </div>
    );
  }

  const back = (to: ImportStep) => (
    <Button type="button" variant="outline" onClick={() => set(to)}>
      {t('Back to')} {t(to)}
    </Button>
  );

  const actions = (primary: ReactNode, other?: ReactNode) => (
    <div className="bg-background sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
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
        <p key={i} className="text-muted-foreground text-xs wrap-anywhere">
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
    if (unknown) {
      return 'Checking request…';
    }

    if (run) {
      return 'Updating status…';
    }

    if (stage === 'File') {
      return 'Reading file…';
    }

    return stage === 'Confirm' && !stale
      ? 'Starting import…'
      : 'Checking records…';
  }

  const confirmTitle = applied
    ? [
        t('Import'),
        applied.toLocaleString(locale),
        t('of'),
        totals?.total.toLocaleString(locale),
        t(totals?.total === 1 ? 'record?' : 'records?'),
      ].join(' ')
    : t('No records will change');

  return {
    ...sessionState,
    sourceControl,
    columnControl,
    back,
    actions,
    summary,
    matches,
    downloads,
    progressLabel,
    confirmTitle,
  };
}
