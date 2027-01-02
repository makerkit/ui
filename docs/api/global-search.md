# @kit/global-search

Generated with pnpm api-report.

```ts
export { GlobalSearch, type GlobalSearchProps } from './search';
export type { SearchHit, SearchRequest, SearchSource, SearchAction, SearchMatch, } from './model';

export interface SearchHit {
    id: string;
    title: string;
    description?: string;
    keywords?: ReadonlyArray<string>;
}
export interface SearchRequest {
    query: string;
    limit: number;
    signal: AbortSignal;
}
export type SearchSource<T extends SearchHit = SearchHit> = {
    id: string;
    label: string;
} & ({
    items: ReadonlyArray<T>;
    load?: never;
} | {
    load: (request: SearchRequest) => Promise<ReadonlyArray<T>>;
    items?: never;
});
export interface SearchMatch<T extends SearchHit = SearchHit> {
    sourceId: string;
    item: T;
}
export interface SearchAction {
    id: string;
    label: string;
}
export declare function matchKey({ sourceId, item }: SearchMatch): string;
export declare function normalizeQuery(text: string): string;
export declare function uniqueMatches<T extends SearchHit>(rows: ReadonlyArray<SearchMatch<T>>, limit: number): SearchMatch<T>[];
export declare function localResults<T extends SearchHit>(items: ReadonlyArray<T>, query: string): readonly T[];
export type SearchState<T extends SearchHit> = {
    status: 'loading' | 'error';
} | {
    status: 'ready';
    items: ReadonlyArray<T>;
};
/** Each loader settles independently, including when a sibling fails. */
export declare function requestResults<T extends SearchHit>(load: NonNullable<SearchSource<T>['load']>, query: string, ...[limit, delay, publish]: [
    limit: number,
    delay: number,
    publish: (result: SearchState<T>) => void
]): () => void;

import { type ComponentProps, type ReactNode } from 'react';
import { DialogTrigger } from '@kit/ui/dialog';
import { type SearchAction, type SearchHit, type SearchMatch, type SearchSource } from './model';
export interface GlobalSearchProps<T extends SearchHit = SearchHit> {
    scopeKey: string;
    sources: ReadonlyArray<SearchSource<T>>;
    onSelect: (match: SearchMatch<T>, actionId?: string) => void;
    recent?: ReadonlyArray<SearchMatch<T>>;
    getActions?: (match: SearchMatch<T>) => ReadonlyArray<SearchAction>;
    renderEmpty?: (state: {
        query: string;
        clear: () => void;
    }) => ReactNode;
    renderIcon?: (match: SearchMatch<T>) => ReactNode;
    label?: string;
    shortcut?: boolean;
    limit?: number;
    debounce?: number;
    trigger?: ComponentProps<typeof DialogTrigger>['render'];
    translate?: (label: string) => string;
    className?: string;
}
export declare function GlobalSearch<T extends SearchHit>(props: GlobalSearchProps<T>): import("react").JSX.Element;
```
