import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { registerMarkdownShortcuts } from "@lexical/markdown";
import { LinkNode } from "@lexical/link";
import {
  $getSelection,
  $getRoot,
  $isRangeSelection,
  KEY_ENTER_COMMAND,
  COMMAND_PRIORITY_HIGH,
  KEY_DOWN_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
} from "lexical";
import { mergeRegister } from "@lexical/utils";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText } from "@kit/ui/input-group";
import { Button } from "@kit/ui/button";
import { ArrowUp, ImagePlus, LoaderCircle, Maximize2, Minimize2 } from "lucide-react";
import { safeHref, type EditorDocument } from "./model";
import { typography } from "./tree";
import { transforms } from "./transforms";
import { registerClipboard } from "./clipboard";
import { CharacterCount } from "./count";
import { useDraft } from "./draft";
import { useSubmit } from "./submit";
import { EditorToolbar, FloatingToolbar, LinkEditor, blockCommands } from "./toolbar";
import type { SurfaceProps, EditorActions } from "./types";
import type { FileHandle } from "./files";
const Suggestions = lazy(() => import("./suggestions"));
const Files = lazy(() => import("./files"));
const Images = lazy(() => import("./images"));
const identity = (s: string) => s;
export function Surface(p: SurfaceProps & { initial: EditorDocument; reset: () => void }) {
  const [editor] = useLexicalComposerContext();
  const files = useRef<FileHandle>(null);
  const [hasFiles, attached] = useState(false);
  const [expanded, expand] = useState(false);
  const [link, open] = useState(false);
  const [image, show] = useState(false);
  const [format, toggle] = useState(false);
  const menu = useRef(false);
  const id = useId();
  const t = p.translate ?? identity;
  const composer = !!p.onSubmit;
  const locked = !!(p.disabled || p.readOnly);
  const draft = useDraft(editor, p);
  const over = p.maxLength !== undefined && draft.length > p.maxLength;
  const submission = useSubmit(
    p,
    draft,
    files,
    locked ||
      image ||
      !!p.error ||
      draft.invalid ||
      over ||
      (draft.empty && !hasFiles) ||
      !!draft.remote,
  );
  const frozen = submission.pending || submission.status === "unknown";
  const error =
    p.error ||
    (draft.invalid
      ? t("Invalid or unsupported content")
      : over
        ? t("Character limit exceeded")
        : submission.status === "failed"
          ? t("Could not send. Review your draft and retry.")
          : submission.status === "unknown"
            ? t("Delivery unknown. Check the server before retrying.")
            : "");
  const live = useRef({ p, submission });
  live.current = { p, submission };
  useEffect(() => editor.setEditable(!locked), [editor, locked]);
  useEffect(() => {
    const form = editor.getRootElement()?.closest("form");
    const reset = () => live.current.p.reset();
    form?.addEventListener("reset", reset);
    if (p.autoFocus && !locked) editor.focus();
    p.onReady?.(editor);
    return mergeRegister(
      () => form?.removeEventListener("reset", reset),
      registerMarkdownShortcuts(editor, transforms(!!p.codeBlocks)),
      editor.registerNodeTransform(LinkNode, (node) => {
        if (!safeHref(node.getURL(), live.current.p.links)) {
          for (const child of node.getChildren()) node.insertBefore(child);
          node.remove();
        }
      }),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (e) => {
          if (e.isComposing || editor.isComposing() || e.keyCode === 229) return e.key === "Enter";
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && editor.isEditable()) {
            e.preventDefault();
            open(true);
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (e) => {
          const { p, submission } = live.current;
          if (
            !p.onSubmit ||
            !e ||
            e.shiftKey ||
            e.isComposing ||
            editor.isComposing() ||
            e.keyCode === 229
          )
            return false;
          if (!e.metaKey && !e.ctrlKey && p.keyboard !== "message") return false;
          e.preventDefault();
          if (!menu.current) void submission.submit();
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor]);
  useEffect(
    () =>
      registerClipboard(editor, p, (items) => {
        if (!frozen) files.current?.add(items);
      }),
    [editor, p.pasteMention, frozen],
  );
  const actions: EditorActions = {
    editor,
    openLink: () => open(true),
    insertText: (text) =>
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) selection.insertText(text);
        else $getRoot().selectEnd().insertText(text);
      }),
  };
  const toolbar = p.toolbar ?? (composer ? "none" : p.preset === "document" ? "fixed" : "floating");
  const Custom = typeof toolbar === "function" ? toolbar : null;
  const controls = {
    ...actions,
    t,
    code: !!p.codeBlocks,
    ...(p.images ? { openImage: () => show(true) } : {}),
  };
  const placeholder = p.placeholder ?? t(composer ? "Write a comment…" : "Start writing…");
  return (
    <div
      className={
        (expanded
          ? "fixed inset-0 z-50 overflow-auto bg-background p-3 md:p-12 "
          : "relative min-w-0 ") + (p.className ?? "")
      }
      onKeyDown={(e) => {
        if (expanded && e.key === "Escape" && !e.defaultPrevented) {
          e.stopPropagation();
          expand(false);
        }
      }}
    >
      <InputGroup
        data-disabled={p.disabled}
        className={
          "h-auto flex-col items-stretch has-disabled:bg-transparent has-disabled:opacity-100 dark:has-disabled:bg-input/30 " +
          (p.disabled ? "opacity-60" : "")
        }
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!e.defaultPrevented && e.dataTransfer.files.length) {
            e.preventDefault();
            if (!locked && !frozen) files.current?.add(Array.from(e.dataTransfer.files));
          }
        }}
      >
        {!locked && (
          <div className="flex w-full flex-wrap items-center">
            {(toolbar === "fixed" || toolbar === "both" || (p.toolbar !== "none" && format)) && (
              <EditorToolbar {...controls} compact={composer} />
            )}
            {Custom && <Custom {...actions} />}
            {!composer && p.actions?.(actions)}
            {!composer && toolbar === "floating" && p.images && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t("Image")}
                className="ms-auto me-1 mt-1"
                onClick={() => show(true)}
              >
                <ImagePlus />
              </Button>
            )}
            {!composer && (toolbar === "fixed" || toolbar === "both") && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="ms-auto me-1"
                aria-label={t(expanded ? "Collapse" : "Expand")}
                onClick={() => expand(!expanded)}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </Button>
            )}
          </div>
        )}
        <div className="relative w-full min-w-0">
          <ContentEditable
            id={p.id ?? id}
            aria-label={p.label ?? placeholder}
            data-slot="input-group-control"
            aria-placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={
              [p.describedBy, error ? id + "-error" : ""].filter(Boolean).join(" ") || undefined
            }
            aria-multiline
            aria-readonly={locked}
            aria-disabled={p.disabled}
            tabIndex={p.disabled ? -1 : 0}
            className={
              typography +
              " w-full overflow-y-auto px-3 py-2.5 outline-none " +
              (p.preset === "document" ? "space-y-3 px-5 text-base" : "space-y-1 text-sm")
            }
            style={{
              minHeight: expanded
                ? "75vh"
                : (p.minHeight ?? (composer ? 46 : p.preset === "document" ? 360 : 120)),
              maxHeight: expanded ? "none" : (p.maxHeight ?? (composer ? 240 : 560)),
            }}
            placeholder={
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-3 top-2.5 truncate text-sm leading-relaxed text-muted-foreground"
              >
                {placeholder}
              </div>
            }
          />
        </div>
        {!locked && (
          <Suspense fallback={null}>
            {(p.mentions || p.commands) && (
              <Suggestions
                sources={p.mentions}
                trigger={p.commandTrigger ?? "/"}
                commands={[...blockCommands(controls), ...(p.commands ?? [])]}
                slash={!!p.commands}
                menu={menu}
                t={t}
              />
            )}
            {(toolbar === "floating" ||
              toolbar === "both" ||
              (composer && p.toolbar !== "none")) && (
              <FloatingToolbar {...controls}>{p.selectionActions?.(actions)}</FloatingToolbar>
            )}
            {p.images && image && <Images options={p.images} close={() => show(false)} t={t} />}
          </Suspense>
        )}
        {composer && !locked && (
          <InputGroupAddon
            align="block-end"
            className="flex-wrap gap-1 px-2"
            onClick={(e) => {
              if (e.target === e.currentTarget) editor.focus();
            }}
          >
            {p.toolbar !== "none" && (
              <InputGroupButton
                aria-label={t("Formatting")}
                aria-pressed={format}
                className="font-serif text-base aria-pressed:bg-muted"
                size="icon-sm"
                onClick={() => toggle(!format)}
              >
                Aa
              </InputGroupButton>
            )}
            {p.mentions && (
              <InputGroupButton
                size="icon-sm"
                aria-label={t("Mention")}
                onClick={() =>
                  actions.insertText(
                    (Array.isArray(p.mentions)
                      ? p.mentions[0]?.trigger
                      : (p.mentions as import("./types").MentionSource).trigger) ?? "@",
                  )
                }
              >
                @
              </InputGroupButton>
            )}
            {p.images && (
              <InputGroupButton size="icon-sm" aria-label={t("Image")} onClick={() => show(true)}>
                <ImagePlus />
              </InputGroupButton>
            )}
            {p.attachments && (
              <Suspense fallback={null}>
                <Files
                  ref={files}
                  options={p.attachments}
                  frozen={frozen}
                  attached={attached}
                  t={t}
                />
              </Suspense>
            )}
            {p.actions?.(actions)}
            <div className="ms-auto flex items-center gap-2">
              {p.maxLength !== undefined && p.showCount !== false && (
                <InputGroupText>
                  <CharacterCount
                    length={draft.length}
                    maxLength={p.maxLength}
                    warningAt={p.warningAt}
                  />
                </InputGroupText>
              )}
              {p.onCancel && (
                <InputGroupButton disabled={frozen} onClick={p.onCancel}>
                  {t("Cancel")}
                </InputGroupButton>
              )}
              {p.renderSubmit ? (
                p.renderSubmit(submission)
              ) : (
                <InputGroupButton
                  variant="default"
                  size={p.submitLabel ? "sm" : "icon-sm"}
                  aria-label={p.submitLabel ?? t("Send")}
                  title={t(p.keyboard === "message" ? "Enter to send" : "Ctrl / ⌘ + Enter to send")}
                  disabled={submission.disabled}
                  onClick={() => void submission.submit()}
                >
                  {submission.pending ? (
                    <LoaderCircle className="motion-safe:animate-spin" />
                  ) : (
                    <ArrowUp />
                  )}
                  {p.submitLabel}
                </InputGroupButton>
              )}
            </div>
          </InputGroupAddon>
        )}
        {!locked && (
          <LinkEditor
            editor={editor}
            open={link}
            setOpen={open}
            t={t}
            policy={p.links}
            pick={p.pickLink}
          />
        )}
      </InputGroup>
      {!composer && p.maxLength !== undefined && p.showCount !== false && (
        <CharacterCount length={draft.length} maxLength={p.maxLength} warningAt={p.warningAt} />
      )}
      {p.name && (
        <input
          type="hidden"
          name={p.name}
          disabled={p.disabled || draft.invalid || over}
          value={JSON.stringify(draft.doc)}
        />
      )}
      {error && (
        <p role="alert" id={id + "-error"} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
      {draft.remote && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
          {t("New version available")}
          <Button type="button" size="sm" variant="outline" onClick={draft.keep}>
            {t("Keep draft")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={frozen}
            onClick={() => draft.remote && draft.replace(draft.remote)}
          >
            {t("Load new version")}
          </Button>
        </div>
      )}
      {p.children}
    </div>
  );
}
