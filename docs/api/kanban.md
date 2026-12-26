# @kit/kanban

Generated with pnpm api-report.

```ts
export { KanbanBoard } from "./kanban-board";
export type { KanbanColumn, KanbanMove, KanbanProps, KanbanLabels, MoveResult } from "./model";

import { type KanbanProps } from "./model";
export declare function KanbanBoard<T>(props: KanbanProps<T>): import("react").JSX.Element;

import type { ReactNode } from "react";
export interface KanbanColumn<T> {
    id: string;
    title: string;
    items: readonly T[];
    total?: number;
    loading?: boolean;
    error?: string;
    loadMore?: () => void;
}
export interface KanbanMove {
    requestId: string;
    id: string;
    from: string;
    to: string;
    beforeId: string | null;
    afterId: string | null;
}
export type MoveResult = "accepted" | "rejected" | "unknown";
export interface KanbanLabels {
    board: string;
    empty: string;
    more: string;
    retry: string;
    loading: string;
    cancel: string;
    destination: string;
    position: string;
    first: string;
    move: string;
    pending: string;
    drag: string;
    cancelled: string;
    after: (label: string) => string;
    announce: (result: MoveResult, item: string, column: string) => string;
}
export interface KanbanProps<T> {
    columns: readonly KanbanColumn<T>[];
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    renderCard?: (item: T) => ReactNode;
    renderColumnHeader?: (column: KanbanColumn<T>) => ReactNode;
    canMove?: (item: T, to: string, from: string) => boolean;
    beforeMove?: (move: KanbanMove, item: T) => Promise<boolean>;
    onMove?: (move: KanbanMove, item: T) => Promise<MoveResult>;
    labels?: Partial<KanbanLabels>;
    className?: string;
}
```
