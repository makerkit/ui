"use client";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  Composer,
  type ComposerProps,
  type AttachmentReference,
  type FileDraft,
  type EditorDocument,
} from "@kit/editor";
import { AttachmentTray } from "@kit/editor/attachments";
import { RichText } from "@kit/editor/render";
import { fromText, composerValue } from "@kit/editor/model";
import {
  Comment,
  CommentThread,
  activityState,
  groupReplies,
  reconcileActivity,
  type Delivery,
  type ActivityAction,
} from "@kit/timeline";
import { Button } from "@kit/ui/button";
import { Download, Paperclip } from "lucide-react";
import { attachments, directory, sources, delay } from "../editor-preview/fixtures";
import { FileLink, message } from "./host";
import { me, notes, now, seedFiles, type Note, type Scenario, type Audience } from "./records";

type Target = { kind: "reply" | "edit"; note: Note };
type Draft = { document?: EditorDocument; files?: FileDraft[] };
const allowed = new Map(
  directory.map((person) => [person.entityType + ":" + person.id, person.label]),
);
function Body({ note, access }: { note: Note; access: boolean }) {
  return (
    <RichText
      value={note.value.document}
      renderMention={(ref) => {
        const label = access && allowed.get(ref.entityType + ":" + ref.id);
        return label ? (
          <strong className="rounded bg-accent px-1 text-accent-foreground">
            {ref.trigger}
            {label}
          </strong>
        ) : (
          "Unavailable"
        );
      }}
      renderImage={() => "Image unavailable"}
    />
  );
}

