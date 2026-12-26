# @kit/entity-picker

Generated with pnpm api-report.

```ts
export { entityOption, type EntityOption, type Accessors, type LoadOptions, type ResolveEntities, type Source, type SearchPage, type SearchRequest, } from "./model";
export { EntityDisplay, EntityChip, EntityGroup, type DisplayProps, type ChipProps, } from "./display";
export { EntitySearch, useEntitySearch, type SearchProps } from "./search";
export * from "./picker";
export * from "./related";

export interface EntityOption {
    id: string;
    label: string;
    description?: string;
    avatar?: string;
    disabled?: string;
}
export interface Accessors<T> {
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getDescription?: (item: T) => string | undefined;
    getAvatar?: (item: T) => string | undefined;
    getDisabled?: (item: T) => string | undefined;
    getGroup?: (item: T) => string | undefined;
}
export declare const entityOption: Accessors<EntityOption>;
export interface SearchRequest {
    search: string;
    page: number;
    cursor?: string;
    signal: AbortSignal;
}
export interface SearchPage<T> {
    options: readonly T[];
    more?: boolean;
    nextCursor?: string;
}
export type LoadOptions<T> = (request: SearchRequest) => Promise<SearchPage<T>>;
export type ResolveEntities<T> = (ids: string[], signal: AbortSignal) => Promise<readonly T[]>;
export type Source<T> = Accessors<T> & {
    suggestions?: readonly T[];
    debounce?: number;
    minLength?: number;
    resolve?: ResolveEntities<T>;
    initialItems?: readonly T[];
} & ({
    options: readonly T[];
    loadOptions?: never;
    scopeKey?: string;
} | {
    options?: never;
    loadOptions: LoadOptions<T>;
    scopeKey: string;
});
export declare function unique<T>(items: readonly T[], id: (item: T) => string): T[];
export declare function toggle(ids: readonly string[], id: string, locked: readonly string[], min: number, max: number): readonly string[];
export declare function normalize(value: string): string;
export declare function createSearch<T>(load: LoadOptions<T>, id: Accessors<T>["getId"], publish: (state: Results<T>) => void): {
    cancel: () => void;
    search(search: string, delay: number): void;
    retry(): void;
    loadMore(): void;
};
export interface Results<T> {
    items: T[];
    status: "ready" | "loading" | "more" | "failed";
    more: boolean;
}

import { type ReactNode } from "react";
import { type Source, type Accessors } from "./model";
export declare function useEntitySearch<T>(source: Source<T>, query: string, enabled?: boolean): {
    status: "ready" | "loading" | "more" | "failed";
    more: boolean;
    items: T[];
    tooShort: boolean;
    retry: () => void | undefined;
    loadMore: () => void;
};
export declare function displayOf<T>(source: Accessors<T>, item: T): {
    label: string;
    avatar: string | undefined;
    description: string | undefined;
};
export type SearchProps<T> = Source<T> & {
    label: string;
    selected?: readonly string[];
    multiple?: boolean;
    onSelect: (item: T) => void;
    renderOption?: (item: T, selected: boolean) => ReactNode;
    empty?: ReactNode;
    onCreate?: (search: string) => Promise<T | null>;
    createLabel?: (search: string) => string;
    disabled?: boolean | undefined;
    actions?: ReactNode;
};
export declare function EntitySearch<T>(props: SearchProps<T>): import("react").JSX.Element;

import { type ReactNode } from "react";
export declare function LockMark(): import("react").JSX.Element;
export interface DisplayProps {
    label: string;
    description?: string | undefined;
    avatar?: string | undefined;
    icon?: ReactNode;
    status?: ReactNode;
    children?: ReactNode;
    size?: "compact" | "small" | "standard" | "comfortable";
    avatarOnly?: boolean;
    unavailable?: boolean;
    loading?: boolean;
    href?: string;
}
export declare function EntityDisplay({ label, description, avatar, icon, status, children, size, avatarOnly, unavailable, loading, href, }: DisplayProps): import("react").JSX.Element;
export interface ChipProps extends DisplayProps {
    onRemove?: (() => void) | undefined;
    disabled?: boolean | undefined;
    locked?: boolean | undefined;
}
export declare function EntityChip({ onRemove, disabled, locked, description, ...display }: ChipProps): import("react").JSX.Element;
export declare function EntityGroup({ items, total, limit, avatars, add, overflow, }: {
    items: readonly (ChipProps & {
        id: string;
    })[];
    total?: number;
    limit?: number;
    avatars?: boolean;
    add?: ReactNode;
    overflow?: boolean;
}): import("react").JSX.Element;

import { type ReactNode } from "react";
import { type Source } from "./model";
import { type SearchProps } from "./search";
type Common<T> = Omit<SearchProps<T>, "multiple" | "selected" | "onSelect" | "actions" | "loadOptions" | "options" | "scopeKey"> & Source<T> & {
    id?: string;
    name?: string;
    describedBy?: string;
    placeholder?: string;
    error?: string;
    readOnly?: boolean;
    pending?: boolean;
    clearable?: boolean;
    autoFocus?: boolean;
    className?: string;
    missingLabel?: (id: string) => string;
    renderTrigger?: (content: ReactNode, ids: readonly string[]) => ReactNode;
    renderValue?: (item: T) => ReactNode;
};
export type PickerProps<T> = Common<T> & ({
    required: true;
    value?: string;
    defaultValue?: string;
    onChange: (id: string) => void;
    clearable?: false;
} | {
    required?: false;
    value?: string | null;
    defaultValue?: string | null;
    onChange: (id: string | null) => void;
});
export type MultiProps<T> = Common<T> & {
    value?: readonly string[];
    defaultValue?: readonly string[];
    onChange: (ids: string[]) => void;
    min?: number;
    max?: number;
    locked?: readonly string[];
    confirm?: boolean;
    closeOnSelect?: boolean;
    limit?: number;
};
export type AssigneeProps<T> = PickerProps<T> & {
    eligibleSelf?: T;
};
export declare function AssigneePicker<T>(props: AssigneeProps<T>): import("react").JSX.Element;
export declare function EntityPicker<T>(props: PickerProps<T>): import("react").JSX.Element;
export declare function EntityMultiPicker<T>(props: MultiProps<T>): import("react").JSX.Element;
export {};

import { type ReactNode } from "react";
import { type Source } from "./model";
export type RelatedProps<T> = Source<T> & {
    title: string;
    items: readonly T[];
    total?: number;
    loading?: boolean;
    error?: string;
    retry?: () => void;
    loadMore?: () => void;
    pending?: boolean;
    readOnly?: boolean;
    renderItem?: (item: T) => ReactNode;
    onLink?: (ids: string[]) => void;
    onUnlink?: (item: T) => void;
    canUnlink?: (item: T) => boolean;
    confirmUnlink?: boolean;
    onCreate?: (query: string) => Promise<T | null>;
};
export declare function RelatedEntities<T>(props: RelatedProps<T>): import("react").JSX.Element;
```
