# @kit/notification-center

Generated with pnpm api-report.

```ts
export * from './model';
export * from './state';
export * from './navigation';
export { NotificationList, NotificationGroup, NotificationItem, type ListProps, type GroupProps, type ItemProps, type RowSlots, type NotificationRowContext, } from './feed';
export * from './center';
export * from './preferences';
export * from './delivery';

/** Structural match for a Stack inbox item. Omit readAt for sources without receipts. */
export interface Notice {
    id: string;
    topic: string;
    title: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
}
export type Translate = (label: string, count?: number) => string;
export declare const english: Translate;
export type UnreadCount = number | null | 'loading';
export declare function badgeText(count: UnreadCount, max?: number, t?: Translate): {
    value: string;
    label: string;
};
export interface Page<T> {
    items: ReadonlyArray<T>;
    nextCursor: string | null;
}
/** First occurrence wins. Append older pages after the latest authoritative data. */
export declare function mergeNotices<T extends {
    id: string;
}>(...pages: ReadonlyArray<ReadonlyArray<T>>): Array<T>;
export interface Snapshot<T> extends Page<T> {
    scopeKey: string;
    revision: number;
    unread: UnreadCount;
}
export declare function reconcileInbox<T>(current: Snapshot<T>, incoming: Snapshot<T>): Snapshot<T>;
export declare function appendPage<T extends {
    id: string;
}>(current: Snapshot<T>, request: {
    scopeKey: string;
    cursor: string;
    revision: number;
}, page: Page<T>): Snapshot<T>;
export interface TimeOptions {
    now?: string | number;
    locale?: string;
    timeZone?: string;
    weekStartsOn?: number;
    translate?: Translate;
}
export declare function notificationClock({ locale, timeZone, now, weekStartsOn, translate: t, }?: TimeOptions): {
    group: (iso: string) => string;
    format: (iso: string) => {
        label: string;
        text: string;
    };
};
export interface PreferenceTopic {
    id: string;
    label: string;
    description?: string;
    category?: string;
    defaults: Readonly<Record<string, boolean>>;
    preferences: Readonly<Record<string, boolean>> | null;
    /** Human-readable reason for a mandatory or unavailable channel. */
    locked?: Readonly<Record<string, string>>;
}
export interface PreferenceChange {
    topic: string;
    channel: string;
    before: boolean;
    enabled: boolean;
}
export declare function preferenceValue(topic: PreferenceTopic, channel: string): boolean | undefined;
export declare function preferenceLock(topic: PreferenceTopic, channel: string): string | undefined;
export declare function changePreference(topic: PreferenceTopic, channel: string, ...[enabled, changes]: [
    enabled: boolean,
    changes: ReadonlyArray<PreferenceChange>
]): readonly PreferenceChange[];
/** Rebase changed channels only. An absent topic, revoked grant or conflicting value requires review. */
export declare function reviewPreferences(topics: ReadonlyArray<PreferenceTopic>, changes: ReadonlyArray<PreferenceChange>, channels?: ReadonlyArray<{
    id: string;
}>): PreferenceChange[] | null;

import { type Notice, type Page } from './model';
export interface RequestContext {
    scopeKey: string;
    requestId: string;
    signal: AbortSignal;
}
export type WriteResult = 'confirmed' | 'rejected' | 'unknown';
export type WriteState = 'pending' | 'failed' | 'uncertain';
export type Refresh = (request: RequestContext) => Promise<void | 'confirmed'>;
export type Writer<T> = {
    write: (value: T, request: RequestContext) => Promise<WriteResult>;
    refresh: Refresh;
};
export declare function useNotificationWrites(scopeKey: string): {
    run: <T>(key: string, value: T, writer: Writer<T>, identity?: string | undefined) => Promise<boolean>;
    clear: (key: string) => void;
    state: (key: string) => WriteState | undefined;
};
export interface Pagination<T> {
    cursor: string | null;
    /** Change when replacing the query or invalidating its pages. */
    revision: string | number;
    load: (cursor: string, request: RequestContext) => Promise<Page<T>>;
    onPage: (page: Page<T>, cursor: string) => void;
    infinite?: boolean;
}
export interface CenterOptions<T extends Notice> {
    scopeKey: string;
    items: ReadonlyArray<T>;
    read?: Writer<T>;
    pagination?: Pagination<T>;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onActivate?: (item: T) => void;
    readOnActivate?: boolean;
    /** Override readOnActivate per item. External receipts belong to another workflow. */
    readPolicy?: (item: T) => 'manual' | 'onActivate' | 'external' | undefined;
}
export declare function useNotificationCenter<T extends Notice>(options: CenterOptions<T>): {
    items: T[];
    selected: T | undefined;
    open: boolean;
    setOpen: (open: boolean) => void;
    activate: (item: T) => void;
    canMarkRead: (item: T) => boolean;
    markRead: (item: T) => void;
    readState: (item: T) => WriteState | undefined;
    loadMore: () => Promise<void>;
    loadingMore: boolean;
    pageFailed: boolean;
};

import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@kit/ui/button';
import { PopoverTrigger } from '@kit/ui/popover';
import { type Translate, type UnreadCount } from './model';
export interface BadgeProps {
    count: UnreadCount;
    max?: number;
    indicator?: 'dot' | 'number';
    showZero?: boolean;
    translate?: Translate;
}
export declare function NotificationBadge({ count, max, indicator, showZero, translate, }: BadgeProps): import("react").JSX.Element;
export type BellProps = BadgeProps & Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'translate'> & {
    icon?: ReactNode;
    label?: string;
    open?: boolean;
};
export declare function NotificationBell({ count, max, indicator, showZero, translate: t, icon, label, open, className, ...button }: BellProps): import("react").JSX.Element;
export interface OverlayProps extends BadgeProps {
    children: ReactNode;
    className?: string;
    trigger?: ComponentProps<typeof PopoverTrigger>['render'];
    title?: string;
    actions?: ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onPreferences?: () => void;
    onViewAll?: () => void;
}
export declare function NotificationSheet(props: OverlayProps): import("react").JSX.Element;
export declare function NotificationPopover({ responsive, ...props }: OverlayProps & {
    responsive?: boolean;
}): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { notificationClock, type Notice, type TimeOptions, type Translate } from './model';
import { useNotificationCenter, type CenterOptions, type WriteState } from './state';
export interface RowSlots {
    leading?: ReactNode;
    content?: ReactNode;
    context?: ReactNode;
    actions?: ReactNode;
    unavailable?: string;
    menu?: ReadonlyArray<{
        id: string;
        label: string;
        disabled?: boolean;
        onSelect: () => void;
    }>;
}
export interface NotificationRowContext {
    /** Available when the current destination can be opened. */
    onActivate?: (() => void) | undefined;
    /** Marks an unread item or reconciles an uncertain receipt. */
    onMarkRead?: (() => void) | undefined;
    state?: WriteState | undefined;
}
export interface ItemProps extends RowSlots, NotificationRowContext {
    item: Notice;
    density?: 'compact' | 'comfortable' | undefined;
    clock?: ReturnType<typeof notificationClock>;
    translate?: Translate;
}
export declare function NotificationItem({ item, leading, content, context, actions, menu, unavailable, onActivate, onMarkRead, state, density, clock, translate: t, }: ItemProps): import("react").JSX.Element;
export interface GroupProps {
    summary: ReactNode;
    count: number;
    unread?: number;
    avatars?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    translate?: Translate;
}
export declare function NotificationGroup({ summary, count, unread, avatars, actions, children, expanded, onExpandedChange, translate: t, }: GroupProps): import("react").JSX.Element;
export interface ListProps<T extends Notice> extends CenterOptions<T>, TimeOptions {
    density?: ItemProps['density'];
    groupByDate?: boolean;
    loading?: boolean;
    failed?: boolean;
    onRetry?: () => void;
    empty?: ReactNode;
    incoming?: {
        count: number;
        reveal: () => void;
    };
    slots?: (item: T) => RowSlots;
    renderItem?: (item: T, row: ReactNode, context: NotificationRowContext) => ReactNode;
}
export declare function NotificationList<T extends Notice>(props: ListProps<T>): import("react").JSX.Element;
/** @internal Shared rendering surface for the standalone and composed lists. */
export declare function Feed<T extends Notice>(props: ListProps<T> & {
    center: ReturnType<typeof useNotificationCenter<T>>;
}): import("react").JSX.Element;

import type { ComponentProps, ReactNode } from 'react';
import { type ListProps } from './feed';
import { type Notice, type UnreadCount } from './model';
import { NotificationPopover } from './navigation';
export interface NotificationCenterProps<T extends Notice> extends ListProps<T> {
    count: UnreadCount;
    className?: string;
    variant?: 'compact' | 'page' | 'panel';
    heading?: string;
    toolbar?: ReactNode;
    actions?: ReactNode;
    onPreferences?: () => void;
    overlay?: Omit<ComponentProps<typeof NotificationPopover>, 'children' | 'count' | 'className' | 'title' | 'onPreferences' | 'actions' | 'open' | 'onOpenChange'>;
}
export declare function NotificationCenter<T extends Notice>({ count, className, variant, heading, toolbar, actions, onPreferences, overlay, open, onOpenChange, ...props }: NotificationCenterProps<T>): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Translate, type PreferenceTopic, type PreferenceChange } from './model';
import { type Writer, type WriteState } from './state';
export interface ChannelProps {
    label: string;
    channel: string;
    checked: boolean;
    disabled?: boolean;
    pending?: boolean;
    reason?: string | undefined;
    stacked?: boolean;
    onChange: (enabled: boolean) => void;
}
export declare function NotificationChannelToggle({ label, channel, checked, disabled, pending, reason, stacked, onChange, }: ChannelProps): import("react").JSX.Element;
export interface PreferenceChannelContext {
    topic: PreferenceTopic;
    channel: {
        id: string;
        label: string;
    };
    checked: boolean;
    changed: boolean;
    pending: boolean;
    reason?: string;
    /** Only available for editable cells. Retained callbacks expire on rerender. */
    change?: (enabled: boolean) => void;
}
export interface PreferencesProps {
    scopeKey: string;
    topics: ReadonlyArray<PreferenceTopic>;
    channels: ReadonlyArray<{
        id: string;
        label: string;
    }>;
    layout?: 'auto' | 'stacked' | 'grid';
    renderChannel?: (context: PreferenceChannelContext, toggle: ReactNode) => ReactNode;
    mode?: 'immediate' | 'explicit';
    save: Writer<ReadonlyArray<PreferenceChange>>;
    translate?: Translate;
}
export declare function NotificationPreferences(props: PreferencesProps): import("react").JSX.Element;
export interface PreferenceFieldsProps extends Pick<PreferencesProps, 'topics' | 'channels' | 'translate' | 'renderChannel' | 'layout'> {
    value: ReadonlyArray<PreferenceChange>;
    onChange: (value: ReadonlyArray<PreferenceChange>, reason: 'edit' | 'discard' | 'rebase') => void;
    status?: WriteState | undefined;
    saved?: boolean;
    /** Block new edits while keeping recovery controls available. */
    readOnly?: boolean;
    className?: string;
    children?: ReactNode;
}
export declare function NotificationPreferenceFields({ topics, channels, renderChannel, layout, translate: t, value: draft, onChange, status, saved, readOnly, className, children, }: PreferenceFieldsProps): import("react").JSX.Element;

import { type ReactNode } from 'react';
import { type Translate } from './model';
export type DeliveryState = 'pending' | 'sending' | 'sent' | 'failed' | 'suppressed';
export interface DeliveryProps {
    delivery: {
        status: DeliveryState | (string & {});
        attempts: number;
    };
    detailed?: boolean;
    safeDescription?: string;
    onRetry?: () => void;
    translate?: Translate;
}
export declare function NotificationDeliveryStatus({ delivery: { status, attempts }, safeDescription, detailed, onRetry, translate: t, }: DeliveryProps): import("react").JSX.Element;
export interface ToastNotice {
    id: string;
    title: string;
    description?: string;
    icon?: ReactNode;
    action?: {
        label: string;
        onClick: () => void;
    };
}
export interface ToastProps {
    scopeKey: string;
    event: ToastNotice | null;
    /** Bridge to the application's existing toaster. Return its dismissal callback. */
    show: (event: ToastNotice) => () => void;
    visible?: boolean;
    inboxOpen?: boolean;
}
export declare function NotificationToast({ scopeKey, ...props }: ToastProps): import("react").JSX.Element;
```
