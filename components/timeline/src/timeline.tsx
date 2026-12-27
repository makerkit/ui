import { memo, useContext, useMemo, useState, type ReactNode } from "react";
import { ItemGroup, ItemSeparator } from "@kit/ui/item";
import { Button } from "@kit/ui/button";
import { Skeleton } from "@kit/ui/skeleton";
import { Separator } from "@kit/ui/separator";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@kit/ui/collapsible";
import { Tabs, TabsList, TabsTrigger } from "@kit/ui/tabs";
import {
  activityClock,
  mergeActivities,
  groupActivities,
  uniqueActivities,
  type Timestamp,
  type Activity,
  type Calendar,
} from "./model";
import { ActivityItem, ActivityChanges, Format, type ActivityFormat } from "./item";
import { Comment } from "./comment";
import { AnchoredList } from "./anchor";

export interface ActivityGroupProps {
  label: ReactNode;
  children: ReactNode;
  collapsible?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ActivityGroup({
  label,
  children,
  collapsible,
  open,
  defaultOpen = true,
  onOpenChange,
}: ActivityGroupProps) {
  const [local, set] = useState(defaultOpen);
  const header = (
    <div className="flex min-w-0 items-center gap-3 py-3 text-xs font-medium text-muted-foreground [overflow-wrap:anywhere]">
      {collapsible ? (
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="group h-auto max-w-full px-0 text-xs whitespace-normal"
            />
          }
        >
          <span aria-hidden className="group-aria-expanded:rotate-90">
            ›
          </span>
          {label}
        </CollapsibleTrigger>
      ) : (
        label
      )}
      <Separator className="min-w-3 flex-1" />
    </div>
  );
  if (!collapsible)
    return (
      <section>
        {header}
        {children}
      </section>
    );
  return (
    <Collapsible
      open={open ?? local}
      onOpenChange={(value) => {
        set(value);
        onOpenChange?.(value);
      }}
    >
      {header}
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

// Memoize built-in rows while preserving caller-controlled renders.
const DefaultEvent = memo(ActivityEvent);

function Description({ event }: { event: Activity }) {
  const { translate: t } = useContext(Format);
  switch (event.kind) {
    case "created":
      return t("created");
    case "deleted":
      return t("deleted");
    case "restored":
      return t("restored");
    case "archived":
      return t("archived");
    case "updated":
      return <ActivityChanges fields={event.fields} />;
    case "status":
    case "imported":
    case "assigned":
    case "reassigned":
    case "unassigned": {
      const phrase = {
        status: "changed status",
        imported: "imported a status",
        assigned: "assigned the record",
        reassigned: "reassigned the record",
        unassigned: "removed the owner",
      };
      return (
        <>
          {t(phrase[event.kind])}
          {event.from && (
            <>
              {" "}
              {t("from")} <span className="text-foreground">{event.from}</span>
            </>
          )}
          {event.to && (
            <>
              {" "}
              {t("to")} <span className="font-medium text-foreground">{event.to}</span>
            </>
          )}
        </>
      );
    }
    case "self-assigned":
      return t("assigned themselves");
    case "linked":
    case "unlinked":
      return (
        <>
          {t(event.kind)} {event.target ?? t("a record")}
        </>
      );
    case "attachment-added":
    case "attachment-removed":
      return (
        <>
          {t(event.kind === "attachment-added" ? "attached" : "removed")}{" "}
          {event.target ?? t("a file")}
        </>
      );
    case "approval":
      return t(
        {
          requested: "requested approval",
          approved: "approved the request",
          rejected: "rejected the request",
          reassigned: "reassigned approval",
        }[event.decision],
      );
    case "custom":
      return event.description;
    default:
      return t("updated the record");
  }
}

export function ActivityEvent({
  event,
  subject,
  actions,
}: {
  event: Activity;
  subject?: ReactNode;
  actions?: ReactNode;
}) {
  const { translate: t } = useContext(Format);
  const target = subject ?? event.subject;
  if (event.kind === "comment")
    return (
      <Comment
        author={event.actor}
        createdAt={event.createdAt}
        editedAt={event.editedAt}
        actions={actions}
        metadata={target}
      >
        {event.body}
      </Comment>
    );
  const lifecycle = ["created", "archived", "restored", "deleted"].includes(event.kind);
  return (
    <ActivityItem actor={event.actor} timestamp={event.createdAt} actions={actions}>
      <Description event={event} />{" "}
      {target ? (
        <span className="font-medium text-foreground">
          {!lifecycle && t("on")} {target}
        </span>
      ) : lifecycle ? (
        t("the record")
      ) : null}
    </ActivityItem>
  );
}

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
  newActivity?: { count: number; show: () => void; label?: string };
  className?: string;
}

export interface ActivityListProps<T> extends HistoryOptions {
  items: readonly T[];
  getId: (item: T) => string;
  getTimestamp: (item: T) => Timestamp;
  renderItem: (item: T) => ReactNode;
  groupBy?: "day" | "month" | false | ((item: T) => { key: string; label: ReactNode });
  renderHeading?: (label: ReactNode) => ReactNode;
  /** Reverse only if input and display order differ. */
  reverse?: boolean;
}

export interface BuiltInProps extends Omit<
  ActivityListProps<Activity>,
  "getId" | "getTimestamp" | "renderItem"
> {
  renderSubject?: (item: Activity) => ReactNode;
  renderActions?: (item: Activity) => ReactNode;
}

type History<T> = ActivityListProps<T> | BuiltInProps | (HistoryOptions & { children: ReactNode });
const original = (label: string) => label;
function content<T>(p: History<T>, format: ActivityFormat, feed: boolean, limit?: number) {
  if ("children" in p) return p.children;
  function list<R>(rows: ActivityListProps<R>) {
    const values = uniqueActivities(rows.items, rows.getId);
    if (rows.reverse) values.reverse();
    const items = values.slice(0, limit);
    if (!items.length) return null;
    const by = rows.groupBy ?? (feed ? false : "day");
    const groups = groupActivities(items, (row) =>
      typeof by === "function"
        ? by(row)
        : by
          ? format.clock.group(rows.getTimestamp(row), by)
          : { key: "all", label: null },
    );
    const occurrences = new Map<string, number>();
    return groups.map((group) => {
      const occurrence = occurrences.get(group.key) ?? 0;
      occurrences.set(group.key, occurrence + 1);
      const children = (
        <ItemGroup
          key={group.key}
          className="relative gap-0 has-data-[size=sm]:gap-0 has-data-[size=xs]:gap-0"
        >
          {group.items.map((row, index) => (
            <div
              role="listitem"
              key={rows.getId(row)}
              data-activity=""
              className="relative min-w-0"
            >
              {!feed && group.items.length > 1 && (
                <span
                  aria-hidden
                  className={
                    "absolute start-3.5 w-px bg-border " +
                    (index === 0 ? "top-5" : "top-0") +
                    " " +
                    (index === group.items.length - 1 ? "bottom-[calc(100%-1.25rem)]" : "bottom-0")
                  }
                />
              )}
              <div className="relative">{rows.renderItem(row)}</div>
              {feed && index < group.items.length - 1 && <ItemSeparator className="my-0" />}
            </div>
          ))}
        </ItemGroup>
      );
      return by ? (
        <ActivityGroup
          key={group.key + "-" + occurrence}
          label={rows.renderHeading?.(group.label) ?? group.label}
        >
          {children}
        </ActivityGroup>
      ) : (
        children
      );
    });
  }
  if ("getId" in p) return list(p);
  return list<Activity>({
    ...p,
    items: mergeActivities<Activity>([], p.items),
    getId: (item) => item.id,
    getTimestamp: (item) => item.createdAt,
    renderItem: (event) => (
      <DefaultEvent
        event={event}
        subject={p.renderSubject?.(event)}
        actions={p.renderActions?.(event)}
      />
    ),
  });
}

function HistoryView<T>({
  options: p,
  feed = false,
  limit,
}: {
  options: History<T>;
  feed?: boolean;
  limit?: number | undefined;
}) {
  const { locale = "en-US", timeZone = "UTC", now, translate: t = original, formatTimestamp } = p;
  const format = useMemo(
    () => ({
      locale,
      clock: activityClock({ locale, timeZone, ...(now !== undefined ? { now } : {}) }),
      translate: t,
      formatTimestamp,
    }),
    [locale, timeZone, now, t, formatTimestamp],
  );
  const body = content(p, format, feed, limit);
  return (
    <Format.Provider value={format}>
      <div
        className={"group/history min-w-0 text-sm " + (p.className ?? "")}
        data-density={p.density ?? (feed ? "compact" : "comfortable")}
      >
        {p.composer}
        {p.filters}
        {p.newActivity && p.newActivity.count > 0 && (
          <div className="sticky top-1 z-10 flex justify-center">
            <Button type="button" size="sm" onClick={p.newActivity.show}>
              {p.newActivity.label ??
                p.newActivity.count +
                  " " +
                  t(p.newActivity.count === 1 ? "new activity" : "new activities")}
            </Button>
          </div>
        )}
        <AnchoredList>{body}</AnchoredList>
        {!body && !p.loading && !p.error && (
          <div className="py-8 text-center text-muted-foreground">
            {p.empty ?? t("No activity yet")}
          </div>
        )}
        {p.loading && (
          <div role="status" className="space-y-3 py-3">
            <span className="sr-only">{t("Loading activity")}</span>
            <Skeleton className="h-6 w-3/4 motion-reduce:animate-none" />
            <Skeleton className="h-6 w-1/2 motion-reduce:animate-none" />
          </div>
        )}
        {p.error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 py-3">
            {p.error}
            {p.onRetry && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={p.loading}
                onClick={p.onRetry}
              >
                {t("Retry")}
              </Button>
            )}
          </div>
        )}
        {p.onLoadMore && !p.error && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="my-2 w-full"
            disabled={p.loading}
            onClick={p.onLoadMore}
          >
            {p.loadMoreLabel ?? t("Load older activity")}
          </Button>
        )}
        {p.navigation}
      </div>
    </Format.Provider>
  );
}

export function ActivityTimeline<T>(props: History<T>) {
  return <HistoryView options={props} />;
}

export function ActivityFeed<T>(
  props: (ActivityListProps<T> | BuiltInProps) & { limit?: number; viewAll?: ReactNode },
) {
  return (
    <>
      <HistoryView options={props} feed limit={props.limit} />
      {props.viewAll}
    </>
  );
}

export function ActivityFilters<K extends string>({
  value,
  options,
  onChange,
  label = "Activity categories",
}: {
  value: K;
  options: readonly { value: K; label: string; icon?: ReactNode; count?: number }[];
  onChange: (value: K) => void;
  label?: string;
}) {
  return (
    <Tabs
      className="min-w-0 overflow-x-auto py-1"
      value={value}
      onValueChange={(next) => {
        const match = options.find((option) => option.value === next);
        if (match) onChange(match.value);
      }}
    >
      <TabsList variant="line" aria-label={label}>
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            className="px-2 text-xs text-muted-foreground"
          >
            {option.icon}
            {option.label}
            {option.count !== undefined && (
              <span className="text-muted-foreground tabular-nums">{option.count}</span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
