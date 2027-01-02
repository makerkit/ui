# @kit/file-manager

Generated with pnpm api-report.

```ts
export { FileManager, type FileManagerProps } from './manager';
export type { UploadBatch, FileUpload } from './uploads';
export type { FileRef, FileEntry, ManagedFile, Directory, FileVersion, FileWrite, FileResult, } from './model';

export interface FileRef {
    id: string;
    revision: string;
}
export interface FileVersion extends FileRef {
    label: string;
    bytes: number;
    modified: string;
}
interface Base extends FileRef {
    name: string;
    modified: string;
    permissions?: ReadonlyArray<'move' | 'rename' | 'trash'>;
}
export interface Directory extends Base {
    kind: 'folder';
    parentId: string | null;
    writable?: boolean;
    /** Narrow a writable folder to the listed incoming operations. */
    accepts?: ReadonlyArray<'upload' | 'folder' | 'move'>;
}
export interface ManagedFile extends Base {
    kind: 'file';
    parentId: string;
    bytes: number;
    shared?: boolean;
    canShare?: boolean;
    versions?: ReadonlyArray<FileVersion>;
}
export type FileEntry = Directory | ManagedFile;
export type FileAction = {
    kind: 'folder';
    destination: FileRef;
    name: string;
} | {
    kind: 'move';
    source: FileRef;
    destination: FileRef;
} | {
    kind: 'rename';
    source: FileRef;
    name: string;
} | {
    kind: 'share';
    source: FileRef;
    shared: boolean;
} | {
    kind: 'trash';
    source: FileRef;
};
export type FileWrite = FileAction & {
    requestId: string;
};
export type FileResult = {
    status: 'saved';
} | {
    status: 'rejected';
    message: string;
} | {
    status: 'unknown';
};
export declare function reference(entry: FileRef): FileRef;
export declare function fileIndex(entries: ReadonlyArray<FileEntry>): {
    root: Directory;
    byId: Map<string, FileEntry>;
    entries: readonly FileEntry[];
};
export type FileIndex = ReturnType<typeof fileIndex>;
export declare function folderPath(index: FileIndex, folder: Directory): Directory[];
export declare function accepts(folder: Directory, operation: NonNullable<Directory['accepts']>[number]): boolean;
export declare function canMove(index: FileIndex, entry: FileEntry, target: Directory): boolean;
export declare function validFileName(name: string): boolean;
/** Local draft checks on a complete, authorized tree. */
export declare function fileProblem(index: FileIndex, action: FileAction): string | undefined;
export {};

import { type ReactNode } from 'react';
import { type FileEntry, type FileResult, type ManagedFile, type FileVersion, type FileWrite } from './model';
import { type FileUpload } from './uploads';
export interface FileManagerProps {
    scopeKey: string;
    entries: ReadonlyArray<FileEntry>;
    defaultView?: 'grid' | 'list';
    onWrite?: (request: FileWrite) => Promise<FileResult>;
    onUpload?: FileUpload;
    renderEmpty?: (state: {
        query: string;
        clear: () => void;
    }) => ReactNode;
    renderPreview?: (file: ManagedFile, version: FileVersion | undefined) => ReactNode;
    translate?: (label: string, count?: number) => string;
    className?: string;
}
export declare function FileManager(props: FileManagerProps): import("react").JSX.Element;

import type { ReactNode } from 'react';
import type { Directory, FileEntry, FileIndex, ManagedFile, FileVersion } from './model';
export declare function sizeLabel(bytes: number): string;
export declare function FileGlyph({ entry, large, }: {
    entry: FileEntry;
    large?: boolean;
}): import("react").JSX.Element;
export declare function FilePreview({ item, version, children, choose, translate: t, }: {
    choose: (id: string | undefined) => void;
    translate: (label: string) => string;
    item: ManagedFile;
    version: FileVersion | undefined;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function FileBrowser({ empty, index, translate: t, folder, query, grid, recent, navigate, inspect, }: {
    empty?: () => ReactNode;
    index: FileIndex;
    translate: (label: string, count?: number) => string;
    folder: Directory;
    query: string;
    grid: boolean;
    recent: boolean;
    navigate: (folder: Directory) => void;
    inspect: (entry: FileEntry) => void;
}): ReactNode;

import { type DragEvent } from 'react';
import { type Directory, type FileIndex, type FileRef, type FileResult } from './model';
export interface UploadBatch {
    requestId: string;
    destination: FileRef;
    files: ReadonlyArray<File>;
}
export type FileUpload = (batch: UploadBatch, context: {
    signal: AbortSignal;
    progress: (percent: number) => void;
}) => Promise<FileResult>;
export declare function useTransfers(index: FileIndex, folder: Directory, { upload, disabled, t, }: {
    upload: FileUpload | undefined;
    disabled: boolean;
    t: (label: string) => string;
}): {
    surface: {
        onDragOver(e: DragEvent): void;
        onDragLeave(e: DragEvent): void;
        onDrop(e: DragEvent): void;
    };
    trigger: import("react").JSX.Element | null;
    status: import("react").JSX.Element;
    busy: boolean;
};
```
