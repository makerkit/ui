# @kit/timeline

Generated with pnpm api-report.

```ts
export * from "./model";
export * from "./timeline";
export * from "./comment";
export { ActivityItem, ActivityChanges, ActivityTime, type ActivityItemProps, type ActivityFormat, } from "./item";

export type Timestamp = string | number | Date;
export type Actor = {
    kind: "former" | "unknown";
} | {
    kind: "external";
    name: string;
    verified: boolean;
} | {
    kind: "person" | "service" | "automation" | "system";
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
    kind: "created" | "archived" | "restored" | "deleted" | "self-assigned";
} | {
    kind: "comment";
    body: string;
    editedAt?: Timestamp;
} | {
    kind: "updated";
    fields?: readonly string[];
} | {
    kind: "assigned" | "reassigned" | "unassigned" | "status" | "imported";
    from?: string;
    to?: string;
} | {
    kind: "linked" | "unlinked" | "attachment-added" | "attachment-removed";
    target?: string;
} | {
    kind: "approval";
    decision: "requested" | "approved" | "rejected" | "reassigned";
} | {
    kind: "custom";
    description: string;
});
export interface Calendar {
    locale?: string;
    timeZone?: string;
    /** A shared SSR/client instant. Omit for absolute dates. */
    now?: Timestamp;
}
export declare function activityClock({ locale, timeZone, now }?: Calendar): {
    group(value: Timestamp, unit?: "day" | "month"): {
        key: string;
        label: string;
    };
    format(value: Timestamp): {
        iso: string;
        label: string;
        text: string;
    };
};
export declare function groupActivities<T, L>(items: readonly T[], group: (item: T) => {
    key: string;
    label: L;
}): {
    key: string;
    label: L;
    items: T[];
}[];
export declare function uniqueActivities<T>(items: readonly T[], getId: (item: T) => string): T[];
/** Replies can name another reply. Keep one visual indentation and tolerate missing parents. */
export declare function groupReplies<T extends Identity & {
    parentId?: string;
}>(items: readonly T[]): {
    id: string;
    root: T | undefined;
    replies: T[];
}[];
/** Incoming rows replace older revisions in place. Only unseen rows move to the requested edge. */
export declare function mergeActivities<T extends Identity>(current: readonly T[], incoming: readonly T[], edge?: "start" | "end"): T[];
export type Delivery = "pending" | "failed" | "unknown";
export interface ActivityState<T extends Identity> {
    scope: string;
    items: readonly T[];
    pending: readonly {
        requestId: string;
        item: T;
        status: Delivery;
    }[];
    deleted: ReadonlySet<string>;
    page?: string | undefined;
}
export declare function activityState<T extends Identity>(scope: string, items?: readonly T[]): ActivityState<T>;
export type ActivityAction<T> = {
    scope: string;
} & ({
    type: "begin";
    requestId: string;
    item: T;
} | {
    type: "failed" | "unknown" | "cancel";
    requestId: string;
} | {
    type: "confirm";
    requestId: string;
    item: T;
} | {
    type: "load";
    token: string;
} | {
    type: "page";
    token: string;
    items: readonly T[];
    edge?: "start" | "end";
} | {
    type: "live";
    items: readonly T[];
    edge?: "start" | "end";
} | {
    type: "remove";
    id: string;
});
/** Recreate state on access changes. Scope must include the navigation generation. */
export declare function reconcileActivity<T extends Identity>(state: ActivityState<T>, action: ActivityAction<T>): ActivityState<T>;

import { type ReactNode } from "react";
import { activityClock, type Actor, type Timestamp, type Delivery } from "./model";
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
    fields?: readonly string[] | undefined;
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

import { type ReactNode } from "react";
import { type Timestamp, type Activity, type Calendar } from "./model";
import { type ActivityFormat } from "./item";
export interface ActivityGroupProps {
    label: ReactNode;
    children: ReactNode;
    collapsible?: boolean;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
}
export declare function ActivityGroup({ label, children, collapsible, open, defaultOpen, onOpenChange, }: ActivityGroupProps): import("react").JSX.Element;
export declare function ActivityEvent({ event, subject, actions, }: {
    event: Activity;
    subject?: ReactNode;
    actions?: ReactNode;
}): import("react").JSX.Element;
export interface HistoryOptions extends Calendar {
    density?: "compact" | "comfortable";
    translate?: ActivityFormat["translate"];
    formatTimestamp?: ActivityFormat["formatTimestamp"];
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
    items: readonly T[];
    getId: (item: T) => string;
    getTimestamp: (item: T) => Timestamp;
    renderItem: (item: T) => ReactNode;
    groupBy?: "day" | "month" | false | ((item: T) => {
        key: string;
        label: ReactNode;
    });
    renderHeading?: (label: ReactNode) => ReactNode;
    /** Reverse only if input and display order differ. */
    reverse?: boolean;
}
export interface BuiltInProps extends Omit<ActivityListProps<Activity>, "getId" | "getTimestamp" | "renderItem"> {
    renderSubject?: (item: Activity) => ReactNode;
    renderActions?: (item: Activity) => ReactNode;
}
type History<T> = ActivityListProps<T> | BuiltInProps | (HistoryOptions & {
    children: ReactNode;
});
export declare function ActivityTimeline<T>(props: History<T>): import("react").JSX.Element;
export declare function ActivityFeed<T>(props: (ActivityListProps<T> | BuiltInProps) & {
    limit?: number;
    viewAll?: ReactNode;
}): import("react").JSX.Element;
export declare function ActivityFilters<K extends string>({ value, options, onChange, label, }: {
    value: K;
    options: readonly {
        value: K;
        label: string;
        icon?: ReactNode;
        count?: number;
    }[];
    onChange: (value: K) => void;
    label?: string;
}): import("react").JSX.Element;
export {};

import { type ReactNode } from "react";
import { type Actor, type Timestamp, type Delivery } from "./model";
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
    replies: readonly T[];
    getId: (reply: T) => string;
    renderReply: (reply: T) => ReactNode;
    total?: number;
    composer?: ReactNode;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    pagination?: ReactNode;
    replyLabel?: (count: number) => string;
}
export declare function CommentThread<T>(p: CommentThreadProps<T>): import("react").JSX.Element;
```
