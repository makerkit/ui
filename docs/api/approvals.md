# @kit/approvals

Generated with pnpm api-report.

```ts
export { ApprovalQueue, type ApprovalQueueProps } from './queue';
export { ApprovalReview, type ApprovalReviewProps, type ApprovalItem, type ApprovalHistoryEntry, } from './review';
export type { ApprovalAction, ApprovalSnapshot, ApprovalWrite, ApprovalOutcome, } from './model';

/** Only actions authorized for this reviewer, in display order. */
export interface ApprovalAction<D extends string = string> {
    value: D;
    label: string;
    intent: 'approve' | 'reject' | 'changes';
    /** Defaults to true for rejections and change requests. */
    requireNote?: boolean;
}
export interface ApprovalSnapshot<D extends string = string> {
    id: string;
    type: string;
    subjectId: string;
    subjectVersion: string;
    revision: number;
    decision: D | null;
    actions: ReadonlyArray<ApprovalAction<D>>;
}
export interface ApprovalWrite<D extends string = string> {
    readonly approvalId: string;
    readonly type: string;
    readonly subjectId: string;
    readonly subjectVersion: string;
    readonly expectedRevision: number;
    readonly decision: D;
    /** Idempotency key for this exact decision, including its note. */
    readonly key: string;
    readonly note: string;
}
export type ApprovalOutcome = 'applied' | 'duplicate' | 'stale' | 'forbidden' | 'unknown';
export declare function requiresNote(action: ApprovalAction): boolean;
export declare function beginDecision<D extends string>(item: ApprovalSnapshot<D>, action: ApprovalAction<D>, key: string): ApprovalWrite<D>;
/** Check decoded JSON against a trusted snapshot. Authorization and replay checks live in the app. */
export declare function isApprovalWrite<D extends string>(value: unknown, item: ApprovalSnapshot<D>): value is ApprovalWrite<D>;

import { type ReactNode } from 'react';
import { type Pagination } from '@kit/data-table';
import { type ApprovalItem, type ApprovalReviewProps } from './review';
export interface ApprovalQueueProps<T extends object, D extends string = string> extends Omit<ApprovalReviewProps<T, D>, 'item'> {
    items: ReadonlyArray<ApprovalItem<T, D>>;
    selectedId: string | null;
    onSelect: (id: string) => void;
    toolbar?: ReactNode;
    pagination?: Extract<Pagination, {
        mode: 'cursor' | 'offset';
    }>;
}
export declare function ApprovalQueue<T extends object, D extends string = string>({ items, selectedId, onSelect, toolbar, pagination, className, ...review }: ApprovalQueueProps<T, D>): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type ChangesProps } from '@kit/properties';
import { type ApprovalOutcome, type ApprovalSnapshot, type ApprovalWrite } from './model';
export interface ApprovalHistoryEntry {
    revision: number;
    actor: string;
    label: string;
    time: string;
    note?: string;
}
export interface ApprovalItem<T extends object, D extends string = string> extends ApprovalSnapshot<D> {
    title: string;
    requester: string;
    assignee?: string;
    submitted: string;
    summary?: string;
    description?: string;
    decisionLabel?: string;
    readOnlyReason?: string;
    changes?: ChangesProps<T>;
    history: ReadonlyArray<ApprovalHistoryEntry>;
}
export interface ApprovalReviewProps<T extends object, D extends string = string> {
    /** Includes actor, tenant and access revision. */
    scopeKey: string;
    item: ApprovalItem<T, D>;
    onDecide?: (write: ApprovalWrite<D>) => Promise<ApprovalOutcome>;
    onRefresh?: () => void;
    renderContext?: (item: ApprovalItem<T, D>) => ReactNode;
    className?: string;
    translate?: (label: string) => string;
}
export declare function ApprovalReview<T extends object, D extends string = string>(props: ApprovalReviewProps<T, D>): import("react").JSX.Element;
```
