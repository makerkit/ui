# @kit/entity-picker

Generated with pnpm api-report.

```ts
export { entityOption, type EntityOption, type Translate, type Accessors, type LoadOptions, type ResolveEntities, type Source, type SearchPage, type SearchRequest, } from './model';
export { EntityDisplay, EntityChip, EntityGroup, type DisplayProps, type ChipProps, } from './display';
export { EntitySearch, useEntitySearch, type SearchProps } from './search';
export * from './picker';
export * from './related';

export type Translate = (label: string, count?: number) => string;
export declare function messages(translate?: Translate): Translate;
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
    options: ReadonlyArray<T>;
    more?: boolean;
    nextCursor?: string;
}
export type LoadOptions<T> = (request: SearchRequest) => Promise<SearchPage<T>>;
export type ResolveEntities<T> = (ids: Array<string>, signal: AbortSignal) => Promise<ReadonlyArray<T>>;
export type Source<T> = Accessors<T> & {
    suggestions?: ReadonlyArray<T>;
    debounce?: number;
    minLength?: number;
    resolve?: ResolveEntities<T>;
    initialItems?: ReadonlyArray<T>;
} & ({
    options: ReadonlyArray<T>;
    loadOptions?: never;
    scopeKey?: string;
    /** Match nonempty, whitespace-normalized local search. Undefined keeps the default match. */
    matches?: (item: T, query: string) => boolean | undefined;
} | {
    options?: never;
    loadOptions: LoadOptions<T>;
    scopeKey: string;
    matches?: never;
});
export declare function unique<T>(items: ReadonlyArray<T>, id: (item: T) => string): T[];
export declare function toggle(ids: ReadonlyArray<string>, id: string, { locked, min, max, }: {
    locked: ReadonlyArray<string>;
    min: number;
    max: number;
}): readonly string[];
export declare function normalize(value: string): string;
export declare function createSearch<T>(load: LoadOptions<T>, id: Accessors<T>['getId'], publish: (state: Results<T>) => void): {
    cancel: () => void;
    search(search: string, delay: number): void;
    retry(): void;
    loadMore(): void;
};
export interface Results<T> {
    items: Array<T>;
    status: 'ready' | 'loading' | 'more' | 'failed';
    more: boolean;
}

import { type ReactNode } from 'react';
import { type Translate, type Source, type Accessors } from './model';
export declare function useEntitySearch<T>(source: Source<T>, query: string, enabled?: boolean): {
    status: 'ready' | 'loading' | 'more' | 'failed';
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
    selected?: ReadonlyArray<string>;
    translate?: Translate;
    locked?: ReadonlyArray<string>;
    multiple?: boolean;
    onSelect: (item: T) => void;
    renderOption?: (item: T, selected: boolean) => ReactNode;
    empty?: ReactNode;
    onCreate?: (search: string) => Promise<T | null>;
    /** Return false to omit Create or a reason to disable it for these results. */
    canCreate?: (context: {
        query: string;
        items: ReadonlyArray<T>;
        more: boolean;
        selected: ReadonlyArray<string>;
    }) => boolean | string | undefined;
    createLabel?: (search: string) => string;
    disabled?: boolean | undefined;
    actions?: ReactNode;
};
export declare function EntitySearch<T>(props: SearchProps<T>): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Translate } from './model';
export declare function LockMark({ label }: {
    label?: string;
}): import("react").JSX.Element;
export interface DisplayProps {
    translate?: Translate | undefined;
    label: string;
    description?: string | undefined;
    avatar?: string | undefined;
    icon?: ReactNode;
    status?: ReactNode;
    children?: ReactNode;
    size?: 'compact' | 'small' | 'standard' | 'comfortable';
    avatarOnly?: boolean;
    unavailable?: boolean;
    loading?: boolean;
    href?: string;
}
export declare function EntityDisplay({ translate, label, description, avatar, icon, status, children, size, avatarOnly, unavailable, loading, href, }: DisplayProps): import("react").JSX.Element;
export interface ChipProps extends DisplayProps {
    onRemove?: (() => void) | undefined;
    disabled?: boolean | undefined;
    locked?: boolean | undefined;
}
export declare function EntityChip({ onRemove, disabled, locked, description, ...display }: ChipProps): import("react").JSX.Element;
export declare function EntityGroup({ items, total, limit, avatars, add, overflow, translate, }: {
    items: ReadonlyArray<ChipProps & {
        id: string;
    }>;
    total?: number;
    limit?: number;
    avatars?: boolean;
    add?: ReactNode;
    overflow?: boolean;
    translate?: Translate | undefined;
}): import("react").JSX.Element;

import { type ReactNode, type ComponentProps } from 'react';
import { PopoverTrigger } from '@kit/ui/popover';
import { type Source } from './model';
import { type SearchProps } from './search';
type Common<T> = Omit<SearchProps<T>, 'matches' | 'locked' | 'multiple' | 'selected' | 'onSelect' | 'actions' | 'loadOptions' | 'options' | 'scopeKey'> & Source<T> & {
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
    /** Host Base UI render prop. Forward all trigger props, children and the button ref. */
    triggerRender?: ComponentProps<typeof PopoverTrigger>['render'];
    renderTrigger?: (content: ReactNode, ids: ReadonlyArray<string>) => ReactNode;
    renderValue?: (item: T) => ReactNode;
};
export type PickerProps<T> = Common<T> & ({
    required: true;
    value?: string | null;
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
    value?: ReadonlyArray<string>;
    defaultValue?: ReadonlyArray<string>;
    onChange: (ids: Array<string>) => void;
    min?: number;
    max?: number;
    locked?: ReadonlyArray<string>;
    /** Override removal for selected IDs only. Undefined keeps getDisabled. */
    canRemove?: (id: string, item: T | undefined) => boolean | undefined;
    confirm?: boolean;
    /** For confirmation drafts within min/max. Return a message to block Apply. */
    validateDraft?: (ids: ReadonlyArray<string>) => string | undefined;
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

import { type ReactNode } from 'react';
import { type Source, type Translate } from './model';
import { type SearchProps } from './search';
export type RelatedProps<T> = Source<T> & Pick<SearchProps<T>, 'onCreate' | 'canCreate' | 'createLabel'> & {
    title: string;
    translate?: Translate;
    items: ReadonlyArray<T>;
    total?: number;
    loading?: boolean;
    error?: string;
    retry?: () => void;
    loadMore?: () => void;
    pending?: boolean;
    readOnly?: boolean;
    renderItem?: (item: T) => ReactNode;
    onLink?: (ids: Array<string>) => void;
    onUnlink?: (item: T) => void;
    canUnlink?: (item: T) => boolean;
    confirmUnlink?: boolean;
};
export declare function RelatedEntities<T>(props: RelatedProps<T>): import("react").JSX.Element;
```
