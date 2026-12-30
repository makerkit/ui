# @kit/kanban

Generated with pnpm api-report.

```ts
export { KanbanBoard } from './kanban-board';
export type { KanbanColumn, KanbanMove, KanbanPlacement, KanbanProps, KanbanLabels, MoveResult, } from './model';

import { type KanbanProps } from './model';
export declare function KanbanBoard<T>(props: KanbanProps<T>): import("react").JSX.Element;

import type { ComponentProps, ReactNode } from 'react';
import type { Button } from '@kit/ui/button';
export interface KanbanColumn<T> {
    id: string;
    title: string;
    items: ReadonlyArray<T>;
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
export type KanbanPlacement = Omit<KanbanMove, 'requestId'>;
export type MoveResult = 'accepted' | 'rejected' | 'unknown';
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
    columns: ReadonlyArray<KanbanColumn<T>>;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    renderCard?: (item: T) => ReactNode;
    /** Arrange the card and its one authorized move button. The board keeps
     * the draggable surface and collision target outside this layout. */
    renderCardLayout?: (item: T, parts: {
        content: ReactNode;
        handle: ((render?: ComponentProps<typeof Button>['render']) => ReactNode) | undefined;
        busy: boolean;
        locked: boolean;
    }) => ReactNode;
    /** Inert preview. Return undefined for the card or null for no overlay. */
    renderDragOverlay?: (item: T) => ReactNode;
    translate?: (label: string, count?: number) => string;
    renderColumnHeader?: (column: KanbanColumn<T>) => ReactNode;
    /** Return undefined for the built-in count, null for none. */
    renderColumnCount?: (column: KanbanColumn<T>) => ReactNode;
    /** Synchronous rule for the visible insertion gap after removing the card. */
    canPlace?: (placement: Readonly<KanbanPlacement>, item: T) => boolean;
    canMove?: (item: T, to: string, from: string) => boolean;
    beforeMove?: (move: KanbanMove, item: T) => Promise<boolean>;
    onMove?: (move: KanbanMove, item: T) => Promise<MoveResult>;
    labels?: Partial<KanbanLabels>;
    className?: string;
}
```
