import type {
  Column,
  Distinct,
  Mapping,
  Option,
  Value,
  ValueMapping,
} from './fields';
export * from './fields';
export * from './csv';

export type Outcome =
  | 'create'
  | 'update'
  | 'unchanged'
  | 'skip'
  | 'rejected'
  | 'review';
export interface Issue {
  field: string;
  category: string;
  message: string;
  value?: string;
}
export interface Match {
  label: string;
  /** Opaque identity of the authorized target, version and proposed change. */
  basis?: string;
  detail?: string;
  identifier?: string;
  choices: ReadonlyArray<Option & { outcome?: 'update' | 'skip' | 'create' }>;
  changes?: ReadonlyArray<{
    field: string;
    current: string;
    incoming: string;
    result?: string;
  }>;
}
export interface PreviewRow {
  id: string;
  row: number;
  file: string;
  action: Outcome;
  label?: string;
  corrected?: Readonly<Record<string, string>>;
  values: Readonly<Record<string, Value>>;
  original?: Readonly<Record<string, string>>;
  issues?: ReadonlyArray<Issue>;
  match?: Match;
}
export interface Counts {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  rejected: number;
  skipped?: number;
  pending: number;
}
export function reconciles(c: Counts) {
  return (
    Object.values(c).every((v) => Number.isSafeInteger(v) && v >= 0) &&
    c.total ===
      c.created +
        c.updated +
        c.unchanged +
        c.rejected +
        c.pending +
        (c.skipped ?? 0)
  );
}
export interface Summary {
  counts: Counts;
  rows: ReadonlyArray<PreviewRow>;
  notes?: ReadonlyArray<string>;
  reconciled?: boolean;
}
export interface Preview extends Summary {
  token: string;
  mode: 'atomic' | 'partial' | 'batches';
  /** Off-page decisions the server rechecked against this exact preview. */
  checkedDecisions?: ReadonlyArray<{
    id: string;
    choice: string;
    basis: string;
  }>;
  acknowledgement?: string;
  blocked?: boolean;
  resumable?: boolean;
  stoppable?: boolean;
}
export function approvable(p: Preview) {
  return (
    !!p.token &&
    !p.blocked &&
    p.reconciled !== false &&
    reconciles(p.counts) &&
    !p.counts.pending &&
    !!p.counts.total &&
    (p.mode !== 'atomic' || !p.counts.rejected) &&
    !p.rows.some((r) => r.action === 'review')
  );
}
export interface Sample {
  columns: ReadonlyArray<Column>;
  suggestions?: Mapping;
  reference?: string;
}
export interface ValueGroup {
  field: string;
  label: string;
  values: ReadonlyArray<Distinct>;
  options: ReadonlyArray<Option>;
  allowIgnore?: boolean;
}
export interface Draft {
  file: File;
  reference?: string;
  mapping: Mapping;
  values: Readonly<Record<string, ValueMapping>>;
  corrections: Readonly<Record<string, Readonly<Record<string, string>>>>;
  decisions: Readonly<Record<string, string>>;
  decisionBases?: Readonly<Record<string, string>>;
}

/** A returned row overrides any off-page acknowledgement for the same ID. */
export function reconcileDecisions(draft: Draft, preview: Preview) {
  const visible = new Map(preview.rows.map((row) => [row.id, row]));
  const checked = new Map(preview.checkedDecisions?.map((d) => [d.id, d]));

  const kept = Object.entries(draft.decisions).filter(([id, choice]) => {
    const row = visible.get(id);
    const basis = draft.decisionBases?.[id];

    if (row) {
      return (
        row.action !== 'review' &&
        row.match &&
        row.match.basis === basis &&
        row.match.choices.some((o) => !o.restricted && o.id === choice)
      );
    }

    const accepted = checked.get(id);
    return !!basis && accepted?.basis === basis && accepted.choice === choice;
  });

  const decisions = Object.fromEntries(kept);

  const decisionBases = Object.fromEntries(
    Object.entries(draft.decisionBases ?? {}).filter(([id]) =>
      Object.hasOwn(decisions, id),
    ),
  );

  return { decisions, decisionBases };
}
export type RunState =
  | 'queued'
  | 'preparing'
  | 'validating'
  | 'processing'
  | 'stalled'
  | 'failed'
  | 'stopped'
  | 'completed';
export interface Run {
  id: string;
  status: RunState;
  counts?: Counts;
  files?: ReadonlyArray<string>;
  step?: string;
  started?: string;
  finished?: string;
  updated?: string;
  message?: string;
  receipt?: Summary;
  canResume?: boolean;
  canStop?: boolean;
}
export type Context = { signal: AbortSignal; requestId: string };
export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; message: string; reason?: 'stale-preview' };
export interface ImportAdapter {
  scope: string;
  accept?: ReadonlyArray<string>;
  maxBytes?: number;
  maxRows?: number;
  requestId: () => string;
  sample?: (file: File, context: Context) => Promise<Sample>;
  distinct?: (
    draft: Draft,
    context: Context,
  ) => Promise<ReadonlyArray<ValueGroup>>;
  preview: (draft: Draft, context: Context) => Promise<Preview>;
  start: (token: string, context: Context) => Promise<Result<Run>>;
  lookup?: (requestId: string, signal: AbortSignal) => Promise<Run | null>;
  status?: (id: string, signal: AbortSignal) => Promise<Run>;
  subscribe?: (id: string, invalidate: () => void) => () => void;
  command?: (
    id: string,
    action: 'resume' | 'stop',
    context: Context,
  ) => Promise<Result<Run>>;
}

