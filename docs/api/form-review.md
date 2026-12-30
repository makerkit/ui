# @kit/form-review

Generated with pnpm api-report.

```ts
export * from './review';
export { ActivityTimeline as SubmissionTimeline } from '@kit/timeline';

import { type Definition, type FlowField, type Answers, type AnswerValue } from '@kit/forms/model';
export type HistoricalResponse = {
    id: string;
    revision: string;
    definition: Definition;
    answers: Answers;
    received: string;
    outcome?: string;
    deleted?: boolean;
    states?: Readonly<Record<string, 'Hidden' | 'Redacted' | 'Unavailable' | 'Deleted'>>;
};
export type Display = (f: FlowField, v: AnswerValue, path: ReadonlyArray<string>) => string;
export declare function entries(r: HistoricalResponse, display?: Display, translate?: (label: string) => string): {
    key: string;
    label: string;
    text: string;
    masked?: true;
}[];
export declare function compareEntries(before: HistoricalResponse, after: HistoricalResponse, { display, translate, }?: {
    display?: Display | undefined;
    translate?: ((label: string) => string) | undefined;
}): readonly [Map<string, {
    key: string;
    label: string;
    text: string;
    masked?: true;
}>, Map<string, {
    key: string;
    label: string;
    text: string;
    masked?: true;
}>] | undefined;

import { type ReactNode } from 'react';
import { type DataTableProps, type ColumnDef } from '@kit/data-table';
import { type Filters } from '@kit/filters';
import { type HistoricalResponse, type Display } from './history';
export type { HistoricalResponse } from './history';
import { type Activity } from '@kit/timeline';
type Labels = {
    translate?: (label: string) => string;
};
export type ResponseRow = {
    id: string;
    respondent: string;
    revision: string;
    received: string;
    status: string;
    review: string;
};
export declare function SubmissionList<T extends ResponseRow>({ data, filters, open, extra, renderRespondent, activeId, details, actions, ...table }: Omit<DataTableProps<T>, 'columns' | 'getRowId' | 'toolbar'> & {
    filters: Filters;
    open: (r: T) => void;
    extra?: Array<ColumnDef<T>>;
    details?: Array<ColumnDef<T>>;
    activeId?: string;
    renderRespondent?: (response: T) => ReactNode;
    actions?: ReactNode;
}): import("react").JSX.Element;
export declare function SubmissionViewer({ response: r, display, translate: t, }: Labels & {
    response: HistoricalResponse;
    display?: Display;
}): import("react").JSX.Element;
export declare function SubmissionCompare({ before, after, display, translate: t, }: Labels & {
    before: HistoricalResponse;
    after: HistoricalResponse;
    display?: Display;
}): import("react").JSX.Element;
export type Decision = {
    id: string;
    revision: string;
    version: number;
    action: string;
    requestId: string;
};
export type ReviewAction = {
    value: string;
    label: string;
    intent?: 'approve' | 'reject' | 'changes';
};
type ReviewProps = Labels & {
    response: HistoricalResponse;
    version: number;
    actions: ReadonlyArray<string | ReviewAction>;
    onRefresh?: (unconfirmed: Decision) => void;
    decide: (input: Decision) => Promise<void>;
    history: Array<Activity>;
    heading?: ReactNode;
    comparison?: ReactNode;
    children?: ReactNode;
    display?: Display;
};
export declare function SubmissionReview(props: ReviewProps): import("react").JSX.Element;

export * from './reports';

import type { SubmissionFunnel } from '@makerkit/forms';
import type { Category } from '@kit/metrics/model';
export declare function FormFunnel({ stages }: {
    stages: ReadonlyArray<Category>;
}): import("react").JSX.Element;
export declare function FormAnalytics({ funnel: f, volume, visits, journey, source, children, translate: t, }: {
    funnel: SubmissionFunnel;
    source: string;
    translate?: (label: string) => string;
    volume?: Array<{
        day: string;
        completed: number;
        previous?: number;
    }>;
    visits?: number;
    journey?: Array<Category>;
    children?: React.ReactNode;
}): import("react").JSX.Element;
```
