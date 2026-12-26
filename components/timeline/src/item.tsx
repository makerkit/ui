import { createContext, useContext, type ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@kit/ui/avatar";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@kit/ui/item";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@kit/ui/collapsible";
import { Button } from "@kit/ui/button";
import { activityClock, type Actor, type Timestamp, type Delivery } from "./model";

export interface ActivityFormat {
  clock: ReturnType<typeof activityClock>;
  locale: string;
  translate: (label: string) => string;
  formatTimestamp?: ((timestamp: Timestamp) => ReactNode) | undefined;
}

export const Format = createContext<ActivityFormat>({
  clock: activityClock(),
  locale: "en-US",
  translate: (s) => s,
});

export function ActivityTime({ value }: { value: Timestamp }) {
  const { clock, formatTimestamp } = useContext(Format);
  const { iso, label, text } = clock.format(value);
  return (
    <time
      dateTime={iso}
      title={label}
      aria-label={label}
      className="text-xs font-normal text-muted-foreground tabular-nums"
    >
      {formatTimestamp?.(value) ?? text}
    </time>
  );
}

export function IdentityView({
  actor,
  avatar = false,
}: {
  actor?: Actor | undefined;
  avatar?: boolean;
}) {
  const { translate: t } = useContext(Format);
  const name =
    actor && actor.kind !== "former" && actor.kind !== "unknown" && "name" in actor
      ? actor.name
      : t(actor?.kind === "former" ? "Former member" : "Unknown actor");
  if (avatar)
    return (
      <Avatar aria-hidden className="size-7">
        {actor &&
          actor.kind !== "former" &&
          actor.kind !== "unknown" &&
          "image" in actor &&
          actor.image && <AvatarImage alt="" src={actor.image} />}
        <AvatarFallback className="text-[11px] font-medium text-foreground">
          {name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => Array.from(word)[0])
            .join("")
            .toUpperCase()}
        </AvatarFallback>
      </Avatar>
    );
  return (
    <span className="font-medium text-foreground">
      {name}
      {actor?.kind === "external" && !actor.verified && (
        <span className="ms-1 text-xs font-semibold text-destructive">
          ({t("Sender not verified")})
        </span>
      )}
    </span>
  );
}

export function DeliveryStatus({ status }: { status: Delivery | undefined }) {
  const { translate: t } = useContext(Format);
  if (!status) return null;
  return (
    <span
      role="status"
      className={status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
    >
      {t(
        status === "pending"
          ? "Sending…"
          : status === "failed"
            ? "Delivery failed"
            : "Delivery unknown",
      )}
    </span>
  );
}

export function ActivityChanges({
  fields,
  summary,
  children,
}: {
  fields?: readonly string[] | undefined;
  summary?: ReactNode;
  children?: ReactNode;
}) {
  const { locale, translate: t } = useContext(Format);
  const label =
    summary ??
    (fields?.length ? (
      <>
        {t("updated")} {new Intl.ListFormat(locale).format(fields)}
      </>
    ) : (
      t("updated the record")
    ));
  if (children == null) return <>{label}</>;
  return (
    <Collapsible className="min-w-0 flex-1">
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="group h-auto max-w-full justify-start px-0 text-start whitespace-normal"
          />
        }
      >
        {label}
        <span aria-hidden className="group-aria-expanded:rotate-90">
          ›
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="py-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}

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

export function ActivityItem({
  actor,
  avatar,
  timestamp,
  icon,
  children,
  description,
  metadata,
  actions,
  footer,
  details,
  status,
}: ActivityItemProps) {
  const { translate: t } = useContext(Format);
  return (
    <Item className="min-w-0 flex-nowrap items-start gap-2.5 border-0 px-0 py-2 group-data-[density=compact]/history:py-1 [overflow-wrap:anywhere]">
      <ItemMedia className="relative grid size-7 shrink-0 place-items-center rounded-full bg-background text-muted-foreground [&_svg]:size-4">
        {icon ??
          avatar ??
          (actor ? (
            <IdentityView avatar actor={actor} />
          ) : (
            <span aria-hidden className="size-2 rounded-full bg-muted-foreground/60" />
          ))}
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0.5">
        <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
          <ItemTitle className="block min-w-0 flex-1 basis-36 overflow-visible font-normal leading-5 text-muted-foreground line-clamp-none">
            {actor && (
              <>
                <IdentityView actor={actor} />{" "}
              </>
            )}
            {children}
          </ItemTitle>
          {metadata}
          {timestamp !== undefined && <ActivityTime value={timestamp} />}
          {actions && <ItemActions>{actions}</ItemActions>}
        </div>
        {description && (
          <ItemDescription className="line-clamp-none">{description}</ItemDescription>
        )}
        {details != null && (
          <ActivityChanges summary={t("View details")}>{details}</ActivityChanges>
        )}
        <DeliveryStatus status={status} />
        {footer}
      </ItemContent>
    </Item>
  );
}