function download(reference: AttachmentReference, files: Map<string, Blob>) {
  const blob = files.get(reference.id);
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = reference.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useDiscussion(scope: string, scenario: Scenario, access: boolean) {
  const [state, set] = useState(() => activityState(scope, notes(scenario)));
  const [store] = useState(() => new Map(seedFiles));
  const [mode, choose] = useState<"success" | "failure" | "unknown" | "early">("success");
  const [target, select] = useState<Target>();
  const [audience, change] = useState<Audience>(scenario === "support" ? "customer" : "team");
  const drafts = useRef(new Map<string, Draft>());
  const [, refreshFiles] = useState(0);
  const [uncertain, hold] = useState<string>();
  // The fixture stores committed responses separately from the visible history.
  const receipts = useRef(new Map<string, Note>());
  const [busy, lock] = useState(false);
  const [reset, bump] = useState(0);
  const [conflict, warn] = useState(false);
  const versions = useRef(new Map<string, number>());
  const last = useRef<HTMLElement | null>(null);
  const composer = useRef<HTMLDivElement>(null);
  const support = scenario === "support";
  const key = JSON.stringify([
    scope,
    target?.kind,
    target?.note.id,
    target?.note.revision,
    audience,
  ]);
  const draft = drafts.current.get(key);
  const readOnly = !access || busy || !!uncertain;
  function update(patch: Draft) {
    drafts.current.set(key, { ...drafts.current.get(key), ...patch });
    if (patch.files) refreshFiles((n) => n + 1);
  }
  function apply(action: ActivityAction<Note>) {
    set((current) => reconcileActivity(current, action));
  }
  function cancel() {
    if (target?.kind === "edit") drafts.current.delete(key);
    select(undefined);
    warn(false);
    if (last.current?.isConnected) last.current.focus();
  }
  function start(kind: Target["kind"], note: Note) {
    if (readOnly) return;
    last.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (support) change(note.audience);
    select({ kind, note });
    requestAnimationFrame(() => composer.current?.scrollIntoView({ block: "nearest" }));
  }
  function confirmed(note: Note) {
    apply({ scope, type: "confirm", requestId: note.requestId!, item: note });
    drafts.current.delete(key);
    hold(undefined);
    bump((n) => n + 1);
    cancel();
  }
  const submit: ComposerProps["onSubmit"] = async (value, { requestId, signal }) => {
    const edit = target?.kind === "edit" ? target.note : undefined;
    const reply = target?.kind === "reply" ? target.note : undefined;
    const revision = edit?.revision ?? 0;
    const item: Note = edit
      ? {
          ...edit,
          revision: revision + 1,
          editedAt: now,
          requestId,
          value: { ...value, attachments: edit.value.attachments },
        }
      : {
          id: "comment-" + requestId,
          revision: 1,
          requestId,
          author: me,
          mine: true,
          createdAt: now,
          value,
          audience,
          ...(reply ? { parentId: reply.id } : {}),
        };
    lock(true);
    if (!edit) {
      for (const row of state.pending)
        if (row.status === "failed" && row.requestId !== requestId)
          apply({ scope, type: "cancel", requestId: row.requestId });
      apply({ type: "begin", scope, requestId, item });
    }
    choose("success");
    try {
      await delay(400);
      signal.throwIfAborted();
      if (edit && revision !== (versions.current.get(edit.id) ?? 0)) {
        warn(true);
        throw Error("Stale edit");
      }
      if (mode === "failure") {
        apply({ type: "failed", scope, requestId });
        throw Error("Rejected");
      }
      versions.current.set(item.id, item.revision!);
      if (mode === "unknown") {
        receipts.current.set(requestId, item);
        hold(requestId);
        apply({ type: "unknown", scope, requestId });
        return "unknown" as const;
      }
      if (mode === "early") {
        apply({ type: "live", scope, items: [item, item] });
        await delay(550);
        signal.throwIfAborted();
      }
      confirmed(item);
    } finally {
      if (!signal.aborted) lock(false);
    }
  };
  const pending = state.pending[0];
  function files(references: AttachmentReference[]) {
    if (!access && references.length) return <span>File unavailable</span>;
    return (
      <AttachmentTray
        files={references.map((reference) => ({ key: reference.id, reference }))}
        renderItem={({ reference }) => {
          if (!reference || !store.has(reference.id)) return <span>File unavailable</span>;
          return (
            <FileLink>
              <button
                type="button"
                className="flex max-w-full min-w-0 items-center gap-2 rounded-sm text-start hover:underline focus-visible:ring-2"
                onClick={() => download(reference, store)}
              >
                <Paperclip className="size-3.5 shrink-0" />
                <span className="truncate">{reference.name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {Math.ceil(reference.size / 1024)} KB
                </span>
                <Download className="size-3.5 shrink-0" />
              </button>
            </FileLink>
          );
        }}
      />
    );
  }
  function comment(note: Note, status?: Delivery): ReactNode {
    return (
      <Comment
        author={note.author}
        createdAt={note.createdAt}
        editedAt={note.editedAt}
        deleted={!!note.deleted}
        metadata={
          support ? (
            <strong className="text-xs">
              {note.audience === "customer" ? "Customer conversation" : "Internal note · Team only"}
            </strong>
          ) : null
        }
        {...(support && message ? { renderMessage: message } : {})}
        {...(status ? { status } : {})}
        {...(!readOnly && !status ? { onReply: () => start("reply", note) } : {})}
        {...(!readOnly && note.mine && !status
          ? {
              onEdit: () => start("edit", note),
              onDelete: () => {
                if ((versions.current.get(note.id) ?? 0) !== note.revision)
                  throw Error("Stale deletion");
                versions.current.set(note.id, note.revision + 1);
                apply({
                  type: "live",
                  scope,
                  items: [
                    {
                      ...note,
                      revision: note.revision + 1,
                      deleted: true,
                      value: composerValue(fromText("")),
                    },
                  ],
                });
                if (target?.note.id === note.id) cancel();
              },
            }
          : {})}
        attachments={files(note.value.attachments)}
      >
        <Body note={note} access={access} />
      </Comment>
    );
  }
  const threads = useMemo(
    () => groupReplies([...state.items, ...state.pending.map((row) => row.item)]),
    [state],
  );
  const label =
    target?.kind === "edit"
      ? "Save changes"
      : support
        ? audience === "team"
          ? "Add internal note"
          : "Reply to customer"
        : target
          ? "Send reply"
          : "Comment";
  const editor = access ? (
    <div ref={composer} className="mb-4 min-w-0 space-y-2">
      {support && !target && (
        <div className="flex flex-wrap gap-2">
          {(["customer", "team"] as const).map((option) => (
            <Button
              key={option}
              size="sm"
              variant={audience === option ? "secondary" : "ghost"}
              aria-pressed={audience === option}
              disabled={readOnly}
              onClick={() => change(option)}
            >
              {option === "customer" ? "Public reply" : "Internal note"}
            </Button>
          ))}
        </div>
      )}
      {target && (
        <p className="text-sm font-medium">
          {target.kind === "edit"
            ? "Editing comment"
            : "Replying to " +
              ("name" in target.note.author ? target.note.author.name : "former member")}
        </p>
      )}
      {support && (
        <p className="text-xs text-muted-foreground">
          {audience === "team" ? "Visible to teammates only" : "Visible to the customer"}
        </p>
      )}
      {conflict && <p role="alert">Comment changed. Cancel and reopen to review.</p>}
      <Composer
        key={key}
        scopeKey={key}
        resetKey={reset}
        autoFocus={!!target}
        {...(draft?.document
          ? { defaultValue: draft.document }
          : target?.kind === "edit"
            ? { defaultValue: target.note.value.document }
            : {})}
        label={label}
        submitLabel={label}
        disabled={busy || !!uncertain}
        placeholder={support ? label + "…" : "Write a comment… Use @ to mention"}
        minHeight={64}
        maxLength={5000}
        showCount={false}
        mentions={sources}
        onChange={(document) => update({ document })}
        {...(target ? { onCancel: cancel } : {})}
        {...(target?.kind === "edit"
          ? {}
          : {
              attachments: {
                ...attachments,
                deferred: true,
                value: draft?.files ?? [],
                onChange: (files: FileDraft[]) => update({ files }),
                async upload(file, context) {
                  await attachments.upload(file, context);
                  const id = crypto.randomUUID();
                  store.set(id, file);
                  return id;
                },
              },
            })}
        {...(support
          ? {
              actions: ({ insertText }) => (
                <Button
                  size="sm"
                  type="button"
                  variant="ghost"
                  onClick={() => insertText("Thanks for reaching out. ")}
                >
                  Greeting
                </Button>
              ),
            }
          : {})}
        onSubmit={submit}
      />
      {uncertain && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const received = receipts.current.get(uncertain);
            if (received) {
              confirmed(received);
              receipts.current.delete(uncertain);
            }
          }}
        >
          Check delivery
        </Button>
      )}
      {pending?.status === "failed" && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => apply({ scope, type: "cancel", requestId: pending.requestId })}
        >
          Dismiss failed activity
        </Button>
      )}
      <details className="text-xs text-muted-foreground">
        <summary className="w-fit cursor-pointer">Delivery simulation</summary>
        <div className="mt-1 flex flex-wrap gap-1">
          {(["failure", "unknown", "early", "success"] as const).map((result) => (
            <Button
              key={result}
              size="sm"
              variant={mode === result ? "secondary" : "ghost"}
              disabled={readOnly}
              onClick={() => choose(result)}
            >
              {
                {
                  failure: "Fail next",
                  unknown: "Unknown outcome",
                  early: "Duplicate live event",
                  success: "Confirm",
                }[result]
              }
            </Button>
          ))}
          {target?.kind === "edit" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const next = {
                  ...target.note,
                  revision: (target.note.revision ?? 0) + 1,
                  value: composerValue(fromText("Edited elsewhere")),
                };
                versions.current.set(next.id, next.revision);
                apply({ scope, type: "live", items: [next] });
              }}
            >
              Remote edit
            </Button>
          )}
        </div>
      </details>
    </div>
  ) : (
    <p className="py-3 text-muted-foreground">Read only</p>
  );
  return {
    editor,
    files,
    threads: threads.map(({ id, root, replies }) => ({
      kind: "thread" as const,
      id,
      actor: root?.author,
      createdAt: root?.createdAt ?? replies[0]!.createdAt,
      content: (
        <CommentThread
          replies={replies}
          getId={(row) => row.id}
          renderReply={(row) => comment(row, row === pending?.item ? pending.status : undefined)}
        >
          {root && comment(root, root === pending?.item ? pending.status : undefined)}
        </CommentThread>
      ),
    })),
  };
}
