import { useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "@kit/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@kit/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@kit/ui/alert-dialog";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@kit/ui/collapsible";
import { Item, ItemMedia, ItemContent } from "@kit/ui/item";
import { ActivityTime, IdentityView, DeliveryStatus, Format } from "./item";
import { uniqueActivities, type Actor, type Timestamp, type Delivery } from "./model";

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

function CommentMenu({ onEdit, onDelete }: Pick<CommentProps, "onEdit" | "onDelete">) {
  const { translate: t } = useContext(Format);
  const [open, show] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, fail] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  async function remove() {
    if (!onDelete || busy.current) return;
    busy.current = true;
    setPending(true);
    fail(false);
    try {
      await onDelete();
      show(false);
    } catch {
      fail(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              ref={trigger}
              aria-label={t("Comment actions")}
            />
          }
        >
          •••
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onEdit && <DropdownMenuItem onClick={onEdit}>{t("Edit comment")}</DropdownMenuItem>}
          {onDelete && (
            <DropdownMenuItem
              onClick={() => {
                fail(false);
                show(true);
              }}
            >
              {t("Delete comment")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {onDelete && (
        <AlertDialog
          open={open}
          onOpenChange={(value) => {
            if (!busy.current) show(value);
          }}
        >
          <AlertDialogContent finalFocus={trigger}>
            <AlertDialogTitle>{t("Delete comment?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("The comment will be removed from this discussion.")}
            </AlertDialogDescription>
            {error && <div role="alert">{t("Could not delete comment")}</div>}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>{t("Cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" disabled={pending} onClick={remove}>
                {t("Delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

export function Comment(p: CommentProps) {
  const { translate: t } = useContext(Format);
  if (p.deleted)
    return (
      <p className="relative bg-background py-2 ps-10 text-sm text-muted-foreground italic">
        {t("Comment deleted")}
      </p>
    );
  const parts: CommentParts = {
    avatar: p.avatar ?? <IdentityView actor={p.author} avatar />,
    header: (
      <div className="flex min-h-7 w-full min-w-0 flex-wrap items-center gap-x-2 text-sm">
        <IdentityView actor={p.author} />
        <ActivityTime value={p.createdAt} />
        {p.editedAt !== undefined && (
          <span className="text-xs text-muted-foreground">
            {t("Edited")} <ActivityTime value={p.editedAt} />
          </span>
        )}
        {p.metadata}
        {!p.status && (p.onEdit || p.onDelete) && (
          <div className="ms-auto">
            <CommentMenu {...p} />
          </div>
        )}
      </div>
    ),
    body: (
      <div className="min-w-0 text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]">
        {typeof p.children === "string" ? (
          <p className="whitespace-pre-wrap">{p.children}</p>
        ) : (
          p.children
        )}
        {p.attachments}
      </div>
    ),
    footer: p.status ? (
      <DeliveryStatus status={p.status} />
    ) : p.onReply || p.actions ? (
      <div className="flex flex-wrap items-center gap-2">
        {p.onReply && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="px-1 text-xs text-muted-foreground"
            onClick={p.onReply}
          >
            {t("Reply")}
          </Button>
        )}
        {p.actions}
      </div>
    ) : null,
  };
  return (
    <article className="min-w-0 py-3 group-data-[density=compact]/history:py-1.5 [overflow-wrap:anywhere]">
      {p.renderMessage ? (
        p.renderMessage(parts)
      ) : (
        <Item className="flex-nowrap items-start gap-2.5 border-0 p-0">
          <ItemMedia className="relative w-7 shrink-0 bg-background">{parts.avatar}</ItemMedia>
          <ItemContent className="min-w-0 gap-1">
            {parts.header}
            {parts.body}
            {parts.footer}
          </ItemContent>
        </Item>
      )}
    </article>
  );
}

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

export function CommentThread<T>(p: CommentThreadProps<T>) {
  const { translate: t } = useContext(Format);
  const [expanded, set] = useState(p.defaultOpen ?? true);
  const replies = uniqueActivities(p.replies, p.getId);
  const count = p.total ?? replies.length;
  return (
    <div className="min-w-0">
      {p.children ?? (
        <p className="relative bg-background py-2 text-sm text-muted-foreground">
          {t("Original comment unavailable")}
        </p>
      )}
      {(count > 0 || p.pagination) && (
        <Collapsible
          className="ms-5 min-w-0 ps-4"
          open={p.open ?? expanded}
          onOpenChange={(value) => {
            set(value);
            p.onOpenChange?.(value);
          }}
        >
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="group px-1 text-xs text-muted-foreground"
              />
            }
          >
            <span aria-hidden className="group-aria-expanded:rotate-90">
              ›
            </span>
            {p.replyLabel?.(count) ?? count + " " + t(count === 1 ? "reply" : "replies")}
          </CollapsibleTrigger>
          <CollapsibleContent>
            {replies.map((row) => (
              <div key={p.getId(row)}>{p.renderReply(row)}</div>
            ))}
            {p.pagination}
          </CollapsibleContent>
        </Collapsible>
      )}
      {p.composer}
    </div>
  );
}
