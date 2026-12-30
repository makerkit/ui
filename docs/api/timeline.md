# @kit/timeline

Generated with pnpm api-report.

```ts
export * from './model';
export * from './timeline';
export * from './comment';
export { ActivityItem, ActivityChanges, ActivityTime, type ActivityItemProps, type ActivityFormat, } from './item';

export type Timestamp = string | number | Date;
export type Actor = {
    kind: 'former' | 'unknown';
} | {
    kind: 'external';
    name: string;
    verified: boolean;
} | {
    kind: 'person' | 'service' | 'automation' | 'system';
    name: string;
    image?: string;
};
export interface Identity {
    id: string;
    revision?: number;
    requestId?: string;
}
export type Activity = Identity & {
    createdAt: Timestamp;
    actor?: Actor;
    subject?: string;
} & ({
    kind: 'created' | 'archived' | 'restored' | 'deleted' | 'self-assigned';
} | {
    kind: 'comment';
    body: string;
    editedAt?: Timestamp;
} | {
    kind: 'updated';
    fields?: ReadonlyArray<string>;
} | {
    kind: 'assigned' | 'reassigned' | 'unassigned' | 'status' | 'imported';
    from?: string;
    to?: string;
} | {
    kind: 'linked' | 'unlinked' | 'attachment-added' | 'attachment-removed';
    target?: string;
} | {
    kind: 'approval';
    decision: 'requested' | 'approved' | 'rejected' | 'reassigned';
} | {
    kind: 'custom';
    description: string;
});
export interface Calendar {
    locale?: string;
    timeZone?: string;
    /** A shared SSR/client instant. Omit for absolute dates. */
    now?: Timestamp;
}
export declare function activityClock({ locale, timeZone, now, }?: Calendar): {
    group(value: Timestamp, unit?: 'day' | 'month'): {
        key: string;
        label: string;
    };
    format(value: Timestamp): {
        iso: string;
        label: string;
        text: string;
    };
};
export declare function groupActivities<T, L>(items: ReadonlyArray<T>, group: (item: T) => {
    key: string;
    label: L;
}): {
    key: string;
    label: L;
    items: Array<T>;
}[];
export declare function uniqueActivities<T>(items: ReadonlyArray<T>, getId: (item: T) => string): T[];
/** Replies can name another reply. Keep one visual indentation and tolerate missing parents. */
export declare function groupReplies<T extends Identity & {
    parentId?: string;
}>(items: ReadonlyArray<T>): {
    id: string;
    root: T | undefined;
    replies: Array<T>;
}[];
/** Incoming rows replace older revisions in place. Only unseen rows move to the requested edge. */
export declare function mergeActivities<T extends Identity>(current: ReadonlyArray<T>, incoming: ReadonlyArray<T>, edge?: 'start' | 'end'): T[];
export type Delivery = 'pending' | 'failed' | 'unknown';
export interface ActivityState<T extends Identity> {
    scope: string;
    items: ReadonlyArray<T>;
    pending: ReadonlyArray<{
        requestId: string;
        item: T;
        status: Delivery;
    }>;
    deleted: ReadonlySet<string>;
    /** Locally confirmed writes, even if a later snapshot omits its request ID. */
    confirmed?: ReadonlySet<string>;
    page?: string | undefined;
}
export declare function activityState<T extends Identity>(scope: string, items?: ReadonlyArray<T>): ActivityState<T>;
export type ActivityAction<T> = {
    scope: string;
} & ({
    type: 'begin';
    requestId: string;
    item: T;
} | {
    type: 'failed' | 'unknown' | 'cancel';
    requestId: string;
} | {
    type: 'confirm';
    requestId: string;
    item: T;
    edge?: 'start' | 'end';
} | {
    type: 'load';
    token: string;
} | {
    type: 'page';
    token: string;
    items: ReadonlyArray<T>;
    edge?: 'start' | 'end';
} | {
    type: 'live';
    items: ReadonlyArray<T>;
    edge?: 'start' | 'end';
} | {
    type: 'remove';
    id: string;
});
/** Recreate state on access changes. Scope must include the navigation generation. */
export declare function reconcileActivity<T extends Identity>(state: ActivityState<T>, action: ActivityAction<T>): ActivityState<T>;

import { type ReactNode } from 'react';
import { activityClock, type Actor, type Timestamp, type Delivery } from './model';
export interface ActivityFormat {
    clock: ReturnType<typeof activityClock>;
    locale: string;
    translate: (label: string) => string;
    formatTimestamp?: ((timestamp: Timestamp) => ReactNode) | undefined;
}
export declare const Format: import("react").Context<ActivityFormat>;
export declare function ActivityTime({ value }: {
    value: Timestamp;
}): import("react").JSX.Element;
export declare function IdentityView({ actor, avatar, }: {
    actor?: Actor | undefined;
    avatar?: boolean;
}): import("react").JSX.Element;
export declare function DeliveryStatus({ status }: {
    status: Delivery | undefined;
}): import("react").JSX.Element | null;
export declare function ActivityChanges({ fields, summary, children, }: {
    fields?: ReadonlyArray<string> | undefined;
    summary?: ReactNode;
    children?: ReactNode;
}): import("react").JSX.Element;
export interface ActivityItemProps {
    actor?: Actor | undefined;
    avatar?: ReactNode;
    timestamp?: Timestamp;
    icon?: ReactNode;
    children: ReactNode;
    description?: string;
    metadata?: ReactNode;
    actions?: ReactNode;
    footer?: ReactNode;
    details?: ReactNode;
    status?: Delivery;
}
export declare function ActivityItem({ actor, avatar, timestamp, icon, children, description, metadata, actions, footer, details, status, }: ActivityItemProps): import("react").JSX.Element;

import { type ComponentProps, type ReactNode } from 'react';
import { CollapsibleTrigger } from '@kit/ui/collapsible';
import { TabsTrigger } from '@kit/ui/tabs';
import { type ActivityFormat } from './item';
import { type Timestamp, type Activity, type Calendar } from './model';
export interface ActivityGroupProps {
    label: ReactNode;
    children: ReactNode;
    collapsible?: boolean;
    /** Pass the host CollapsibleTrigger render prop. Its children include the label. */
    trigger?: ComponentProps<typeof CollapsibleTrigger>['render'];
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
}
export declare function ActivityGroup({ label, children, collapsible, trigger, open, defaultOpen, onOpenChange, }: ActivityGroupProps): import("react").JSX.Element;
export type ActivityDescription = (event: Exclude<Activity, {
    kind: 'comment';
}>, parts: {
    description: ReactNode;
    subject: ReactNode;
    content: ReactNode;
}) => ReactNode;
export declare function ActivityEvent({ event, subject, actions, renderDescription, }: {
    event: Activity;
    subject?: ReactNode;
    actions?: ReactNode;
    renderDescription?: ActivityDescription | undefined;
}): import("react").JSX.Element;
export interface HistoryOptions extends Calendar {
    density?: 'compact' | 'comfortable';
    translate?: ActivityFormat['translate'];
    formatTimestamp?: ActivityFormat['formatTimestamp'];
    composer?: ReactNode;
    filters?: ReactNode;
    loading?: boolean;
    empty?: ReactNode;
    error?: ReactNode;
    onRetry?: () => void;
    onLoadMore?: () => void;
    loadMoreLabel?: string;
    navigation?: ReactNode;
    newActivity?: {
        count: number;
        show: () => void;
        label?: string;
    };
    className?: string;
}
export interface ActivityListProps<T> extends HistoryOptions {
    items: ReadonlyArray<T>;
    getId: (item: T) => string;
    getTimestamp: (item: T) => Timestamp;
    renderItem: (item: T) => ReactNode;
    groupBy?: 'day' | 'month' | false | ((item: T) => {
        key: string;
        label: ReactNode;
    });
    renderHeading?: (label: ReactNode) => ReactNode;
    /** Configure the disclosure for each contiguous run in display order. */
    groupProps?: (group: {
        key: string;
        label: ReactNode;
        occurrence: number;
        items: ReadonlyArray<T>;
    }) => Pick<ActivityGroupProps, 'collapsible' | 'open' | 'defaultOpen' | 'onOpenChange' | 'trigger'> | undefined;
    /** Reverse only if input and display order differ. */
    reverse?: boolean;
}
export interface BuiltInProps extends Omit<ActivityListProps<Activity>, 'getId' | 'getTimestamp' | 'renderItem'> {
    renderSubject?: (item: Activity) => ReactNode;
    /** Customize the sentence without rebuilding actor, time and action controls. */
    renderDescription?: ActivityDescription;
    renderActions?: (item: Activity) => ReactNode;
}
type History<T> = ActivityListProps<T> | BuiltInProps | (HistoryOptions & {
    children: ReactNode;
});
export declare function ActivityTimeline<T>(props: ActivityListProps<T>): React.JSX.Element;
export declare function ActivityTimeline(props: BuiltInProps): React.JSX.Element;
export declare function ActivityTimeline<T>(props: History<T>): React.JSX.Element;
type FeedOptions = {
    limit?: number;
    viewAll?: ReactNode;
};
export declare function ActivityFeed<T>(props: ActivityListProps<T> & FeedOptions): React.JSX.Element;
export declare function ActivityFeed(props: BuiltInProps & FeedOptions): React.JSX.Element;
export declare function ActivityFeed<T>(props: (ActivityListProps<T> | BuiltInProps) & FeedOptions): React.JSX.Element;
export declare function ActivityFilters<K extends string>({ value, options, onChange, label, }: {
    value: K;
    options: ReadonlyArray<{
        value: K;
        label: string;
        icon?: ReactNode;
        count?: number;
        disabled?: boolean;
        render?: ComponentProps<typeof TabsTrigger>['render'];
    }>;
    onChange: (value: K) => void;
    label?: string;
}): import("react").JSX.Element;
export {};

import { type ComponentProps, type ReactNode } from 'react';
import { CollapsibleTrigger } from '@kit/ui/collapsible';
import { DropdownMenuTrigger } from '@kit/ui/dropdown-menu';
import { type Actor, type Timestamp, type Delivery } from './model';
export interface CommentParts {
    avatar: ReactNode;
    header: ReactNode;
    body: ReactNode;
    footer: ReactNode;
}
export interface CommentProps {
    author?: Actor | undefined;
    createdAt: Timestamp;
    editedAt?: Timestamp | undefined;
    children?: ReactNode;
    avatar?: ReactNode;
    attachments?: ReactNode;
    metadata?: ReactNode;
    actions?: ReactNode;
    menuItems?: ReactNode;
    menuTrigger?: ComponentProps<typeof DropdownMenuTrigger>['render'];
    status?: Delivery;
    deleted?: boolean;
    onReply?: () => void;
    onEdit?: () => void;
    onDelete?: () => void | Promise<void>;
    renderMessage?: (parts: CommentParts) => ReactNode;
}
export declare function Comment(p: CommentProps): import("react").JSX.Element;
export interface CommentThreadProps<T> {
    children?: ReactNode;
    replies: ReadonlyArray<T>;
    getId: (reply: T) => string;
    renderReply: (reply: T) => ReactNode;
    total?: number;
    composer?: ReactNode;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    pagination?: ReactNode;
    replyLabel?: (count: number) => string;
    trigger?: ComponentProps<typeof CollapsibleTrigger>['render'];
}
export declare function CommentThread<T>(p: CommentThreadProps<T>): import("react").JSX.Element;
```
