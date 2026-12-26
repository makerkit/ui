"use client";
import { useState, useRef } from "react";
import { Composer, RichTextEditor, type EditorDocument } from "@kit/editor";
import { RichText } from "@kit/editor/render";
import { fromText, inspectDocument } from "@kit/editor/model";
import { exportHtml, importHtml } from "@kit/editor/html";
import { exportMarkdown, importMarkdown } from "@kit/editor/markdown";
import { EditorSource } from "@kit/editor/source";
import { Button } from "@kit/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@kit/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@kit/ui/sheet";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@kit/ui/select";
import { Discussion } from "./discussion";
import { attachments, sources, useImages, delay } from "./fixtures";
const article = importHtml(
  '<h1>Invite your team</h1><p>Bring colleagues into your workspace and choose what they can access.</p><h2>Before you start</h2><ul><li>Open <strong>Settings → Members</strong>.</li><li>Choose a role and enter a work email.</li></ul><blockquote>Invitations expire after seven days. An admin can resend them at any time.</blockquote><hr><h2>Manage access</h2><p>Review roles from the <a href="/members">members directory</a>.</p>',
);
export function Project() {
  const images = useImages();
  const [narrow, set] = useState(false);
  return (
    <div className={"mx-auto space-y-6 text-sm " + (narrow ? "max-w-sm" : "max-w-3xl")}>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">Platform / MK-142</span>
        <Button size="sm" variant="outline" onClick={() => set(!narrow)}>
          {narrow ? "Full width" : "Sidebar"}
        </Button>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Keyboard navigation for search</h1>
      <RichTextEditor
        label="Issue"
        toolbar="both"
        defaultValue={importMarkdown(
          "## Acceptance criteria\n\n- [x] Open search with `⌘ K`\n- [ ] Restore focus when closing the [results panel](/search).",
        )}
        images={images}
        mentions={sources}
        commands={[]}
        codeBlocks
      />
      <Discussion />
    </div>
  );
}
export function Knowledge() {
  const images = useImages();
  const [doc, edit] = useState(article),
    [mode, set] = useState("Edit");
  const [revision, bump] = useState(0);
  const [selection, note] = useState("");
  return (
    <section className="mx-auto max-w-3xl space-y-4 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground">Help center / Getting started</span>
        <div className="flex flex-wrap gap-1">
          {["Edit", "Preview", "Markdown", "HTML"].map((m) => (
            <Button
              key={m}
              size="sm"
              variant={m === mode ? "secondary" : "ghost"}
              onClick={() => set(m)}
            >
              {m}
            </Button>
          ))}
        </div>
      </header>
      <div hidden={mode !== "Edit"}>
        <RichTextEditor
          resetKey={revision}
          label="Article"
          preset="document"
          toolbar="both"
          defaultValue={doc}
          onChange={edit}
          codeBlocks
          commands={[]}
          images={images}
          selectionActions={() => (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => note(window.getSelection()?.toString() ?? "")}
            >
              Comment
            </Button>
          )}
        />
      </div>
      {mode === "Preview" && (
        <RichText value={doc} resolveImage={images.resolve} className="space-y-4 text-base" />
      )}
      {(mode === "HTML" || mode === "Markdown") && (
        <EditorSource
          key={mode}
          value={doc}
          format={mode === "HTML" ? "html" : "markdown"}
          onApply={(value) => {
            edit(value);
            bump(revision + 1);
            set("Edit");
          }}
          onCancel={() => set("Edit")}
        />
      )}
      {selection && (
        <Composer placeholder={"Comment on “" + selection + "”"} onSubmit={() => note("")} />
      )}
    </section>
  );
}
export function Support() {
  const [internal, change] = useState(false),
    [fail, reject] = useState(true);
  const [drafts, store] = useState<Record<string, EditorDocument>>({});
  const [messages, save] = useState<string[]>([]);
  return (
    <section className="mx-auto max-w-xl space-y-5 text-sm">
      <p className="text-xs text-muted-foreground">Inbox / #2486</p>
      <h1 className="text-2xl font-semibold">Can I change my billing email?</h1>
      <p>
        <strong>Alex Morgan</strong> · 12 minutes ago
      </p>
      <p>We’ve changed our finance contact. Can you help us update their address before renewal?</p>
      {messages.map((m, i) => (
        <p key={i} className="border-s-2 ps-3">
          {m}
        </p>
      ))}
      <div className="flex gap-1">
        {["Reply", "Internal note"].map((s, i) => (
          <Button
            key={s}
            size="sm"
            variant={internal === !!i ? "secondary" : "ghost"}
            onClick={() => change(!!i)}
          >
            {s}
          </Button>
        ))}
      </div>
      <Composer
        scopeKey={String(internal)}
        defaultValue={drafts[String(internal)] ?? fromText("")}
        onChange={(doc) => store((values) => ({ ...values, [String(internal)]: doc }))}
        label="Response"
        placeholder={internal ? "Only teammates will see this…" : "Reply to Alex…"}
        mentions={sources}
        submitLabel={internal ? "Add note" : "Send reply"}
        attachments={{ ...attachments, deferred: true }}
        commands={[
          {
            id: "note",
            label: "Flag for review",
            group: "Support",
            onSelect: () => save((rows) => [...rows, "Flagged for review"]),
          },
        ]}
        actions={({ insertText }) => (
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() =>
              insertText(
                "Hi Alex, open Billing → Contact details to update the email on future invoices.",
              )
            }
          >
            Quick reply
          </Button>
        )}
        onSubmit={async (value) => {
          await delay();
          if (fail) {
            reject(false);
            throw Error("Offline");
          }
          save((rows) => [...rows, (internal ? "Internal · " : "Sent · ") + value.text]);
        }}
      />
      <p className="text-xs text-muted-foreground">
        The first delivery fails locally. Send again to retry.
      </p>
    </section>
  );
}
export function Prompt() {
  const [model, choose] = useState("Balanced"),
    [output, show] = useState(""),
    [running, set] = useState(false);
  const abort = useRef(false);
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-12">
      <h1 className="text-center text-2xl font-semibold tracking-tight">
        What would you like to explore?
      </h1>
      <Composer
        label="Prompt"
        placeholder="Ask about a deal, teammate or issue…"
        minHeight={76}
        keyboard="message"
        mentions={sources}
        attachments={attachments}
        commands={[
          {
            id: "summary",
            label: "Summarize activity",
            group: "Workspace",
            onSelect: () => show("Select a deal with @ to add context."),
          },
        ]}
        actions={() => (
          <Select value={model} onValueChange={(s) => s && choose(s)}>
            <SelectTrigger aria-label="Model" className="w-auto border-0 shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["Balanced", "Fast", "Detailed"].map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        renderSubmit={({ disabled, submit }) =>
          running ? (
            <Button
              size="sm"
              onClick={() => {
                abort.current = true;
              }}
            >
              Stop
            </Button>
          ) : (
            <Button size="sm" disabled={disabled} onClick={submit}>
              Ask
            </Button>
          )
        }
        onSubmit={async (value) => {
          abort.current = false;
          set(true);
          await delay(2000);
          set(false);
          if (abort.current) throw Error("Stopped");
          show(model + " · " + value.text + " · " + value.attachments.length + " files");
        }}
      />
      <p role="status" className="text-center text-sm text-muted-foreground">
        {running
          ? "Preparing response…"
          : output || "Local demo · Enter to send, Shift + Enter for a new line"}
      </p>
    </div>
  );
}
export function Playground() {
  const images = useImages();
  const [doc, set] = useState<EditorDocument>(() => fromText("")),
    [revision, bump] = useState(0);
  const [flags, update] = useState<string[]>([]);
  const [kind, select] = useState("Compact");
  const has = (name: string) => flags.includes(name);
  const props = {
    label: "Draft",
    value: doc,
    onChange: set,
    scopeKey: String(revision),
    readOnly: has("Read only"),
    disabled: has("Disabled"),
    error: has("Invalid") ? "Check this field" : undefined,
    mentions: sources,
    commands: [],
    images,
    codeBlocks: true,
    maxLength: 80,
  };
  return (
    <section
      className={
        "mx-auto space-y-4 bg-background p-2 text-sm text-foreground " +
        (has("Narrow") ? "max-w-sm" : "max-w-3xl") +
        (has("Dark") ? " dark" : "")
      }
    >
      <h1 className="text-xl font-semibold">Editor playground</h1>
      <div className="flex flex-wrap gap-2">
        {["Compact", "Document", "Composer", "Renderer"].map((label) => (
          <Button
            key={label}
            size="sm"
            variant={kind === label ? "default" : "outline"}
            onClick={() => select(label)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {[
          "Narrow",
          "Dark",
          "Disabled",
          "Read only",
          "Invalid",
          "Fail submission",
          "Unknown outcome",
        ].map((label) => (
          <label className="flex items-center gap-1" key={label}>
            <input
              type="checkbox"
              checked={has(label)}
              onChange={() =>
                update(has(label) ? flags.filter((f) => f !== label) : [...flags, label])
              }
            />
            {label}
          </label>
        ))}
      </div>
      <form onSubmit={(e) => e.preventDefault()}>
        {kind === "Composer" ? (
          <Composer
            {...props}
            attachments={attachments}
            onSubmit={async () => {
              await delay();
              if (has("Fail submission")) throw Error("Failure");
              if (has("Unknown outcome")) return "unknown" as const;
            }}
          />
        ) : kind === "Renderer" ? (
          <RichText value={doc} />
        ) : (
          <RichTextEditor
            key={kind}
            {...props}
            name="description"
            preset={kind === "Compact" ? "compact" : "document"}
            toolbar="both"
          />
        )}
        <div className="mt-3 flex flex-wrap gap-1">
          <Button size="sm" type="reset" variant="outline">
            Reset form
          </Button>
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => set(fromText("Updated on server"))}
          >
            Replace externally
          </Button>
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              set(fromText(""));
              bump(revision + 1);
            }}
          >
            Switch record
          </Button>
        </div>
      </form>
      <div className="flex gap-2">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" size="sm" />}>Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle>Note</DialogTitle>
            <RichTextEditor label="Dialog note" toolbar="both" mentions={sources} />
          </DialogContent>
        </Dialog>
        <Sheet>
          <SheetTrigger render={<Button size="sm" variant="outline" />}>Sheet</SheetTrigger>
          <SheetContent className="p-4">
            <SheetTitle>Details</SheetTitle>
            <Composer label="Sheet note" onSubmit={() => {}} />
          </SheetContent>
        </Sheet>
      </div>
      <p className="text-xs text-muted-foreground">
        Upload a file starting with “fail” to simulate an interruption.
      </p>
      {Object.entries({
        Text: inspectDocument(doc).text,
        HTML: exportHtml(doc),
        Markdown: exportMarkdown(doc),
        JSON: JSON.stringify(doc, null, 2),
      }).map(([label, text]) => (
        <details key={label}>
          <summary className="cursor-pointer font-medium">{label}</summary>
          <pre className="max-h-64 overflow-auto rounded bg-muted p-3 text-xs">{text}</pre>
        </details>
      ))}
    </section>
  );
}
