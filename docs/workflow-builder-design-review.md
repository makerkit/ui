# Workflow Builder design review

## Implemented in the shared explorer

[Try the editor](http://localhost:3100/#/workflow-builder/crm%20lead%20qualification) · [Laptop capture](workflow-builder/editor.png) · [Phone capture](workflow-builder/mobile.png) · [Integration guide](workflow-builder.md)

Select **Qualify lead**. Changing the threshold from $5,000 to $9,000 moves the $7,500 sample to review. The inspector reports the mapped amount, comparison and destination. The main graph highlights the same route. At 1366 × 768 the nine cards measure about 240 × 55 CSS pixels at 98.5% zoom, with 24 px insertion controls. The inspector exposes separate insertion and folding actions for the two branches. At 390 × 844 a searchable outline opens first and the inspector sheet returns to the originating step.

The [browser suite](../tests/workflow-builder.spec.ts) covers the five scenarios below, including keyboard cancellation, route insertion, undoable restore, conflict isolation, triage and step 201. The [model tests](../components/workflow-builder/tests/model.test.ts) cover revision and identity checks. Evidence comes from the development host. Physical touch, software keyboards, screen readers and observed usability sessions remain open.

## Original findings before implementation

The remainder records the original checkout and prototype. Captures, measurements, line numbers and reproduction instructions in this section refer to that baseline.

**Design around one decision at a time.** A CRM operator wants to answer “Why did this $7,500 enquiry go to review, and what would happen if I changed the rule?” Today that requires reading a small diagram, translating generic filter controls, scrolling to a separate simulator and matching events back to steps. Keep the graph visible and let the selected step answer the question.

[Compare the original and proposed CRM interaction](workflow-builder/decision.html) · [Proposed laptop view](workflow-builder/proposed.png) · [Original laptop capture](workflow-builder/current.png) · [Original phone capture](workflow-builder/current-phone.png)

The study isolates the condition editor. Change the threshold to $9,000, inspect the highlighted review path, test both routes, then review the change. It demonstrates layout and interaction only. The fixture evaluates one numeric comparison locally. Production should continue to use the shared Filters model and application-provided simulation. The study omits general canvas tools, drag interactions, persistence and live publishing.

## What to preserve

Keep the white space, familiar host inputs, restrained category icons, neutral surfaces and short node summaries. The vertical CRM split is easy to understand at a readable scale. Keep the outline, keyboard connection options, explicit state machine permissions, task-specific pickers and in-context validation. In the recovery story, selecting the owner issue correctly focused the picker. Extra decorative surfaces would make the routes harder to scan.

## 1. Fix the interactions that can mislead people

These are reproducible on the existing Next Supabase explorer. The version findings describe the local Studio integration. They do not establish behavior in a customer's persistence layer.

**Restore can discard work and cross workflow identities.** In [Version history](http://localhost:3100/#/workflow-builder/version%20history), rename a step, open revision 0 and restore. The edit disappears and Undo is disabled. In a separate session, simulate conflict, save an edit, recover a copy and restore revision 1. The copy displays the original workflow again. Studio retains the wrong history and restore copies the historical ID. Scope versions by access and workflow ID. Reject mismatched restores, preserve the current ID and revision, show the changes and apply a restore as one undoable command. Offer to keep a copy if the draft is dirty. Test both sequences against the resulting definition and the next save request.

**The selected node covers an insertion control.** Select Qualify lead at 1366 × 768. The center of the incoming plus resolves to Duplicate. Axe also reports a target-size violation in this editing state. Move duplicate and delete to the node's trailing menu. Keep one insertion control per connection, reveal it on hover and keyboard focus, and make a tap alternative available through the inspector. Use screen-space targets independent of graph zoom. Test that the center of every visible insertion target hits its own button at each supported zoom. Replace “Insert on e1” with “Insert between Validate & map and Qualify lead”.

**Add after can lead to a dead end.** On Qualify lead, choose Add after and select No. Both outcomes are connected, so the selector changes but offers no insertion action. Replace it with an operation on each route. An occupied outcome offers “Insert before Add to review queue”. A free outcome offers “Add step” and “Connect existing”. Make disconnect secondary. Show the branch and destination at the top of the palette and restore focus to the originating control on cancel.

**Execution states overstate what happened.** Open [Run 102](http://localhost:3100/#/workflow-builder/run%20history). The manager is still deciding, yet both future notification steps are labeled skipped. A failed delivery also marks the subsequent task skipped. Initialize untouched steps as unreported. Show Waiting at the decision, and show Skipped only when the engine or a deterministic completed branch supplies that fact. For Run 103, open with the failed notification selected, show the safe error and attempt history, and name the retry scope supplied by the app. Preserve the original failure after a successful retry.

## 2. Give the canvas a readable working scale

At a 1366 × 768 browser size the CRM editor had 1078 × 666 available. These are CSS pixel measurements from the live graph after it settled.

| Example           |  Zoom | Step box | Insert button |
| ----------------- | ----: | -------: | ------------: |
| CRM, 9 steps      | 70.4% | 166 × 44 |       16.9 px |
| Linear, 10 steps  |   50% | 118 × 31 |         12 px |
| Linear, 50 steps  |  9.6% |   23 × 6 |        2.3 px |
| Linear, 100 steps |  4.8% |   11 × 3 |        1.2 px |
| Linear, 250 steps |  1.9% |    5 × 1 |       0.46 px |

The CRM's 14 px title and 12 px summary render at roughly 10 px and 8 px. A manual zoom from 70% to 84% returned to 70% when the inspector opened. Selecting step 201 from the outline left the canvas at 1.9%. The current performance test measures mounted elements. Add a second test for finding, reading and editing a distant step.

- Start near 100% with the trigger or last selection in view. Use Fit as an explicit overview action. Preserve user zoom across panel changes and insertion. Pan only enough to reveal the selected node and nearby route. Outline search, validation and history should reveal their targets at a readable scale.
- Compact the default vertical rhythm before shrinking type. The study fits the same nine steps in the same laptop frame using 244 px cards, roughly 56 px height, 14/12 px text, short straight connectors and extra space at the fork. Expand spacing for custom content and visible insertion targets.
- At overview scale, switch to simplified shapes, route density and issue markers. Hide microtext and tiny inline buttons. Clicking a cluster or choosing a search result returns to editing scale. Keep the navigator keyboard-accessible.
- Label each outgoing wire at the split. In horizontal layout the current bottom labels no longer sit beside their right-hand handles. Anchor each label to its port in both directions. In the state machine, distinguish “Mark won” and “Mark lost” from the shared permission “close”. Highlight incoming and outgoing paths for the selected status, with a list of allowed transitions beside it.

## 3. Make the inspector do the user's job

**Give the step one name.** Replace the generic Inspector heading, Check condition label and persistent name input with a compact type label and editable title. Lead with the decision. In the current single-rule example Filter, a chip, Edit filters, Clear filters and Reset configuration compete with the actual value. Expose the field, operator and amount directly. Keep the same controlled Filters owner. Open the full builder for grouped rules and keep complex or unavailable expressions intact.

**Put cause and effect together.** Format the amount as currency in summaries. State which upstream field supplies the comparison. In Test mode, show the sanitized sample, resolved value, evaluated rule and chosen destination together. Mirror the branch name in the inspector and graph. Mark the selected node with a focus ring, the simulated route with a line and checks, and a failure with an icon and text. Reserve red for blocking states. Do not change card height as each execution status appears. Keep testing side-effect free and clear stale results on an edit.

**Make mapping scannable.** At laptop height only three of four destinations fit before scrolling in the current inspector. Start with “4 of 4 required fields mapped”. Use one row per destination with source and resolved preview. Expand the selected row for its variable picker, literal value, transform and clear action. Offer a wider mapping view for large schemas. Retain the last binding when a user briefly toggles to a constant. Use typed inputs for money, dates and booleans. Link a field error to its control.

**Teach the first move.** In [Minimal](http://localhost:3100/#/workflow-builder/minimal), selecting Create task first immediately produces two issues. Make the empty canvas itself an Add trigger button with eligible triggers first. Keep a deliberate way to add disconnected work. After a trigger is chosen, offer a connected next step. Show the next required action before surfacing preventable errors.

## 4. Keep routine controls visible and consequential actions clear

- The desktop header has 12 actions. Group Add, Undo and Redo as editing tools. Move direction, minimap and Fit into canvas controls. Give outline and validation a visible text or count state. Group saved status, Test and Review changes on the right. Show issues as “2 errors · 1 warning”, with the step name, exact remedy and a link to the affected control.
- Saving an edit returned the status to “Draft”. Publishing twice produced revisions 3 and 4 with zero business changes between them. Separate save acknowledgement from release state. Show “Saved just now” and “Live v3 · Draft changed” when appropriate. Compare meaningful values such as “Budget threshold $5,000 → $9,000” and “Owner Sarah → Mei”. Distinguish layout changes. Let the host prevent redundant publishes unless republishing is intentional.
- On a 390 × 844 viewport, the toolbar consumes 105 px and the insertion targets are about 16 px. Make a structured outline the default authoring surface on narrow containers. Offer a Canvas switch, full-width sheet with a named back destination and sticky primary action. Preserve branch position after editing. Use a 44 px touch target as a design goal. Verify with the software keyboard open.
- Closing the desktop inspector left focus on the document body. Return it to the invoking node, edge or toolbar control. If that node was removed, choose the nearest surviving neighbor. Include zoom, keyboard help, visible focus and screen-reader announcements in the review.

## 5. Design run history for triage

In [Run history](http://localhost:3100/#/workflow-builder/run%20history) the table was 1348 px wide inside 1076 px. The Inspect action began at x=1493 on a 1366 px display. Playwright can auto-scroll to it, obscuring the discovery problem.

Make the run ID or workflow name the persistent link. Prioritize status, current or failed step, start time and duration. Combine workflow and ID if space is constrained. Format timestamps in the user's zone with an exact timestamp available. Distinguish “Recovered · 2 attempts” from unresolved failure. Surface a filter for items needing attention. Keep metrics secondary and collapse the chart when the sample has no useful variation.

## Source map

Line numbers refer to the reviewed checkout. Package paths are relative to [component source](../components/workflow-builder/src/), preview paths to [explorer examples](../previews/workflow-builder/).

| Location                                                                                           | Review point                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `builder.tsx:572`, `builder.tsx:596`, `builder.tsx:660`                                            | External draft replacement resets history. Selection lacks focus return. Branch insertion falls through to an outcome selector. |
| `builder.tsx:740`, `builder.tsx:874`, `builder.tsx:897`, `builder.tsx:1042`                        | Refit on insert, save status, toolbar hierarchy and mobile sheet.                                                               |
| `canvas.tsx:97`, `canvas.tsx:166`, `canvas.tsx:187`, `canvas.tsx:288`, `canvas.tsx:455`            | Port alignment, overlapping controls, scaled targets and resize-driven fit.                                                     |
| `controls.tsx:350`, `controls.tsx:473`, `controls.tsx:497`                                         | Mapping rows, issue context and outline selection.                                                                              |
| `review.tsx:34`, `review.tsx:50`, `review.tsx:230`                                                 | Unknown execution state, raw timestamps and restored identity.                                                                  |
| `commands.ts:297`                                                                                  | The diff names changed keys but leaves the old and new values out.                                                              |
| Preview `configuration.tsx:82`, `index.tsx:204`, `index.tsx:261`, `index.tsx:277`, `index.tsx:298` | Filter controls, scoped snapshots, recovery and simulation below the editor.                                                    |
| Preview `history.tsx:60`, `history.tsx:89`, `history.tsx:200`                                      | Previous failure versus current status, column priority and hidden row action.                                                  |

## How to judge a redesign

Start with the four reproducible interaction problems. Then ship the readable viewport and decision inspector together. Extend that interaction to mobile, mappings and run history. Keep the existing graph model and host component library.

1. Give someone a $7,500 enquiry. Ask where it goes, then change the threshold to $9,000. They should be able to explain the new destination without page scrolling on a laptop. Test just below, at and above the threshold.
2. Ask them to insert a step on the No branch with the condition already selected. Confirm that the Yes branch is unchanged, one Undo reverses the insertion and no click duplicates the condition.
3. Find step 201, edit it, close the panel and continue by keyboard. Verify readable scale, focus return and no forced refit.
4. Recover a conflicting draft, compare a prior version and undo a restore. Check the draft ID and revision before saving.
5. Find Run 103 without horizontal scrolling. Identify the failed step and describe what retry will do. Contrast with Run 102 and confirm nobody reads the pending decision as a skipped action.

Evidence comes from source inspection and Chromium interactions on the existing Next Supabase host. The review used the [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) for focus, target size, feedback and content checks. Axe scanned the selected desktop condition and mobile inspector sheet. The sheet had no findings in that scan. The earlier read-only viewer scan exercised a different state. Physical touch, assistive technology and observed customer usability remain unverified.
