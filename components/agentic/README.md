# AI Agentic

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Build a streaming assistant or embed a single tool result, approval or file review in an existing page. Your app supplies the model, tool execution, permissions and storage.

Open the [agentic workspace](https://ui.makerkit.dev/screens/agentic-workspace) to compare quarterly sales. Open the analysis steps, trace a citation to the ledger or ask which channels drove growth. Try “What if partner orders fell by 20%?” Adjust the assumptions, run the scenario and choose **Draft update** to edit and save a summary. The analyst uses local sample data and requires no provider credentials.

Try the full-page [production studio example](https://ui.makerkit.dev/screens/studio). Edit a suggested step in Production plan and open the updated text file in Files.

## Installation

Run `npx @makerkit/cli plugins add agentic` from the kit root. Include the installed source in your Tailwind scan. Built with React 19, Lucide and the host Button, Dialog, Dropdown Menu, Input, Select and Textarea. No AI SDK or global provider is required.

The guide uses source imports. For a new CLI installation, use `@kit/ui/plugins/agentic` for views and `@kit/ui/plugins/agentic/model` for stream handling and validation. Keep host controls such as `@kit/ui/button` unchanged.

## Explore four workflows

The examples share a single collection. They use fictional records and local timers. No model, shell, inventory service or network connection to a provider is involved. Switching coding sessions keeps work running while the workspace is mounted. Remounting resets the examples.

| Workflow                                                                      | Try it                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Coding agent](https://ui.makerkit.dev/examples/agentic-coding-agent)         | Queue “Run tests” while the cart fix awaits permission. Approve it, switch sessions and return to compare or fork a checkpoint. Open **Investigate failing test** to edit the plan and add a manual check. |
| [Deep research](https://ui.makerkit.dev/examples/agentic-deep-research)       | Run the delivery study with the new staffing memo. Follow a citation to its passage, compare the new estimate to the original, then try 20 additional stops.                                               |
| [Agent operations](https://ui.makerkit.dev/examples/agentic-agent-operations) | Pause a photo check while rates continue, clarify a delivery route and retry a failed sync. Under **Try recovery scenarios**, receive stock before approval or simulate a lost receipt.                    |
| [Trip planner](https://ui.makerkit.dev/examples/agentic-trip-planner)         | Adapt a day in Porto to rain without moving reservations. Set a price limit for two, inspect a quoted entry time and simulate a sellout. Compare the alternatives, save and undo.                          |

The coding example opens in light mode. Try `/ask`, `/plan`, `/test`, `/fix`, `/diff`, `/undo` and `@` file references. The [newsletter example](https://ui.makerkit.dev/examples/agentic-newsletter-edits) applies selected copy edits independently of a chat session.

## Try a local session

This example answers each prompt locally. The parent owns the draft and the session.

```tsx
'use client';
import { useState } from 'react';

import {
  AgentComposer,
  AgentTranscript,
  createSession,
  emitSession,
} from '@kit/agentic';

export default function Assistant() {
  const [draft, setDraft] = useState('');
  const [session, setSession] = useState(() =>
    createSession<string>({ id: 'demo', scopeKey: 'local' }),
  );

  function submit(prompt: string) {
    const id = crypto.randomUUID();
    setSession((previous) => {
      const turn = emitSession(previous, id, { type: 'start', prompt });
      const reply = emitSession(turn, id, {
        type: 'delta',
        id: 'answer',
        text: 'Received your request.',
      });
      return emitSession(reply, id, { type: 'finish' });
    });
    setDraft('');
  }

  return (
    <div className="grid gap-3">
      <AgentTranscript
        className="h-64"
        session={session}
        empty="Ask a question"
      />
      <AgentComposer value={draft} onChange={setDraft} onSubmit={submit} />
    </div>
  );
}
```

## Build a workspace from parts

Start with the piece your app needs. Each view accepts application state, so the same event can update a transcript entry and a separate summary panel.

| Area                                                                           | Public components                                                                                     | Responsibility                                                                                            |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Layout                                                                         | `AgentWorkspace`                                                                                      | Keep a central conversation mounted while either side panel opens inline or in a narrow-screen dialog.    |
| [Project history](https://ui.makerkit.dev/examples/agentic-session-navigation) | `SessionNavigation`                                                                                   | Group threads, search, navigate results by keyboard and show running or waiting work.                     |
| Conversation                                                                   | `Transcript`, `AgentTranscript`, `AgentTurnView`                                                      | Follow streaming output until the reader scrolls away. Render arbitrary children or typed turn parts.     |
| [Activity](https://ui.makerkit.dev/examples/agentic-tool-activity)             | `ToolCall`, `CommandOutput`, `SubagentGroup`                                                          | Inspect a tool, copy a command or its output, expand a log and drill into individual workers.             |
| Review                                                                         | `ChangeSummary`, `FileDiff`, `Approval`                                                               | Summarize a set of files, compare exact lines, select individual hunks and request a decision.            |
| [Prompt](https://ui.makerkit.dev/examples/agentic-prompt-composer)             | `AgentComposer`, `ComposerBody`, `ComposerInput`, `ComposerToolbar`, `ComposerSubmit`, `ComposerStop` | Compose a controlled draft with history, completion and pending controls.                                 |
| Context                                                                        | `ComposerAttachments`, `ComposerAttach`, `ComposerAttached`, `ComposerSelect`                         | Pick authorized references and pass application-defined options such as permission mode, effort or model. |
| [Planning](https://ui.makerkit.dev/examples/agentic-editable-plan)             | `AgentPlan`, `AgentQuestion`                                                                          | Edit ordered steps and resolve a request with one choice, several choices or a custom input.              |
| [Work in progress](https://ui.makerkit.dev/examples/agentic-background-tasks)  | `AgentQueue`, `AgentTasks`                                                                            | Reorder upcoming requests or inspect independent tasks and their available actions.                       |
| [Evidence](https://ui.makerkit.dev/examples/agentic-source-citations)          | `SourceContext`, `Citation`, `EvidencePanel`                                                          | Choose inputs and follow a claim to the exact supporting passage.                                         |
| [History](https://ui.makerkit.dev/examples/agentic-version-checkpoints)        | `RevisionHistory`, `RevisionComparison`, `CheckpointAction`                                           | Browse versions, compare app-defined content and confirm a restore against a captured head.               |

Give `AgentWorkspace` a height and the transcript `className="flex-1"`. Supply `title`, optional `actions` and a docked `composer`. Both `navigation` and `summary` receive `(close, overlay)`. Bind a close button to `close` and dismiss a narrow overlay after picking a session. The default panel breakpoints are 740 and 990 pixels of container width. Pass `breakpoints` or `defaultPanels` to change them.

Keep drafts, selected context, working files and history keyed by actor, workspace, session and access revision. For paged history, control `query`, use `filter={false}` and supply authorized search results from the app. Pass `renderActions` for independent actions beside a session label. Use the same worker IDs in both views of `SubagentGroup`. Control `activeId` if inspecting one should select it in the other.

The demo uses simulated projects, workers and commands. Fast mode skips delegation. Thorough mode shows three workers. Plan mode stops before proposing an edit. Enforce these policies in your provider adapter. A browser selection alone grants no permissions.

## Plan and steer work

Give `AgentPlan` stable step IDs and prerequisites in `dependsOn`. Supply `onChange` to enable editing and a scoped `planKey` to isolate drafts. Set `locked` for required steps. Use the `canApprove` value in the actions slot to prevent approval during an edit. Validate ordering and dependencies with `inspectPlan` and apply a single mutation with `changePlan` from `@kit/agentic/model`. Recheck the plan revision and permitted actions before executing it.

Use [`AgentQuestion`](https://ui.makerkit.dev/examples/agentic-structured-question) for a decision that needs more input. Bind `value` and `onChange`, supply options or a custom field, and await the result in `onSubmit`. With `multiple`, use an array of IDs and optional `min` and `max`. The model exports `checkAgentChoices` for validating option IDs. Scope the answer and `requestKey` to the current request and access revision. Use `Approval` for permission to perform a specific action.

Offer **Skip** with `onSkip(requestKey)` when a question is optional. It resolves the request without submitting a selected option or requiring a valid answer. Keep permission prompts in `Approval`.

Offer **Enter custom text** by passing `customText`. Store its `draft` as `QuestionTextDraft | null` alongside the selected options, keyed by request. Pass the setter to `customText.onChange`. **Back to choices** or Escape restores the selection and keeps the text for later. The component rejects blank text and passes trimmed text to `customText.validate` and `customText.onSubmit(text, requestKey)`. Enter inserts a line break. Command+Enter or Ctrl+Enter submits. The three actions share the pending lock and error handling.

In the coding example, send `/ask` to try both paths. Custom instructions go into a draft plan. A custom response to a manual checkpoint records a note and leaves that check unverified. Skipping a checkpoint continues to the next check.

Keep a separate [`AgentQueue`](https://ui.makerkit.dev/examples/agentic-request-queue) for each session. Capture references and settings alongside the prompt when the user submits. Pass `getId` and `getText` and opt into reorder, removal, editing and immediate dispatch independently. Suspend dispatch while `editor.draft` exists. Save against the original text and revision, then clear the draft. The app decides whether an immediate request cancels the current run.

The coding agent shows three rows at a time. Scroll for more, collapse the list while reading, or use **Move to front** to prioritize an item without interrupting the active turn. **Hold queue** pauses dispatch independently of whether the list is visible.

Use `renderActions(item, buttons, actions)` to place the default buttons in a different layout or build a menu from the supplied actions. Each action has a stable `id`, an icon, a translated label, a disabled state and a bound `run` callback. Render each action once and preserve its disabled state.

Use `AgentTasks` across sessions or on a standalone page. Map your records with `getId`, `getLabel`, `getStatus` and optional `getProgress`. Bind `getActions`, `getPending` and `onAction` per job. A pending action on one job leaves the others available. Filters and counts cover only the supplied items. For remote queues, query authorized tasks and counts on the server. Verify the attempt and resource version on every action and reconcile a missing receipt before retrying.

## Trace evidence and compare versions

Bind `SourceContext` to selected IDs and keep `onInspect` separate from selection. Snapshot the authorized source text and revision for each result. Use `quoteSource` with an explicit UTF-16 offset for repeated passages. Pair `Citation` with `EvidencePanel` to show the quote in context. `resolveCitation` distinguishes an exact match from text relocated in a newer revision. A missing or ambiguous passage needs review.

Give `RevisionHistory` immutable snapshots newest first. Control `selectedId` separately from the latest version. Use `RevisionComparison` for two custom views or `FileDiff` for text. Pass `onRestore` or render a standalone `CheckpointAction` with a scoped `scopeKey`. A restore captures both the selected revision and the current head. Recheck both on the server and append a new version. To fork instead, initialize a new session from the selected snapshot and leave the original history intact.

## Connect a stream

Try the [Notes to checklist HTTP example](https://github.com/makerkit/ui/tree/main/examples/agentic-stream) from a MakerKit UI checkout with the development host prepared. Run `node examples/agentic-stream/server.ts` and open `http://127.0.0.1:4217`. This example uses a local Node server and a deterministic text transformation. It needs no API key.

1. Paste one task per line. Choose **Prepare checklist**, then **Disconnect** during the stream. The server continues processing.
2. **Reconnect** requests events after the last confirmed cursor. Reload the page to rebuild the view from the run’s event log.
3. Enable **Drop the reply after the decision** and choose **Save checklist**. Use **Check receipt** to recover the result without repeating the write. Download the Markdown file.

Runs expire after 15 minutes and are lost on server restart. Replace the example’s in-memory store and owner cookie with your app’s persistence and authorization. Keep the adapter responsible for converting provider output to session events.

Use `@kit/agentic/model` for the reducer and async iterable consumer. Choose a type for your own tool and request data. Validate incoming projections with `isAgentEvent(raw, isData)`, where `isData` checks your payload. Deliver only authorized, sanitized data to the browser.

```ts
import {
  consumeAgentStream,
  reduceSession,
  type AgentEvent,
  type AgentSession,
} from '@kit/agentic/model';

export function subscribe<T>(
  source: AsyncIterable<AgentEvent<T>>,
  update: (apply: (session: AgentSession<T>) => AgentSession<T>) => void,
  signal: AbortSignal,
) {
  return consumeAgentStream({
    source,
    signal,
    dispatch: (event) => update((previous) => reduceSession(previous, event)),
  });
}
```

- Each event carries `sessionId`, `scopeKey`, `turnId` and `sequence`. Use one contiguous sequence per session starting at 1. Recreate the session and reset the composer when the actor, tenant or access revision changes.
- Start one turn at a time. Append `delta` text under a stable part ID and send complete `tool` snapshots. A `request` waits for a matching `decision`. Send `finish` after all tools and requests settle. A `cancel` or `failure` closes outstanding work. Late updates cannot reopen a closed turn.
- On disconnect or a non-null `session.gap`, replay after `session.cursor`. The reducer ignores duplicates and retains up to 128 future events. Reload authoritative history if replay is unavailable. Reserve `emitSession` for local simulations.
- Use `pauseWhen` to end a subscription at a checkpoint. Aborting the stream stops local consumption. Cancel remote work through your service and wait for its confirmed state.

## Compose the interface

Pass `suggestions` as a list or a stable loader accepting `{ trigger, query, signal }`. Enter sends, Shift+Enter inserts a line break and Tab accepts a highlighted suggestion. Supply `history` oldest first. The app decides when to clear the draft. Set `pending` to block submission. To accept follow-ups during a run, keep the composer editable and route submissions to your queue. To change the layout, nest `ComposerInput`, `ComposerSubmit` and `ComposerStop` inside `AgentComposer`. Inside a custom control, read `useAgentComposer()` for the draft and submission state. Inside `ComposerAttachments`, `useComposerAttachments()` exposes the same selection and limits used by the built-in chips and picker.

Give `AgentTranscript` a bounded height for scroll following. Replace individual parts with `renderPrompt`, `renderText`, `renderTool`, `renderRequest` or `renderFooter`. Use `Transcript` alone for your own markup. Render a single result with `AgentTurnView` in a search preview or virtual list. Nest `CommandOutput` inside `ToolCall` for expandable logs. Pass `exitCode={null}` while running and omit it for an unknown result.

Localize each instance through composer `labels`, input `label` and `placeholder`, and `translate` on the transcript, command output and file diff. Supply translated tool status labels, approval choices and errors.

### Separate scrolling content from fixed controls

`ScrollShadow` shows a soft shadow at each vertical edge that hides content. The transcript, session navigation and request queue already use it. For other layouts, keep fixed sections outside the scrolling region and give the frame a bounded height.

```tsx
import { ScrollShadow } from '@kit/agentic';

export function FileList({ files }: { files: string[] }) {
  return (
    <section className="flex h-80 flex-col">
      <h2>Files</h2>
      <ScrollShadow
        aria-label="Files"
        tabIndex={0}
        className="flex-1 [--scroll-shadow-size:12px]"
        contentClassName="space-y-2 p-2"
      >
        {files.map((file) => (
          <p key={file}>{file}</p>
        ))}
      </ScrollShadow>
      <footer>{files.length} files</footer>
    </section>
  );
}
```

The ref, `viewportClassName`, HTML attributes and `onScroll` apply to the scrollable element. Use `data-overflow-top` and `data-overflow-bottom` on that element for additional styling. The shadows update when the content or viewport resizes. To keep an existing scroll position policy, adjust the viewport in `onViewportResize` before the edges are measured.

## Confirm a request

Render `Approval` only for a pending request. Bind `requestKey` to the actor, access scope, session, turn, part ID and resource revision. Use `renderActions` to arrange the supplied buttons. `onChoose(value, requestKey)` should await the server receipt. Recheck permissions, revision and allowed choices transactionally. Emit a confirmed `decision` with the same turn and request part ID.

Keep a separate idempotency key for the submitted choice. If the result is uncertain, disable choices, refetch the receipt and retry only the identical write with its original key. The component guards an in-flight click. The app owns recovery across navigation.

## Apply part of a change

Pass `path`, `before` and `after` to `FileDiff`. Add `onSelectionChange` to enable hunk selection and `selection` to control it. The selection is bound to the path and both exact texts. Large unmatched ranges can appear as one replacement.

Use `applyHunks(file, currentText, selection)` from `@kit/agentic/model` for a pure preview. On save, reload the authorized originals and proposal, check the resource revision and reconstruct the selection with `selectHunks(file, ids)` from the pinned proposal. Persist only an `applied` result after validation. For `stale` or `invalid`, reload and review again. Never infer an empty base from a missing file.
