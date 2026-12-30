# @kit/document-builder

Generated with pnpm api-report.

```ts
export { DocumentBuilder, DocumentPreview, type BlockDefinition, type DocumentTools, type DocumentBuilderProps, type DocumentPreviewProps, } from './builder';
export type { DocumentBlock, DocumentDraft, DocumentValues, CustomBlock, BlockAction, BlockPolicy, MergeField, } from './model';

export interface DocumentBlock {
    id: string;
    kind: 'heading' | 'paragraph' | 'quote' | 'divider';
    text: string;
}
export interface CustomBlock {
    id: string;
    kind: 'custom';
    type: string;
}
export interface DocumentDraft<T extends CustomBlock = never> {
    title: string;
    blocks: ReadonlyArray<DocumentBlock | T>;
}
export type DocumentValues = Readonly<Record<string, string>>;
export declare function mergeText(text: string, values: DocumentValues): string;
export declare function moveBlock<T extends CustomBlock = never>(draft: DocumentDraft<T>, id: string, offset: -1 | 1): DocumentDraft<T>;
export interface MergeField {
    key: string;
    label: string;
    resolve: () => string | undefined;
}
export declare function defineMergeField<T>(field: {
    key: string;
    label: string;
    value: T;
    format: (value: T) => string | undefined;
}): MergeField;
export declare function resolveFields(values: DocumentValues, fields: ReadonlyArray<MergeField>): DocumentValues;
export type BlockAction = 'edit' | 'move' | 'remove' | 'duplicate';
export type BlockPolicy<T extends CustomBlock = never> = (block: DocumentBlock | T, action: BlockAction, draft: DocumentDraft<T>) => boolean;
export declare function canMoveBlock<T extends CustomBlock>(draft: DocumentDraft<T>, index: number, ...[offset, policy]: [offset: -1 | 1, policy?: BlockPolicy<T>]): boolean;

import { type ReactNode } from 'react';
import { type DocumentBlock, type CustomBlock, type DocumentDraft, type DocumentValues, type MergeField, type BlockPolicy } from './model';
export interface BlockDefinition<T extends CustomBlock> {
    type: T['type'];
    label: string;
    create: (id: string) => T;
    render: (block: T, values: DocumentValues) => ReactNode;
    edit: (block: T, change: (next: T) => void) => ReactNode;
}
export interface DocumentPreviewProps<T extends CustomBlock = never> {
    value: DocumentDraft<T>;
    values?: DocumentValues;
    fields?: ReadonlyArray<MergeField>;
    registry?: ReadonlyArray<BlockDefinition<T>>;
    renderLayout?: (content: ReactNode, draft: DocumentDraft<T>) => ReactNode;
    translate?: (message: string, count?: number) => string;
    className?: string;
}
export interface DocumentTools<T extends CustomBlock = never> {
    draft: DocumentDraft<T>;
    controls: ReactNode;
    insertions: ReadonlyArray<{
        type: DocumentBlock['kind'] | T['type'];
        label: string;
        insert: () => void;
    }>;
}
export interface DocumentBuilderProps<T extends CustomBlock = never> extends DocumentPreviewProps<T> {
    onChange: (draft: DocumentDraft<T>) => void;
    disabled?: boolean;
    policy?: BlockPolicy<T>;
    canInsert?: (type: DocumentBlock['kind'] | T['type'], draft: DocumentDraft<T>) => boolean;
    renderToolbar?: (tools: DocumentTools<T>) => ReactNode;
    renderInspector?: (context: {
        block: DocumentBlock | T;
        draft: DocumentDraft<T>;
        editable: boolean;
        change?: (next: DocumentBlock | T) => void;
    }) => ReactNode;
}
export declare function DocumentPreview<T extends CustomBlock = never>(props: DocumentPreviewProps<T>): import("react").JSX.Element;
export declare function DocumentBuilder<T extends CustomBlock = never>(props: DocumentBuilderProps<T>): import("react").JSX.Element;
```