/** Advisory checks for local files, shared by FileDropzone and custom sources. */
export function importFileProblem(
  file: Pick<File, 'name' | 'type' | 'size'>,
  {
    accept = ['.csv'],
    maxBytes = 2_000_000,
  }: Pick<ImportAdapter, 'accept' | 'maxBytes'> = {},
) {
  if (
    !accept.some((a) => {
      if (a.startsWith('.')) {
        return file.name.toLowerCase().endsWith(a.toLowerCase());
      }

      if (a.endsWith('/*')) {
        return file.type.startsWith(a.slice(0, -1));
      }

      return a === file.type;
    })
  ) {
    return 'Unsupported file type';
  }

  if (
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > maxBytes
  ) {
    return 'Choose a non-empty file within the size limit';
  }
}
export type ExportScope = (
  | { mode: 'ids' | 'page'; ids: ReadonlyArray<string> }
  | { mode: 'matching'; except: ReadonlyArray<string>; query: string }
  | { mode: 'view'; id: string; revision: string }
  | { mode: 'all' }
) & { label: string; count?: number };
export interface ExportColumn {
  id: string;
  label: string;
  group?: string;
  disabled?: boolean;
  required?: boolean;
  selected?: boolean;
}
export interface ExportRequest {
  scope: ExportScope;
  columns: ReadonlyArray<string>;
  format: string;
  options: Readonly<Record<string, string>>;
}
export type ExportRun = {
  id: string;
  status:
    | 'requested'
    | 'queued'
    | 'processing'
    | 'ready'
    | 'failed'
    | 'cancelled'
    | 'expired'
    | 'unavailable';
  rows?: number;
  total?: number;
  bytes?: number;
  expiresAt?: string;
  message?: string;
};
export interface ExportAdapter {
  scope: string;
  scopes: ReadonlyArray<ExportScope>;
  formats: ReadonlyArray<string>;
  requestId: () => string;
  options?: ReadonlyArray<{
    id: string;
    label: string;
    choices?: ReadonlyArray<string>;
    initial: string;
  }>;
  request: (
    config: ExportRequest,
    context: Context,
  ) => Promise<Result<ExportRun>>;
  lookup?: (
    requestId: string,
    signal: AbortSignal,
  ) => Promise<ExportRun | null>;
  status?: (id: string, signal: AbortSignal) => Promise<ExportRun>;
  subscribe?: (id: string, invalidate: () => void) => () => void;
  cancel?: (id: string, context: Context) => Promise<Result<ExportRun>>;
  download?: (id: string) => void | Promise<void>;
}
/** Resolve a prior selection against refreshed options without trusting its ordinal. */
export function exportScopeIndex(
  scopes: ReadonlyArray<ExportScope>,
  selected?: ExportScope,
) {
  if (!selected) {
    return scopes.length ? 0 : -1;
  }

  const same = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
    a.length === b.length && a.every((item, index) => item === b[index]);

  return scopes.findIndex((candidate) => {
    switch (selected.mode) {
      case 'all':
        return candidate.mode === 'all';
      case 'view':
        return (
          candidate.mode === 'view' &&
          candidate.id === selected.id &&
          candidate.revision === selected.revision
        );
      case 'matching':
        return (
          candidate.mode === 'matching' &&
          candidate.query === selected.query &&
          same(candidate.except, selected.except)
        );
      default:
        return (
          candidate.mode === selected.mode && same(candidate.ids, selected.ids)
        );
    }
  });
}

/** Only currently declared options can be sent. Reconfirm a withdrawn choice. */
export function exportOptions(
  definitions: ExportAdapter['options'],
  draft: Readonly<Record<string, string>>,
) {
  const options = Object.fromEntries(
    (definitions ?? []).map(({ id, initial }) => [
      id,
      Object.hasOwn(draft, id) ? draft[id]! : initial,
    ]),
  );

  const valid = !definitions?.some(
    ({ choices, id }) => choices && !choices.includes(options[id]!),
  );

  return { options, valid };
}
export function selectColumns(
  columns: ReadonlyArray<ExportColumn>,
  ids: ReadonlyArray<string>,
) {
  const allowed = new Set(columns.filter((c) => !c.disabled).map((c) => c.id));

  return [
    ...new Set([...ids, ...columns.filter((c) => c.required).map((c) => c.id)]),
  ].filter((id) => allowed.has(id));
}

/** Derive provisional totals only from known outcomes. Never use them for approval. */
export function estimatedCounts(
  preview: Preview,
  decisions: Draft['decisions'],
) {
  const counts = { ...preview.counts };

  for (const row of preview.rows) {
    if (!row.match || !decisions[row.id]) {
      continue;
    }

    const outcome = row.match.choices.find(
      (choice) => !choice.restricted && choice.id === decisions[row.id],
    )?.outcome;

    if (!outcome || outcome === row.action) {
      continue;
    }

    switch (row.action) {
      case 'review':
        counts.pending--;
        break;
      case 'update':
        counts.updated--;
        break;
      case 'create':
        counts.created--;
        break;
      case 'skip':
        counts.skipped = (counts.skipped ?? 0) - 1;
        break;
      default:
        continue;
    }

    if (outcome === 'update') {
      counts.updated++;
    } else if (outcome === 'skip') {
      counts.skipped = (counts.skipped ?? 0) + 1;
    } else {
      counts.created++;
    }
  }

  return reconciles(counts) ? counts : preview.counts;
}
