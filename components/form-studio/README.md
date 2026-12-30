# Form Studio

**Built with** MakerKit Forms (`@makerkit/forms-client/authoring`) manages drafts. Editor (`@kit/editor`) provides Lexical for rich text. React Flow (`@xyflow/react`) draws the logic graph using edges and controls from `@kit/workflow-builder`.

Give customers one editor for their own Stack forms: write it like a document, design it on a responsive canvas, or build it screen by screen as a conversation. Install with `npx @makerkit/cli plugins add editor forms workflow-builder properties form-studio`. Keep a single React 19 instance and the Workflow Builder React Flow stylesheet. Studio uses @xyflow/react 13.1.0 with the Forms 1.0.1 service types, client and core.

## Try a draft

```tsx
'use client';
import { useState } from 'react';

import {
  createAuthoringDraft,
  FormBuilder,
  instantiate,
  lead,
} from '@kit/form-studio';

export default function Editor() {
  const [draft] = useState(() => createAuthoringDraft(instantiate(lead)));

  return (
    <FormBuilder
      scope={draft.getSnapshot().editable.id}
      draft={draft}
      initialView="writing"
    />
  );
}
```

`initialView` accepts `writing`, `design`, `journey`, `logic` or `preview`. Design is the default. The explorer has ten complete forms to start from, each opening in the mode that suits it: `/form-studio?example=dinner&view=writing`.

## Five modes, one document

Writing, Design and Journey edit the same draft. Switching modes keeps the selected question, the caret and the scroll position. Logic and Preview read that draft too. Preview starts at the first page, as a respondent does.

Questions are asked in the order they are shown at desktop width. Moving a question moves it in the logic too. A move that would ask a question after a rule that depends on it is refused, and Studio names both questions.

| Mode    | Use it to                                                                 |
| ------- | ------------------------------------------------------------------------- |
| Writing | Type the form as a document, including inside columns and sections        |
| Design  | Arrange, resize and style blocks at desktop, tablet and phone widths      |
| Journey | Build one screen at a time, with media, endings and branches, and play it |
| Logic   | Inspect and connect routes, and simulate answers                          |
| Preview | Fill in the form as a respondent, at any width and in any presentation    |

Undo covers all three editing modes. One step restores the structure, the design and the caret together. Endings are the exception: Stack 1.0 has no outcome command, so a change to an ending goes through `saveOutcomes`, saves at once and is not undone. Earlier edits stay undoable.

## Write

