# Editor

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** Lexical (`lexical` and `@lexical/react`) powers the composer and rich text editor. Floating UI (`@floating-ui/dom`) positions the toolbar and suggestions. `htmlparser2` parses imported HTML.

Try the full-page [customer account example](https://ui.makerkit.dev/screens/account). Update account health and post an internal note. Filter the activity history to see each kind of entry.

Compose a newsletter in [Email marketing](https://ui.makerkit.dev/screens/email-marketing#campaign-editor). The editor and live preview share one document, and sending is simulated.

## Example

```tsx
'use client';
import {
  Composer,
  RichTextEditor,
  type ComposerValue,
  type EditorDocument,
} from '@kit/editor';
import { RichText } from '@kit/editor/render';
export function Notes({
  body,
  save,
  send,
}: {
  body: EditorDocument;
  save: (doc: EditorDocument) => void;
  send: (comment: ComposerValue) => Promise<void>;
}) {
  return (
    <>
      <RichText value={body} />
      <RichTextEditor defaultValue={body} onChange={save} />
      <Composer onSubmit={send} />
    </>
  );
}
```

## Getting started

Run `npx @makerkit/cli plugins add editor` at the kit root to install the source in `packages/ui/src/plugins/editor`. Use your own public UI exports, React 19 peers and a single Lexical 0.54.0 dependency graph. Keep every Lexical package on the same exact version. On Void retain the codemod's optimizer entries for client and Worker.

Choose the host Textarea for plain text. Use Composer for messages with their own submit lifecycle, RichTextEditor for a field in a larger form and RichText for display. Interactive exports belong in client components. Import /render directly from server pages. It creates React elements without a DOM, an editor instance or a toolbar. Pass `summary` for a native expandable disclosure or use `excerpt` for a compact string.

## Writing and submitting

Enter starts a paragraph. Ctrl or Command with Enter sends. With `keyboard="message"`, Enter sends and Shift + Enter inserts a break. Suggestion selection takes priority. Return a resolved promise only after confirmation. Reject on a known failure. The same unchanged draft reuses its request ID on retry. For an uncertain outcome return the literal `"unknown"`. Refetch by request ID and reconcile through a new resetKey before enabling another send. Aborting a request cannot establish whether the server committed it. Keep the submit action idempotent.

```tsx
'use client';
import { useState } from 'react';

import {
  Composer,
  type ComposerProps,
  type EditorDocument,
  type MentionSource,
  type AttachmentOptions,
} from '@kit/editor';
import { fromText } from '@kit/editor/model';
import { Button } from '@kit/ui/button';
export function Thread({
  scope,
  send,
  people,
  upload,
}: {
  scope: string;
  send: ComposerProps['onSubmit'];
  people: MentionSource;
  upload: AttachmentOptions['upload'];
}) {
  const [drafts, save] = useState<Record<string, EditorDocument>>({});
  return (
    <Composer
      scopeKey={scope}
      value={drafts[scope] ?? fromText('')}
      onChange={(doc) => save((old) => ({ ...old, [scope]: doc }))}
      placeholder="Write a comment…"
      mentions={people}
      maxLength={5000}
      attachments={{
        upload,
        maxFiles: 3,
        maxBytes: 5000000,
        accept: ['image/*', '.pdf'],
      }}
      commands={[
        {
          id: 'meeting',
          label: 'Log meeting',
          group: 'Actions',
          keywords: ['call'],
          onSelect: (editor) => editor.focus(),
        },
      ]}
      actions={({ insertText }) => (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => insertText('Thank you!')}
        >
          Thanks
        </Button>
      )}
      submitLabel="Comment"
      onSubmit={send}
    />
  );
}
```

The example retains text in application memory while switching threads. Key the owner and scope by actor, tenant, record and permission revision. Purge drafts at sign-out. Never pass the previous record's value while loading the next. Persist only authorized drafts to your own service. File objects and upload progress are ephemeral. To restore attachments, control `attachments.value` and `onChange` separately, using a stable, unique key per FileDraft. Reauthorize durable references before display.

A submission snapshots the current document and selected files. You can keep writing while it runs. The tray is frozen during delivery. Confirmed submissions remove those attachments and clear the text only if it hasn't changed. Known failures retain completed uploads. For custom delivery buttons use `renderSubmit`, honor disabled and call the supplied submit function. The app owns cancel, visibility, stopping generation, threading and delivery.

For a delayed button action, keep the `submit` callback from the reviewed render. It ignores an edited or replaced document, a different selection of file keys, a retired session and locked submissions. Ask the user to review again after editing. Permission changes during attachment preparation can also stop delivery. Keep file keys unique, change `scopeKey` when recipient or authorization changes and recheck access on the server. A custom button affects only that button. Keyboard submission still calls `onSubmit`, so put any mandatory approval there. Native form resets leave a pending or unconfirmed Composer intact until reconciliation. Try **Review send** in the Composer playground.

## Editing a field

Compact is the default, with a contextual selection toolbar. Use `toolbar="both"` for persistent and floating controls, or supply your own toolbar component. The document preset has a taller writing area, larger typography and fixed controls including expansion. Set minHeight and maxHeight in pixels or CSS units. Supply a unique id, label, describedBy and error. Use translate for UI strings and CharacterCount's format callback for a custom standalone counter.

```tsx
'use client';
import { useState } from 'react';

import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { Button } from '@kit/ui/button';
export function Article({
  initial,
  save,
}: {
  initial: EditorDocument;
  save: (body: EditorDocument) => Promise<void>;
}) {
  const [body, change] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(body);
      }}
    >
      <RichTextEditor
        label="Article"
        name="article"
        preset="document"
        toolbar="both"
        defaultValue={initial}
        onChange={change}
        commands={[]}
        codeBlocks
      />
      <Button type="reset" variant="outline">
        Reset
      </Button>
      <Button type="submit">Save</Button>
    </form>
  );
}
```

Use defaultValue once, or echo onChange through value. Equivalent values leave selection and undo intact. A different value replaces clean content. Dirty edits prompt for review. Keep draft and load new version are local choices. Check the captured server revision before writing either. A resetKey change remounts from the supplied value or default. Native form reset restores the mount snapshot. Use onDirtyChange to warn before leaving. A named editor emits hidden JSON for native forms. Block your own submit handler on invalid input and validate again on the server. The visual limit never truncates a draft.

## Content, validation and rendering

Store `{version: 1, state: SerializedEditorState}`. Call parseDocument on serialized strings and validateDocument on parsed data. Keep the original when validation fails, including for future schema versions. Migrate explicit known versions offline against fixtures, compare rendered results and preserve the original for rollback. The renderer shows fallback for unsupported documents. Authorize the entire payload before sending it to a client, including mention labels and file IDs. Never use rendering as access control.

```tsx
import {
  parseDocument,
  inspectDocument,
  excerpt,
  attachmentsOf,
} from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
export function review(json: string, files: unknown) {
  const doc = parseDocument(json);
  const info = inspectDocument(doc);
  return { ...info, attachments: attachmentsOf(files), doc };
}
export function History({
  json,
  names,
}: {
  json: string;
  names: ReadonlyMap<string, string>;
}) {
  const value = parseDocument(json);
  return (
    <RichText
      value={value}
      summary={excerpt(value, 90)}
      renderMention={(m) =>
        names.get(m.entityType + ':' + m.id) ?? 'Unavailable'
      }
    />
  );
}
```

The model accepts root, paragraph, heading h1–h6, list, listitem, quote, horizontalrule, code, code-highlight, link, text, tab, linebreak, mention and image v1 nodes. It rejects arbitrary CSS, unsafe targets and unknown nodes by default. Text supports Lexical formatting bits including bold, italic, strike, underline, inline code, subscript, superscript and highlight. Layout and unsupported visual bits may be omitted in display conversions. The shared bounds are 100,000 UTF-16 text or source units, 1,000,000 serialized JSON units, 10,000 nodes and depth 16. Enforce transport byte limits before parsing. Apply tighter per-field business rules on top.

inspectDocument derives text, code-point length, semantic emptiness, unique mentions by type and ID, and asset IDs. A paragraph or list item boundary and a soft break each contribute one newline. Count the trigger and display label, including repeated mentions. Combining characters and joined emoji can occupy multiple code points. Images and dividers contribute no characters but are meaningful. Attachments also enable submission. Pass count to customize, warningAt as a fraction of maxLength and showCount to hide the remaining count. File names and captions are separate from this text limit.

## Mentions and slash commands

Pass a source or an array with distinct triggers. The default is @. Return stable IDs, entityType, label and an optional description to distinguish names. Plain pasted names confer no identity. External clipboard HTML is treated as text. Same-namespace structured mentions degrade to a placeholder unless pasteMention returns an authorized reference. Never trust a pasted label. Re-resolve recipients, assets and attachments server-side in a single authorized scope, enforce eligibility and deduplicate before notifications.

```tsx
'use client';
import {
  Composer,
  type ComposerProps,
  type MentionSource,
  type Suggestion,
} from '@kit/editor';
export function Reference({
  find,
  submit,
}: {
  find: (
    trigger: string,
    q: string,
    signal: AbortSignal,
  ) => Promise<Suggestion[]>;
  submit: ComposerProps['onSubmit'];
}) {
  const sources: MentionSource[] = ['@', '#'].map((trigger) => ({
    trigger,
    debounce: 180,
    search: (q, signal) => find(trigger, q, signal),
  }));
  return (
    <Composer
      mentions={sources}
      onSubmit={submit}
      commands={[]}
      commandTrigger="/"
    />
  );
}
```

Keep loaders stable. With Entity Picker, wrap `useEntitySearch` in a stable `useResults(query, enabled)` hook. Return `{ items, status: status === 'failed' ? 'error' : status, retry, more, loadMore }`. Keep earlier matches in `items` while loading another page (`status: 'more'`) or retrying it. Your hook owns cancellation, ignores stale responses and resets on scope or query changes. Batch resolve existing IDs once per feed. Arrow keys move through matches, Load more and Retry. Enter or Tab accepts. Escape dismisses. Lexical keeps focus.

Supply `commands={[]}` for all built-in slash commands or omit `commands` to disable the slash menu. Use `configureBlockCommands={(defaults) => defaults.filter(({ id }) => id === 'quote' || id === 'bullet').reverse()}` to choose and order the built-ins. Return `[]` to offer only your app's commands. The editor appends `commands` in the supplied order. Each has an id, label, onSelect and optional icon, disabled, group, keywords and description. This setting affects the menu only. Configure the toolbar separately and enforce document policy on the server.

Set `matchesCommand(command, query)` to match aliases, apply a locale-aware search or restrict commands to exact shortcuts. The query excludes the trigger. Return `undefined` to search the label, group and keywords as usual. Mentions still use the active source for search and paging.

Use `renderSuggestion({ kind, item, trigger, query }, content)` for the contents of a mention or command. Return `content` to wrap the default label, `undefined` for the default or `null` to omit the result from display and keyboard selection. Keep a visible name and avoid interactive children. Lexical owns highlighting, focus, insertion and the retry and paging rows. The **Support** preview shows team names alongside people and maps `/!` to a review command in public replies. Hiding a result does not revoke access. Check permissions at the source and on submit.

## Files and images

The **Claim evidence** example checks duplicate filenames and total size across a carrier claim. Set `attachments.validateFile(file, selected)` on Composer to return a localized reason for refusing a file or `undefined` to accept it. For example, `validateFile: (file, selected) => selected.some((draft) => (draft.reference ?? draft.file)?.name === file.name) ? 'Rename the duplicate file.' : undefined`.

The check runs after the built-in limits for each new file selected, dropped or pasted. The read-only selection includes accepted files earlier in the same batch, pending uploads and restored references. A refused file never enters the tray or upload queue. Already selected files and retries keep their original state. Recheck the entire authorized selection on the server before submission.

The app uploads a File using the supplied signal and percentage progress callback, returning a durable ID. File keys allow letters, digits, underscore, dot, hyphen and non-traversing path segments. Check actual bytes, MIME, quotas, ownership and scanning on the server. The default tray allows five files of 10,000,000 bytes each. attachmentsOf validates up to 100 durable references. Set deferred to upload during submission. Use abandon to clean explicitly removed or late canceled uploads. Also expire unattached uploads server-side. Keep permanent deletes independent of editor undo. Use AttachmentTray with stored references for timeline events. On hosts that export Attachment, supply renderItem as in docs/editor-forms.md.

```tsx
'use client';
import {
  RichTextEditor,
  type ImageOptions,
  type EditorDocument,
} from '@kit/editor';
import { RichText } from '@kit/editor/render';
export function Illustrated({
  initial,
  assets,
  save,
}: {
  initial: EditorDocument;
  assets: ImageOptions;
  save: (doc: EditorDocument) => void;
}) {
  return (
    <>
      <RichText value={initial} resolveImage={assets.resolve} />
      <RichTextEditor
        preset="document"
        defaultValue={initial}
        images={assets}
        onChange={save}
      />
    </>
  );
}
```

Supply upload, a custom pick returning an Asset or null, or both. Resolve approved IDs through a preloaded map of current URLs. Return null for unavailable assets. A resolver may use a temporary blob URL for display. Its owner must revoke it. Never persist object URLs or expiring signed URLs. Use alt and optional caption. The editor places late insertions at the end if intervening edits invalidate the captured selection.

## Existing storage

Internal Tools can keep HTML and its authoritative shared sanitizer. The parser drops active subtrees, unwraps unsupported tags, ignores arbitrary attributes and only accepts the kit's stored WebP paths by default. Map other authorized image paths explicitly with importImage and a corresponding export resolver. Links permit HTTP, HTTPS, mailto and single-slash paths. Restrict them with links.protocols and links.relative. Ctrl or Command + K opens the link editor. pickLink may return an application URL.

```tsx
import { importHtml, exportHtml } from '@kit/editor/html';
import {
  legacyComment,
  validateDocument,
  type ComposerValue,
} from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
export function Existing({ html }: { html: string }) {
  return <RichText value={importHtml(html)} />;
}
export function saveHtml(
  input: unknown,
  sanitizeRichText: (html: string) => string,
) {
  return sanitizeRichText(exportHtml(validateDocument(input)));
}
export function comment(value: ComposerValue) {
  return legacyComment(value, { maxLength: 5000, maxMentions: 10 });
}
```

The legacy comment adapter returns trimmed body and unique user IDs. It enforces the old UTF-16 length and people count. Validate UUIDs and authorization at the endpoint. Formatting, attachment records, non-user entities and mention positions do not survive. Persist those separately when needed.

Supadmin can keep the selected source column. Use the same HTML adapters or importMarkdown and exportMarkdown. Render source as text. HTML input is normalized, so malformed markup can be repaired by the parser. Markdown is a supported subset with Lexical shortcuts, task lists, dividers and an asset: image convention. Never feed exported Markdown to an unsafe HTML renderer. Mentions become text. Captions, underline, table structure, arbitrary attributes, unsupported blocks, code themes and some whitespace may change. Retain original source and review the preview before replacement. Migrate tables separately. Source mode uses the host Textarea and explicit review.

```tsx
'use client';
import { useState } from 'react';

import { importHtml, exportHtml } from '@kit/editor/html';
import { importMarkdown, exportMarkdown } from '@kit/editor/markdown';
import { EditorSource } from '@kit/editor/source';
export function SourceField({
  initial,
  format,
  save,
  close,
}: {
  initial: string;
  format: 'html' | 'markdown';
  save: (source: string) => void;
  close: () => void;
}) {
  const [doc] = useState(() =>
    format === 'html' ? importHtml(initial) : importMarkdown(initial),
  );
  return (
    <EditorSource
      value={doc}
      format={format}
      onCancel={close}
      onApply={(next) =>
        save(format === 'html' ? exportHtml(next) : exportMarkdown(next))
      }
    />
  );
}
```

## Extend and integrate

Pass `className` to add styles to the existing RichTextEditor, Composer or RichText root. Their respective `data-slot` values are `rich-text-editor`, `composer` and `rich-text`. Target `editor-toolbar` for the inline toolbar area, `editor-content` for the writing area, `input-group-control` for the actual editable element and `composer-actions` for the submit controls. Keep focus outlines and errors visible. For example, `className="[&_[data-slot=editor-content]]:bg-muted/20"` tints the writing area.

Use EditableProperty with type custom, equals on the document, renderValue returning RichText and renderEditor forwarding id, label, value, describedBy, disabled, error and onChange. Save explicitly with the captured version and request ID. Keep one owner for field submission. The combined deal example demonstrates rejection and stale versions. Place Composer underneath app-owned activity events. For replies capture the parent ID separately. Render saved documents with RichText and files with AttachmentTray. The app owns pagination, notification delivery, reactions and editing permissions.

```tsx
'use client';
import { RichTextEditor } from '@kit/editor';
import {
  defineExtension,
  createCommand,
  useLexicalComposerContext,
} from '@kit/editor/extensions';
import { Button } from '@kit/ui/button';
const bookmark = createCommand<void>('bookmark');
const extension = defineExtension({
  name: 'application/bookmarks',
  register(editor) {
    return editor.registerCommand(
      bookmark,
      () => {
        editor.focus();
        return true;
      },
      1,
    );
  },
});
function Bookmark() {
  const [editor] = useLexicalComposerContext();
  return (
    <Button
      type="button"
      onClick={() => editor.dispatchCommand(bookmark, undefined)}
    >
      Bookmark
    </Button>
  );
}
export function Custom() {
  return (
    <RichTextEditor extensions={[extension]}>
      <Bookmark />
    </RichTextEditor>
  );
}
```

The editor accepts native nodes, extensions, React children, onReady, toolbar components, actions and selectionActions. Import `DecoratorNode`, `$getRoot`, `$getSelection` and `$isRangeSelection` from `@kit/editor/extensions` to share the editor’s Lexical runtime. Call tree and selection helpers inside a Lexical read or update. Register matching validators in custom on both sides and supply renderNode for additional nodes. Keep extension and schema choices stable for the editing session. Remount after reviewing the draft to change them. Use the exact Lexical version for any direct imports. Keep complex plugins in lazy application modules. Avoid importing /extensions, /markdown or /source on read-only pages.

For a custom leaf node, serialize a safe `text` fallback such as “Team call” to include it in counts, submissions and excerpts. For a card with no text, set `meaningfulNodes={['appointment']}` alongside its `custom` validator on Composer. This lets the card satisfy the nonempty check. Its text stays empty and text-only destinations still need an app-defined fallback. Invalid nodes, limits, pending writes and uncertain delivery still block submission.

Pass the same policy to `validateDocument(input, policy)`, `inspectDocument(doc, policy)`, `composerValue(doc, files, policy)` and `excerpt(doc, 120, policy)`. Reauthorize every application reference on the server before saving or displaying it.

## Public entry points

| Import       | Exports                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| @kit/editor  | Composer, RichTextEditor, CharacterCount and integration types                                                                                                            |
| /model       | validateDocument, parseDocument, inspectDocument, excerpt, fromText, fromBlocks, textNode, element, composerValue, legacyComment, attachmentsOf, URL and reference guards |
| /render      | RichText, EditorPreview                                                                                                                                                   |
| /html        | importHtml, exportHtml                                                                                                                                                    |
| /markdown    | importMarkdown, exportMarkdown                                                                                                                                            |
| /source      | EditorSource                                                                                                                                                              |
| /extensions  | EditorToolbar, FloatingToolbar, LinkEditor, blockCommands, MentionNode, $createMention, ImageNode, DecoratorNode and native helpers                                       |
| /attachments | AttachmentTray and upload types                                                                                                                                           |
