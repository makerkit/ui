# @kit/importer

Generated with pnpm api-report.

```ts
export * from './model';
export { FileDropzone, TransferLabels, useLabels, type Paging, } from './controls';
export * from './mapping';
export * from './review';
export * from './wizard';
export * from './progress';
export * from './migration';
export * from './export';
export * from './history';

import type { Column, Distinct, Mapping, Option, Value, ValueMapping } from './fields';
export * from './fields';
export * from './csv';
export type Outcome = 'create' | 'update' | 'unchanged' | 'skip' | 'rejected' | 'review';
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
    choices: readonly (Option & {
        outcome?: 'update' | 'skip' | 'create';
    })[];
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
export declare function reconciles(c: Counts): boolean;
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
export declare function approvable(p: Preview): boolean;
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
export type RunState = 'queued' | 'preparing' | 'validating' | 'processing' | 'stalled' | 'failed' | 'stopped' | 'completed';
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
export type Context = {
    signal: AbortSignal;
    requestId: string;
};
export type Result<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    message: string;
    reason?: 'stale-preview';
};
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
    command?: (id: string, action: 'resume' | 'stop', context: Context) => Promise<Result<Run>>;
}
export type ExportScope = ({
    mode: 'ids' | 'page';
    ids: readonly string[];
} | {
    mode: 'matching';
    except: readonly string[];
    query: string;
} | {
    mode: 'view';
    id: string;
    revision: string;
} | {
    mode: 'all';
}) & {
    label: string;
    count?: number;
};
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
    status: 'requested' | 'queued' | 'processing' | 'ready' | 'failed' | 'cancelled' | 'expired' | 'unavailable';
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
    request: (config: ExportRequest, context: Context) => Promise<Result<ExportRun>>;
    lookup?: (requestId: string, signal: AbortSignal) => Promise<ExportRun | null>;
    status?: (id: string, signal: AbortSignal) => Promise<ExportRun>;
    subscribe?: (id: string, invalidate: () => void) => () => void;
    cancel?: (id: string, context: Context) => Promise<Result<ExportRun>>;
    download?: (id: string) => void | Promise<void>;
}
export declare function selectColumns(columns: readonly ExportColumn[], ids: readonly string[]): string[];
/** Derive provisional totals only from known outcomes. Never use them for approval. */
export declare function estimatedCounts(preview: Preview, decisions: Draft['decisions']): Counts;

export type Option = {
    id: string;
    label: string;
    aliases?: readonly string[];
    restricted?: boolean;
};
export type Value = string | number | boolean | readonly string[] | null;
export type Transform = 'trim' | 'lower' | 'upper' | 'emptyToNull' | {
    use: string;
};
export type Transformations = Readonly<Record<string, (text: string, row: readonly string[]) => string>>;
export type ImportField = {
    label: string;
    description?: string;
    example?: string;
    aliases?: readonly string[];
    restricted?: boolean;
    required?: boolean;
    default?: string;
    transforms?: readonly Transform[];
    validate?: (value: Value) => string | undefined;
    format?: (value: Value) => string;
} & ({
    type: 'text' | 'multiline' | 'email' | 'phone' | 'url' | 'relation' | 'dateTime';
} | {
    type: 'custom';
    parse: (input: string) => Value;
} | {
    type: 'date';
    formatIn?: 'DMY' | 'MDY' | 'ISO';
} | {
    type: 'select' | 'multiSelect';
    options: readonly Option[];
    separator?: string;
} | {
    type: 'boolean';
    yes?: readonly string[];
    no?: readonly string[];
} | (({
    type: 'number' | 'integer' | 'percentage';
} | {
    type: 'currency';
    currency: string;
    digits: number;
}) & {
    decimal?: '.' | ',';
}));
export type Fields = Readonly<Record<string, ImportField>>;
export declare function defineImportFields<const F extends Fields>(fields: F): F;
type Output<T> = T extends {
    type: 'currency' | 'number' | 'integer' | 'percentage';
} ? number : T extends {
    type: 'boolean';
} ? boolean : T extends {
    type: 'multiSelect';
    options: readonly Option[];
} ? T['options'][number]['id'][] : T extends {
    type: 'select';
    options: readonly Option[];
} ? T['options'][number]['id'] : T extends {
    parse: (s: string) => infer V;
} ? V : string;
export type ImportValues<F extends Fields> = {
    [K in keyof F as F[K] extends {
        restricted: true;
    } ? never : K]: Output<F[K]> | (F[K] extends {
        required: true;
    } ? never : null);
};
export type Mapping = readonly (string | null)[];
export type Column = {
    header: string;
    samples?: readonly string[];
};
export type Distinct = {
    source: string;
    count?: number;
    suggestion?: string;
};
export type ValueMapping = Readonly<Record<string, string | null>>;
export declare const availableFields: (fields: Fields) => [string, ImportField][];
export declare function matchOption(source: string, options: readonly Option[]): string;
export declare function suggestColumns(columns: readonly Column[], fields: Fields): Mapping;
export declare function checkMapping(mapping: Mapping, fields: Fields): {
    missing: string[];
    duplicates: Set<string>;
    unresolved: number;
    valid: boolean;
};
export declare function mappedValue(mapping: ValueMapping | undefined, key: string): string | null | undefined;
export declare function transformValue(field: ImportField, source: string | undefined, row?: readonly string[], registry?: Transformations, map?: ValueMapping): Value;
/** Presentation only. Preserve source identifiers and storage units in the model. */
export declare function formatImportValue(field: ImportField, value: Value, locale?: string): string;
export {};

export interface CsvLimits {
    rows?: number;
    columns?: number;
    cell?: number;
    bytes?: number;
}
export declare function parseCsv(text: string, { rows, columns, cell, bytes, }?: CsvLimits): {
    headers: string[];
    rows: string[][];
};
export declare function readCsv(file: File, limits?: CsvLimits): Promise<{
    headers: string[];
    rows: string[][];
}>;
export declare function toCsv(records: readonly (readonly (string | number | boolean | null)[])[]): string;

import { type ReactNode } from 'react';
import type { Option } from './model';
export declare const TransferLabels: import("react").Context<(label: string) => string>;
export declare const useLabels: () => (label: string) => string;
export declare function Choice({ label, value, options, onChange, renderOption, }: {
    label: string;
    value: string;
    options: readonly Option[];
    onChange: (id: string) => void;
    renderOption?: ((option: Option) => ReactNode) | undefined;
}): import("react").JSX.Element;
export declare function Check({ children, checked, onChange, disabled, }: {
    children: ReactNode;
    checked: boolean;
    onChange: (v: boolean) => void;
    disabled?: boolean;
}): import("react").JSX.Element;
export declare function Search({ label, onChange, }: {
    label: string;
    onChange: (v: string) => void;
}): import("react").JSX.Element;
export type Paging = {
    previous?: () => void;
    next?: () => void;
    label: string;
};
export declare function Pager({ page }: {
    page: Paging;
}): import("react").JSX.Element;
export declare function useSlice<T>(items: readonly T[], size?: number, initial?: number): {
    items: T[];
    pager: import("react").JSX.Element | null;
    reset: () => void;
};
export declare function FileDropzone({ files, onChange, multiple, accept, maxBytes, maxRows, compact, label, busy, progress, onCancel, }: {
    files: readonly File[];
    onChange: (files: File[]) => void;
    multiple?: boolean;
    accept?: readonly string[] | undefined;
    maxBytes?: number | undefined;
    maxRows?: number | undefined;
    compact?: boolean;
    label?: string;
    busy?: boolean;
    progress?: number;
    onCancel?: () => void;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Paging } from './controls';
import { type Fields, type Mapping, type Column, type Option, type Distinct, type ValueMapping } from './model';
export declare function ColumnMapper({ columns, fields, value, onChange, suggestions, templates, onResolved, }: {
    onResolved?: () => void;
    columns: readonly Column[];
    fields: Fields;
    value: Mapping;
    onChange: (m: Mapping) => void;
    suggestions?: Mapping | undefined;
    templates?: readonly {
        label: string;
        mapping: Mapping;
    }[];
}): import("react").JSX.Element;
export declare function ValueMapper({ values, options, value, onChange, allowIgnore, page, renderOption, onSearch, }: {
    values: readonly Distinct[];
    options: readonly Option[];
    value: ValueMapping;
    onChange: (m: ValueMapping) => void;
    allowIgnore?: boolean | undefined;
    page?: Paging;
    renderOption?: (o: Option) => ReactNode;
    onSearch?: (s: string) => void;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Paging } from './controls';
import { type Fields, type PreviewRow, type Issue, type Draft, type Outcome, type Value } from './model';
export type Query = {
    search: string;
    action: Outcome | '';
};
export declare function ImportPreview({ rows, fields, kind, page, onQuery, renderValue, renderTable, }: {
    rows: readonly PreviewRow[];
    fields: Fields;
    kind: 'Sample' | 'Checked preview' | 'Receipt';
    page?: Paging;
    onQuery?: (query: Query) => void;
    renderValue?: (id: string, v: Value, row: PreviewRow) => ReactNode;
    renderTable?: ((rows: readonly PreviewRow[]) => ReactNode) | undefined;
}): import("react").JSX.Element;
export interface Correction {
    issue: Issue;
    row: PreviewRow;
    value: string;
    change: (value: string) => void;
}
export declare function ValidationReview({ rows, value, onChange, renderEditor, fields, }: {
    fields?: Fields | undefined;
    rows: readonly PreviewRow[];
    value: Draft['corrections'];
    onChange?: ((next: Draft['corrections']) => void) | undefined;
    renderEditor?: ((p: Correction) => ReactNode) | undefined;
}): import("react").JSX.Element | null;
export declare function DuplicateResolver({ rows, value, onChange, renderChanges, }: {
    rows: readonly PreviewRow[];
    value: Draft['decisions'];
    onChange: (v: Draft['decisions']) => void;
    renderChanges?: ((r: PreviewRow) => ReactNode) | undefined;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type ImportAdapter, type Fields, type Draft, type Preview, type Run, type PreviewRow } from './model';
import { type Correction } from './review';
export type ImportStep = 'File' | 'Columns' | 'Values' | 'Review' | 'Confirm' | 'Progress' | 'Results';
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
export declare function ImportWizard(props: ImportWizardProps): import("react").JSX.Element;
export declare function ImportDialog({ title, ...props }: ImportWizardProps & {
    title: string;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Preview, type Run } from './model';
export interface MigrationStep {
    id: string;
    label: string;
    dependsOn?: readonly string[];
    file?: File;
    stagedName?: string;
    preview?: Preview;
    run?: Run;
    blocked?: string;
}
export declare function migrationReady(steps: readonly MigrationStep[]): boolean;
export declare function MigrationWizard({ steps, run, busy, onFile, onPreview, onConfirm, onResume, onStop, renderStep, }: {
    steps: readonly MigrationStep[];
    run?: Run | undefined;
    busy?: boolean;
    onFile: (id: string, file: File | undefined) => void;
    onPreview: () => void;
    onConfirm: (tokens: readonly string[]) => void;
    onResume?: (() => void) | undefined;
    onStop?: (() => void) | undefined;
    renderStep?: (step: MigrationStep) => ReactNode;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type ExportAdapter, type ExportRun, type ExportColumn } from './model';
export interface Preset {
    label: string;
    ids: readonly string[];
}
export declare function ColumnSelector({ columns, value, onChange, presets, }: {
    columns: readonly ExportColumn[];
    value: readonly string[];
    onChange: (ids: string[]) => void;
    presets?: readonly Preset[] | undefined;
}): import("react").JSX.Element;
export interface ExportDialogProps {
    adapter: ExportAdapter;
    columns?: readonly ExportColumn[];
    title?: string;
    initialRun?: ExportRun;
    presets?: readonly Preset[];
    pollMs?: number;
    notice?: ReactNode;
}
export declare function ExportDialog(props: ExportDialogProps): import("react").JSX.Element;

import { type Run, type Counts, type Fields, type ExportRun } from './model';
export declare function Totals({ counts: c, planned, }: {
    counts: Counts;
    planned?: boolean;
}): import("react").JSX.Element;
export declare function ImportProgress({ run, onResume, onRetry, }: {
    run: Run;
    onResume?: () => void;
    onRetry?: () => void;
}): import("react").JSX.Element;
export declare function ImportResults({ run, fields }: {
    run: Run;
    fields: Fields;
}): import("react").JSX.Element;
export declare function ExportProgress({ run, onDownload, onCancel, onRetry, }: {
    run: ExportRun;
    onDownload?: (() => void) | undefined;
    onCancel?: (() => void) | undefined;
    onRetry?: (() => void) | undefined;
}): import("react").JSX.Element;

import { type Paging } from './controls';
import type { ExportRun, RunState } from './model';
export interface Transfer {
    id: string;
    kind: 'import' | 'migration' | 'export';
    name: string;
    actor: string;
    started: string;
    finished?: string;
    processed?: number;
    total?: number;
    status: RunState | ExportRun['status'];
    download?: () => void;
    resume?: () => void;
}
export interface HistoryProps {
    items: readonly Transfer[];
    activeCount?: number;
    statuses?: readonly Transfer['status'][];
    onOpen: (item: Transfer) => void;
    page?: Paging;
    onFilter?: (kind: string, status: string) => void;
}
export declare function TransferHistory({ items, onOpen, page, onFilter, statuses, }: HistoryProps): import("react").JSX.Element;
export declare function TransferStatus(props: HistoryProps): import("react").JSX.Element;
```