- **Enter** at the end of a question label starts a line below the question, in the same column. Enter in the middle of a paragraph splits it. **Backspace** at the start of a line joins it to the text above.
- **/** opens the menu of questions, layout and content. Type part of a name and press Enter. The new block lands where the caret is, also inside a column. **@** inserts an earlier answer, also in a question title: `Nice to meet you, @Your name`. The answer follows the question when it is renamed.
- Click a label, choice, description or placeholder to edit it. Enter in a choice adds the next one.
- `/buttons` asks a single choice with large buttons that continue by themselves. **Continue after answering** in Design and Journey turns this on or off for choices, yes or no, ratings and scales. See [One-tap answers](../forms/README.md#one-tap-answers) for when it applies.
- The grip beside a line opens its actions and drags the block. The plus adds below it.
- **Escape** selects the block around the caret, then its section, then the page. Enter goes back to the text. Arrow keys move between selected blocks and Shift extends the selection.
- Drag across text to select prose and questions together. Command or Ctrl-click adds a single block.
- **Command/Ctrl+K** links the selected words or edits the link at the caret. Anywhere else it searches the form, jumps between pages and switches modes. **Show as one column** stacks the document in reading order without changing the layout.

| Keys                       | Action                      |
| -------------------------- | --------------------------- |
| Command/Ctrl+D             | Duplicate                   |
| Command/Ctrl+G, with Shift | Group in a section, ungroup |
| Alt+Up, Alt+Down           | Move the block              |
| Command/Ctrl+Z, with Shift | Undo, redo                  |

Paste a questionnaire as plain text and it becomes questions in one step. Numbering, option lists and required marks are recognized:

```text
# Request a demo
We will reply within a day.
What is your name?
email: Work email
/rating How urgent is this?
```

Copy and cut carry layout, formatting, styles and rules between forms, and give other apps readable HTML and text. A rule whose question is not part of the copy is left out, and Studio says so.

## Design

Use `FormBuilder.renderDesign` to wrap the editor or arrange its panes within the active editing session. The [Brief sections example](../../previews/form-studio/layout.tsx) selects pages and adds an undoable page from a custom toolbar. Its save and publish callbacks simulate responses in memory.

`renderDesign({ studio, surface, gridProps, outline, canvas, inspector }, defaults)` runs inside the design providers. Return `defaults` to keep the responsive editor, or place the bound panes once in your own grid. Spread `gridProps` on the pane container to preserve the responsive columns, toolbar and resize behavior. The outline and inspector collapse into sheets on small screens. Use `studio` for other exported parts. The provided `surface` is the canvas ref. A custom `FormOutline` needs its own scroll container ref, as shown in Brief sections. Use `studio.store.get()` for the current snapshot before acting on a delayed result. Pass `translate` to `FormBuilder` for the mode names, status and header controls.

- **Outline** lists every page and block. Search it, rename with F2, or drag to reorder. **Insert** holds questions, layout and content to click or drag in.
- Drag by the grip. The preview shows the result before you release, and a place that cannot take the block is never offered. Drop beside a block to make columns. Escape cancels.
- Select a block and choose **Desktop**, **Tablet** or **Mobile** in the inspector. A change there applies to that size only and can be reset on its own. **Compare** shows two sizes side by side.
- A block can have its own order, width and visibility at each size. Hide content and decoration this way. Use **Show only when…** for questions, so that validation follows.
- **Group in a section** and **Make columns** wrap the selection. A row that loses its second column closes, while a section with its own design stays.
- **Lock** protects a block and everything in it, in every mode.

### Reuse a section

**Duplicate and keep linked** makes a copy that follows the original. Text, options, structure and styles travel to the other copies as one undoable edit. Every copy has its own question IDs and answers. A value that a copy has set for itself is never replaced by an edit elsewhere. **Unlink from other copies** keeps the design and stops following.

## Build a conversation

**Journey** shows each question as a respondent sees it. Edit the title, description, choices and button on the screen. The list on the left searches, reorders, groups and duplicates screens, and shows where a branch leads. Put two questions on one screen, add a welcome screen, and give each ending its own text and media.

Media takes an uploaded, chosen or pasted image or video. Set its side, focal point, brightness and overlay, and arrange phones separately. **All screens** sets the defaults that a single screen can override. **Play** starts from the screen you are on and returns to it.

Pass `media` to connect storage or an asset library, for screens in Journey and pictures in Design. Both functions are optional, and authors can always paste an address:

```tsx
<FormBuilder
  {...props}
  media={{
    accept: 'image/*,video/mp4',
    maxBytes: 10_000_000,
    upload: (file, signal, progress) => storage.put(file, signal, progress),
    select: () => openAssetLibrary(), // { source, alt } or undefined
  }}
/>
```

Addresses must be HTTPS or start at your own root. Respondents need `renderVideo` on the renderer for hosted players. Direct `.mp4` and `.webm` files play without it.

## Work with the document in code

Use `createStudioDocument(definition, presentation)` with immutable inputs. `documentPage(step, presentation)` returns the block tree with indexes for that snapshot. `planDocumentEdit(document, commands, extensions)` checks a command batch. Check `ok` before applying its `commands` at the captured Stack working version, and adopt `value.presentation` only after the draft accepts them. The built-in Studio does this for you and records both parts in one history entry.

- **Columns are containers.** Every child of a multi-column group is a group. Layouts saved before that are read the same way and render the same. Run `normalizeColumns(roots, styles)` from `@kit/forms/model` once over saved layouts to store the new shape. It keeps every existing ID, and a second run changes nothing. Sections nest up to 32 levels.
- **Block IDs are unique within a page**, not across the form. Address a block with `{ page, id }`.
- **Selection has one shape**, `DocumentSelection`: a page, text, whole blocks or a Journey screen. A `Studio` controller carries `store`, which owns the draft, the design, the selection and the history. Read `store.get()` when you act on it. `store.check(edit)` says whether an edit would be accepted without making it.

Starter forms come from `FormTemplates`, whose callback receives the definition and an optional presentation. Reset the previous design when switching forms. The model also exports `workshop` and `workshopDesign` as a ready-to-use pair.

## Connect your server

Studio keeps two things for you: the Stack definition, and the presentation with its layout, theme and styles. Save and publish them together.

```tsx
'use client';
import { useState } from 'react';

import {
  createAuthoringDraft,
  FormBuilder,
  type AuthoringRemote,
  type Presentation,
} from '@kit/form-studio';

import { loadForm, publishForm, saveForm } from './actions';

type StoredForm = AuthoringRemote & { presentation: Presentation };

export function FormEditor(props: { access: string; form: StoredForm }) {
  const { form } = props;
  const { id } = form.editable;
  const [draft] = useState(() => createAuthoringDraft(form));

  return (
    <FormBuilder
      scope={props.access + ':' + id}
      draft={draft}
      presentation={form.presentation}
      autosaveMs={1500}
      load={() => loadForm(id)}
      save={(candidate, presentation) =>
        saveForm({
          form: candidate.form,
          definition: candidate.definition,
          presentation,
        })
      }
      saveOutcomes={async (candidate, definition) => {
        const { presentation } = await loadForm(id);
        await saveForm({ form: candidate.form, definition, presentation });
        return loadForm(id);
      }}
      publish={publishForm}
    />
  );
}
```

`access` identifies the tenant, the actor and their access revision. Render `FormEditor` with `key={access + ':' + id}` so that another form or another account starts from a new draft.

The three server functions authorize the caller, resolve the tenant and call the Stack service. `designs` is your own table for the presentation:

```ts
const saved = await team.updateDefinition({ form, definition });
await designs.write(saved.id, presentation);
return saved;
```

`updateDefinition` rejects a version that somebody else has replaced, and Studio then offers to compare the two. `publishDefinition` takes the whole input, including a `publicationId` that makes a retry safe. [Copy all three](../../examples/forms/studio.mts). They run against the real Stack store in this repository's integration test.

### What each prop promises

Create a draft from the authorized editable reference, flow definition, matching published reference and registered extensions. Use an app key including tenant, actor, access revision and form ID. Replace both the draft and scope when crossing that boundary. Keep one draft across all modes.

- Supply `save(candidate, presentation)` using `team.updateDefinition({ form: candidate.form, definition: candidate.definition })`. Return the resulting editable reference. Optionally set `autosaveMs` and return the latest authorized remote state including `presentation` from `load`. Acknowledge only the captured version. Resolve conflicts explicitly. Keep local work available after uncertain saves.
- Supply `publish(input, presentation)` using `team.publishDefinition(input)`. Return the confirmed editable and published references, and refresh `revisions`. Keep the reviewed definition, expected live revision, cutover and request key together through retry. Include `presentation` on each authorized `Revision` to enable visual comparison and restore the captured design with compatible steps as one undoable draft edit. A revision without a presentation only carries the definition. Publication review checks labels, answer references, images and contradictory visibility rules alongside Stack route diagnostics. It detects direct negations and conflicting exact matches for common scalar fields. Test context-dependent paths with scenarios.
- `saveOutcomes(candidate, definition)` updates root metadata with a version check and returns the entire new remote baseline. Stack 1.0 has no outcome command. This reviewed action requires a saved draft. Undo keeps its earlier steps and never brings back a previous ending. Existing published answers keep their original revision.
- Use `suggest(candidate, prompt)` to return proposed `StudioCommand[]`. Review changes, apply against the captured version and undo if needed. Keep provider keys, schema validation, permission checks and limits server-side. Never give a model publish credentials or raw respondent data.
- Supply `name` and `onRename` to let authors rename the form in the header. Store the name with your form record.
- Supply `sampleFields` with sandbox upload and lookup adapters only. Pair `customTools` with matching extension versions. Store `presentation` and `layout` separately via their change callbacks. Keep private scoring and server context outside public projections.

The reference in `examples/forms/stack.mts` uses `team.inTransaction(tx)` with a tenant-scoped design insert in the same transaction. The fixture deliberately interrupts the transaction and checks both records before retrying. In the host, validate the design, enforce authorization and the expected version, and make the companion write idempotent for the same publication and request key.

## Logic and model

`@kit/form-studio/model` exports the authoring SDK, templates, field and page factories, `reviewEdit` and `routeEdit`. Changes are validated as command batches. Inspect fallthrough changes before applying moves and reject stale working versions. Use `planStudioPlacement` to respect repeat scopes. Use `listStudioRuleOperands` for valid references. Ordered branches target later pages, declared outcomes or completion. Otherwise follows page order. Insert or reorder pages to change that route. Backward edges and cycles are invalid.

`FormLogicBuilder` loads React Flow on demand. It accepts a Studio controller, scenarios, field adapters, layout and a layout writer. Set `readOnly` for inspection. Set `renderNode` on `FormBuilder` for a custom summary. Dragging updates layout only. The route inspector provides keyboard alternatives to dragging. Use the shared SDK scenarios and evaluator to inspect skipped pages and branch matches. Advanced imported predicates remain readable and can be replaced. The formula editor covers common arithmetic over earlier compatible fields. Use the typed model for more complex expressions.

The client entry also exports the document canvas, blocks, palette, outline, page and field inspectors, choice and condition editors, route editor, validation panel, simulator, preview, templates, theme controls, publication review and version history. Keep editable source in `packages/form-studio` and review local customizations before upgrade.
