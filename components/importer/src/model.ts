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
  choices: readonly (Option & { outcome?: 'update' | 'skip' | 'create' })[];
  changes?: readonly {
    field: string;
    current: string;
    incoming: string;
    result?: string;
  }[];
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
  issues?: readonly Issue[];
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
  rows: readonly PreviewRow[];
  notes?: readonly string[];
  reconciled?: boolean;
}
export interface Preview extends Summary {
  token: string;
  mode: 'atomic' | 'partial' | 'batches';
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
  columns: readonly Column[];
  suggestions?: Mapping;
  reference?: string;
}
export interface ValueGroup {
  field: string;
  label: string;
  values: readonly Distinct[];
  options: readonly Option[];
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
  files?: readonly string[];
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
  accept?: readonly string[];
  maxBytes?: number;
  maxRows?: number;
  requestId: () => string;
  sample?: (file: File, context: Context) => Promise<Sample>;
  distinct?: (draft: Draft, context: Context) => Promise<readonly ValueGroup[]>;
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
export type ExportScope = (
  | { mode: 'ids' | 'page'; ids: readonly string[] }
  | { mode: 'matching'; except: readonly string[]; query: string }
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
  columns: readonly string[];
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
  scopes: readonly ExportScope[];
  formats: readonly string[];
  requestId: () => string;
  options?: readonly {
    id: string;
    label: string;
    choices?: readonly string[];
    initial: string;
  }[];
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
export function selectColumns(
  columns: readonly ExportColumn[],
  ids: readonly string[],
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
    if (!row.match || !decisions[row.id]) continue;
    const outcome = row.match.choices.find(
      (choice) => !choice.restricted && choice.id === decisions[row.id],
    )?.outcome;
    if (!outcome || outcome === row.action) continue;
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
    if (outcome === 'update') counts.updated++;
    else if (outcome === 'skip') counts.skipped = (counts.skipped ?? 0) + 1;
    else counts.created++;
  }
  return reconciles(counts) ? counts : preview.counts;
}
