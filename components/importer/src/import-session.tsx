'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useLabels, useTransferLocale } from './controls';
import {
  reconcileDecisions,
  checkMapping,
  matchOption,
  suggestColumns,
  type Context,
  type Sample,
  type Draft,
  type Preview,
  type Run,
  type ValueGroup,
} from './model';
import { useOperation } from './operation';
import type { ReviewPanel } from './review-workspace';
import type { ImportStep, ImportWizardProps } from './wizard';
export type DialogOptions = {
  title: string;
  trigger?: import('react').ComponentProps<
    typeof import('@kit/ui/dialog').DialogTrigger
  >['render'];
};

export function useImportSession(
  props: ImportWizardProps & {
    dialog?: DialogOptions & {
      open: boolean;
      setOpen: (open: boolean) => void;
    };
  },
) {
  const {
    dialog,
    fields,
    adapter,
    className,
    initialRun,
    initialRequest,
    onPendingRequest,
    pollMs = 2500,
    onComplete,
    onRunChange,
    onStepChange,
    templates,
    renderFile,
    renderColumns,
    renderMapping,
    renderReview,
    renderReviewBody,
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
  } = props;

  const t = useLabels();

  const locale = useTransferLocale();

  const open = dialog?.open ?? true;

  const [stage, set] = useState<ImportStep>('File'),
    [file, choose] = useState<File>(),
    [sample, setSample] = useState<Sample>(),
    [groups, setGroups] = useState<ReadonlyArray<ValueGroup>>([]);

  const [draft, edit] = useState<Draft>(),
    [preview, show] = useState<Preview>(),
    [dirty, invalidate] = useState(false),
    [ok, agree] = useState(false);

  const op = useOperation<Run>(adapter, initialRun, {
    active: (r) =>
      ['queued', 'validating', 'processing', 'preparing'].includes(r.status),
    pollMs: open ? pollMs : 0,
    initialRequest:
      initialRequest?.scope === adapter.scope ? initialRequest.requestId : '',
    onPendingRequest: (id) => onPendingRequest?.(adapter.scope, id),
  });

  const { run, busy, error, unknown } = op;

  const runStep =
    run?.status === 'completed' && run.receipt ? 'Results' : 'Progress';

  const step = run ? runStep : stage;

  const sourceStep: 'Columns' | 'File' = sample ? 'Columns' : 'File';

  const phases =
    adapter.sample || adapter.distinct
      ? ['File', 'Match', 'Review', 'Confirm']
      : ['File', 'Review', 'Confirm'];

  const phase = step === 'Columns' || step === 'Values' ? 'Match' : step;

  const [stale, setStale] = useState(false);

  const [notice, announce] = useState('');

  const [sourceError, reportSourceError] = useState('');

  const [panel, selectPanel] = useState<ReviewPanel>('Decisions');

  const alert = useRef<HTMLParagraphElement>(null);

  const continueButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (stale) {
      alert.current?.focus();
    }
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
    reportSourceError('');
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

  function checked(p: Preview, submitted: Draft) {
    setStale(false);
    const kept = reconcileDecisions(submitted, p);

    const lost =
      Object.keys(submitted.decisions).length -
      Object.keys(kept.decisions).length;

    edit({ ...submitted, ...kept });

    announce(
      lost
        ? lost.toLocaleString(locale) +
            ' ' +
            t(
              lost === 1
                ? 'decision changed. Review the latest match.'
                : 'decisions changed. Review the latest matches.',
            )
        : '',
    );

    if (p.rows.some((r) => r.action === 'review')) {
      selectPanel('Decisions');
    } else if (p.rows.some((r) => r.issues?.length)) {
      selectPanel('Corrections');
    } else {
      selectPanel(p.rows.some((r) => r.match) ? 'Decisions' : 'All rows');
    }

    if (stage === 'Review') {
      requestAnimationFrame(() => heading.current?.focus());
    }

    show(p);
    agree(false);
    invalidate(false);
    set('Review');
  }

  async function readPreview(next: Draft, ctx: Context) {
    const result = await adapter.preview(next, ctx);

    if (
      (renderReviewBody ||
        renderMapping ||
        renderColumns ||
        templates?.length) &&
      preview &&
      (dirty || next !== draft) &&
      result.token === preview.token
    ) {
      throw Error('Rechecking changed inputs requires a new preview token');
    }

    return result;
  }

  function validate(next: Draft) {
    // A failed refresh must leave the previous result ineligible for approval.
    invalidate(true);
    agree(false);

    void op.perform(
      (ctx) => readPreview(next, ctx),
      (p) => checked(p, next),
    );
  }

  function afterMapping(next: Draft) {
    if (!adapter.distinct) {
      return validate(next);
    }

    void op.perform(
      async (ctx) => {
        const values = await adapter.distinct!(next, ctx);

        if (!values.length) {
          return {
            preview: await readPreview(next, {
              ...ctx,
              requestId: adapter.requestId(),
            }),
          };
        }

        return { groups: values };
      },
      (result) => {
        if (result.preview) {
          setGroups([]);
          checked(result.preview, next);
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
                  v.suggestion &&
                  !g.options.some((o) => !o.restricted && o.id === v.suggestion)
                    ? ''
                    : (v.suggestion ?? matchOption(v.source, g.options)),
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
    if (!input) {
      return;
    }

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

        if (mapping.length !== data.columns.length) {
          throw Error('Invalid mapping');
        }

        const next = {
          ...base,
          mapping,
          ...(data.reference ? { reference: data.reference } : {}),
        };

        edit(next);
        setSample(data);

        if (
          requireMapping ||
          templates?.length ||
          !checkMapping(mapping, fields).valid ||
          mapping.includes(null)
        ) {
          set('Columns');
        } else {
          afterMapping(next);
        }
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

  function toggle(next: boolean) {
    dialog?.setOpen(next);

    if (!next && !run && !op.hasPendingRequest()) {
      setDiscard(undefined);
      restart();
    }
  }

  function resetMapping(next: Draft) {
    const updated = {
      ...next,
      corrections: {},
      decisions: {},
      decisionBases: {},
    };

    const apply = () => {
      if (next.mapping !== draft?.mapping) {
        setGroups([]);
      }

      change(updated);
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

      return;
    }

    apply();
    return updated;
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
    ) {
      setDiscard({
        message: t(
          'This removes the current file, mappings and draft changes.',
        ),
        apply,
      });
    } else {
      apply();
    }
  }

  // A late file picker or header suggestion must never replace a newer draft.
  const locked = busy || !!unknown || !!discard || !open;

  const generation = useMemo(
    () => ({ step, locked, draft, file, sample, fields, adapter }),
    [step, locked, draft, file, sample, fields, adapter],
  );

  const active = useRef<object | null>(null);

  useLayoutEffect(() => {
    active.current = locked ? null : generation;

    return () => {
      active.current = null;
    };
  }, [generation, locked]);

  return {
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
    invalidate,
    ok,
    agree,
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
    setStale,
    notice,
    announce,
    sourceError,
    reportSourceError,
    panel,
    selectPanel,
    alert,
    continueButton,
    totals,
    applied,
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
    generation,
    active,
    dialog,
    fields,
    adapter,
    className,
    templates,
    renderFile,
    renderColumns,
    renderMapping,
    renderReview,
    renderReviewBody,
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
    readOnlyReview,
  };
}
