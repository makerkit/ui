import type { ExportStatus } from '@makerkit/data-exports';
import type {
  Diagnostic,
  ImportReport,
  PreviewCounts,
  RowReceipt,
} from '@makerkit/imports';

import type { ExportRun, Preview, PreviewRow, Run } from '@kit/importer/model';

// Call only after authorizing the scope. Do not return target versions, host
// reasons, stack traces or the application snapshot to the browser.
function issue(d: Diagnostic) {
  const messages = new Map([
    ['PARENT_CHANGED', 'Check the parent record again.'],
    ['TARGET_CHANGED', 'The record changed since review. Check it again.'],
    ['UNRESOLVED_LINK', 'Choose an available parent.'],
    ['PARENT_REJECTED', 'Correct the parent row first.'],
    ['DUPLICATE_EXTERNAL_KEY', 'Use a unique external ID.'],
  ]);

  return {
    field: d.field === 'email' ? 'Email' : 'Row',
    category: d.code,
    message: messages.get(d.code) ?? 'Check this record in the source file.',
  };
}

function address(r: RowReceipt) {
  return {
    id: String(r.ordinal),
    file: r.source.file,
    row: r.source.row,
    values: {},
  };
}
export function proposed(
  token: string,
  p: PreviewCounts,
  items: readonly RowReceipt[],
): Preview {
  return {
    token,
    mode: 'batches',
    resumable: true,
    counts: {
      total: p.create + p.update + p.unchanged + p.rejected,
      created: p.create,
      updated: p.update,
      unchanged: p.unchanged,
      rejected: p.rejected,
      pending: 0,
    },
    rows: items.map((r) => {
      if (!r.preview) throw Error('Preview required');

      return {
        ...address(r),
        action: r.preview.action,
        issues:
          r.preview.action === 'rejected' ? [issue(r.preview.diagnostic)] : [],
      };
    }),
  };
}
export function progress(
  id: string,
  report: ImportReport,
  items: readonly RowReceipt[],
  audit?: 'reconciled' | 'drifted',
): Run {
  const counts = { ...report.counts, total: report.source };

  const states = {
    staged: 'preparing',
    ready: 'validating',
    running: 'processing',
    failed: 'failed',
    complete: 'completed',
  } as const;

  const run: Run = {
    id,
    status: states[report.status],
    counts,
    canResume: report.status === 'failed',
  };
  // Staged and ready still need application approval. Never submit these as running jobs.
  if (report.status === 'staged' || report.status === 'ready')
    throw Error('Present the draft or confirmation instead');

  if (report.status === 'complete') {
    const rows = items.map((r): PreviewRow => {
      const { outcome } = r.result;

      if (outcome === 'pending')
        throw Error('Read the page and counters at one checkpoint');

      const actions = {
        created: 'create',
        updated: 'update',
        unchanged: 'unchanged',
        rejected: 'rejected',
      } as const;

      return {
        ...address(r),
        action: actions[outcome],
        issues:
          r.result.outcome === 'rejected' ? [issue(r.result.diagnostic)] : [],
      };
    });

    run.receipt = {
      counts,
      rows,
      ...(audit
        ? { reconciled: report.reconciles && audit === 'reconciled' }
        : {}),
    };
  }

  return run;
}
export function downloadable(status: ExportStatus): ExportRun {
  const { id, rows, expiresAt } = status;
  return { id, rows, expiresAt, status: status.status };
}
