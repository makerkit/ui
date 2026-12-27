# Workflow Builder in MakerKit UI

Start with the [empty editor](http://localhost:3100/#/workflow-builder/minimal) and the [package quickstart](../components/workflow-builder/README.md). The registry item contains the editor, the server-safe model and its guide. Integrations below live in this workspace. All examples use synthetic data. Most stories simulate locally in the browser. Stack automations uses a server database and a local execution provider.

## Run North Studio against Stack

1. Use the existing Stack build with the six Workflows packages, Forms, Approvals and Notifications. Open [Stack automations](http://localhost:3100/#/workflow-builder/stack%20automations) in the shared development explorer. The default is real local Cloudflare Workflows on Miniflare. **New local workspace** creates a different synthetic tenant using the local Stack driver. A remount starts fresh. This preview has no production deployment or external sender.
2. **Submit form · v1** finalizes a published form for $7,500, creates a Juniper deal, assigns Sarah, publishes to her inbox and waits before creating a task. A day lasts 400 ms here. **Inspect** shows the stored steps, branch, timestamps and original layout.
3. Select **Validate & map**. Map Organization to Project type. Select **Qualify lead**, change the threshold to 9000 and save the draft. **Test** runs the server's explicit simulators against the edited graph without business writes. A real submission still uses v1.
4. Open **Review changes** and **Publish**. The save used revision 2 and publication creates v3. Submit $7,500 and choose **Approve** or **Reject**. A review task and notification precede the decision. Approval adds a contact task. Submit $11,500 to see Campaign as the new organization. Inspect the first run again to compare.
5. Add a task or change a delay and publish another revision. The Worker stays the same. The server enforces allowed CRM dependencies, recipients and step types. To test lost acknowledgements, stale saves, cross-workspace access and cancellation, run the suites below.

### Check what was saved

| Action                                   | What to expect                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Save a draft                             | The editor shows the new revision. The submit button still names the last publication.                                      |
| Test the draft                           | The simulator uses the current layout and rules. It creates no submission, approval or notification.                        |
| Publish and submit                       | A new run uses that publication. Inspecting an older run still shows its original graph.                                    |
| Approve or reject                        | The decision and signal commit together. The list refreshes while the worker resumes. Use **Refresh** to check immediately. |
| Retry a submission after a lost response | The same key and budget recover the original submission. Check **Recent runs** before starting another enquiry.             |

If another author saves first, choose **Recover draft**. Compare the server copy with your local edits before applying them. Changing workspaces or remounting the story starts a new demo session.

### Follow the integration

- [Editor and history](../previews/workflow-builder/live.tsx) connect save, publication, recovery, simulation, versions and the original run viewer. Each remount isolates late responses. Recovering a conflict preserves the local copy for review. Recent runs includes the last ten submissions and every older active run, up to twelve active runs at once. The list refreshes while work is pending, including after an approval. Choose **Refresh** to reconcile it immediately.
- [Development route](../previews/workflow-builder/service.ts) loads the [local session handler](../examples/workflow-builder/server.mts) only in development. It accepts same-host JSON posts. The synthetic workspace token is separate from the tenant. It grants access to sample data only. Replace it with authenticated server-derived scope and CSRF protection in a real app.
- [North Studio](../examples/workflow-builder/north.mts) registers the public SDK contracts. It binds Forms acceptance to the same SQL transaction as the trigger receipt and pending dispatch. A provider step calls the scoped engine, which loads the pinned version, checks access and executes only registered handlers. Approval decisions and signals share a transaction. Failed dispatch uses the same provider identity. The demo dispatches work during requests and refreshes. Production needs an independent dispatcher.
- [Stack setup](https://github.com/makerkit/stack/tree/main/libraries/workflows) covers migration, Drizzle, deployment compatibility, retries and operator recovery. Use workspace packages until publication. The MakerKit CLI installs editable UI plugins only. Install Stack server SDKs separately with pnpm. Keep the testing SDK and Miniflare out of production exports.
- [Conformance](../examples/workflow-builder/check.mts) compares recorded sequences and transformed mappings across the simulator, local driver and Miniflare. [The original harness](../examples/workflow-builder/stack.mts) also exercises a versioned vendor graph with real correction, amendment, approval and rejection.

## Try the browser-only stories

1. Open [Stack Forms routing](http://localhost:3100/#/workflow-builder/stack%20forms%20routing). Open **Map Organization** and select **Project type**. The new preview is Campaign.
2. Select **Qualify lead**. Change **Threshold (USD)** from 5000 to 9000. The $7,500 sample now follows **No → Add to review queue**. Open **Test both routes** for values below, at and above the threshold. **Advanced** opens the full Filters editor. Use **Test** for a separate simulation with a $10,000 enquiry and **Review changes** for the proposed release.
3. In [Version history](http://localhost:3100/#/workflow-builder/version%20history), rename a step, open **Versions**, compare revision 0 and choose **Keep a copy and restore**. Undo restores your edit. Simulate a conflict, save and recover into a copy with its own revision history. A workspace switch creates a fresh editor session and clears the previous selection.
4. Open [Run history](http://localhost:3100/#/workflow-builder/run%20history). Choose **Needs attention** and inspect Run 103. The failed step opens directly. Retry delivery. Both attempts remain on the original snapshot. Run 102 can be resumed or cancelled.

The [shared definitions](../previews/workflow-builder/domain.ts) drive both the browser simulator and the [Stack integration](../examples/workflow-builder/stack.mts). The harness serializes two CRM versions with different mappings and thresholds. The form revision selects a versioned acceptance policy. Each policy loads its own immutable definition under the tenant, parses and verifies it, and evaluates the configured steps. A unique submission key protects the run. Per-step keys protect effects and tasks. Membership checks precede assignment, task creation and notification publication. A forced transaction failure leaves no committed run effects. A separate worker exercises retry with a fake sender and deterministic time.

The older synchronous CRM policy test admits only the CRM topology and supported edits to mapping, condition and owner. It rejects other shapes. The browser-only stories have no write path to PGlite. For your app, replace the demo session with authenticated context and store drafts separately from immutable revisions. Use the existing service to verify eligibility, content, limits and expected revisions transactionally. Keep arbitrary callbacks, credentials and vendor payloads out of the graph.

On a phone, choose a step from the outline and use **Back to outline** to continue. On desktop, fold a route from the decision inspector or search the outline for a destination. Try **Fit View** in [Large workflows](http://localhost:3100/#/workflow-builder/large%20workflows) with 250 steps and choose a section to resume editing.

## Map Stack capabilities to steps

These are application choices for representing operations. The trigger names belong to the host. No automatic event discovery or arbitrary graph execution is assumed.

| Library         | Application trigger, condition or action                                                                                                                  | Evidence                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Forms           | Publish, checkpoint and branch inside a form. Accept a final submission through its pinned policy. Link authorized amendments to the previous submission. | Real SDK and PGlite                           |
| Approvals       | Pause on a vendor or purchase decision. Verify assignee and subject version. Save a unique resume event on an applied purchase decision.                  | Real SDK and PGlite                           |
| Notifications   | Publish a scoped inbox and email request in the transaction. Retry delivery after commit with the original key.                                           | Real SDK, fake delivery                       |
| Stack Kit       | Share SQL transaction boundaries, migrations, test clock and database across the integrations.                                                            | Real testing infrastructure                   |
| Booking         | On booking creation, schedule a reminder. Recheck cancellation and the current scheduled time before delivery.                                            | Simulation here, real SDK in Stack tests      |
| Conversations   | Use authorized thread data as the input to a category rule.                                                                                               | Support fixture here, real SDK in Stack tests |
| Shared Inbox    | Route the selected category to the eligible operator queue, falling back to General.                                                                      | Support fixture here, real SDK in Stack tests |
| Imports         | Inspect failed row counts after completion, notify the administrator once and record the outcome.                                                         | Real Imports completion in Stack tests        |
| Files           | Begin document review after a verified upload is attached to the authorized record.                                                                       | Document template only                        |
| Messaging       | Schedule a movable guest reminder and check recipient consent at delivery.                                                                                | Future adapter                                |
| Integrations    | Publish an allowed tenant event to subscriptions and let a worker handle signed delivery retries.                                                         | Future adapter                                |
| Data Exports    | Check export completion and expiry before sharing a newly authorized download.                                                                            | Future adapter                                |
| Bulk Operations | Submit a reviewed selection, resume in bounded batches and branch on per-record outcomes.                                                                 | Future adapter                                |
| Change History  | Record a versioned transition inside the record transaction and project safe details into Timeline.                                                       | Future adapter                                |
| Usage Metering  | Record each billable action once with a stable event identity.                                                                                            | Future adapter                                |
| Limits          | Reserve capacity before queuing work and settle or cancel it on completion.                                                                               | Future adapter                                |
| Entitlements    | Check feature access from the authorized plan and overrides before allowing an integration.                                                               | Future adapter                                |
| Public Intake   | Guard a public request before invoking the form or booking service.                                                                                       | Future adapter                                |

A checkpoint saves progress within Forms. The separate routing example uses a form outcome and creates no CRM run. Vendor onboarding tests the international compliance path, a correction decision, amendment eligibility and the domestic procurement path. The purchase example records the next step durably. A production dispatcher must still claim the event, reauthorize the subject and record completion or failure.

## Adapt the Internal Tools Kit

Use [fromResource](../previews/workflow-builder/domain.ts) on a safe projection of the existing resource definition. Expand each source into its own labeled edge. In [Kanban transitions](http://localhost:3100/#/workflow-builder/kanban%20transitions) move Juniper from Lead to Qualified and Proposal, enter a follow-up date and return to Qualified. Restricted closure demonstrates denial. The [board example](../previews/workflow-builder/board.tsx) uses an in-memory transition callback for this one-card fixture.

In the application, keep the resource column, action checks and audit operations in the existing record service. Lock and verify the record, ownership, original status, expected version and ordered neighbors. Resolve the transition with transitionOf, authorize its action, and commit the transition and timeline together. Preserve final-state assignment rules. Send the same request ID through retries and refetch uncertain outcomes.

For optional modules, model approvals as a wait with a versioned subject. Use recipient-scoped notifications and opaque connector references. Capture schedule and zone for reports. For imports, exports and bulk operations show the reviewed scope, progress and failed rows. Email campaigns need audience review and delivery state. AI tasks need an authorized operation and bounded inputs. These patterns are based on static review. There is no runtime dependency on Internal Tools, Drizzle or Cloudflare.

## Extend a story

- [Inspector examples](../previews/workflow-builder/configuration.tsx) combine Filters, Properties, Entity Picker, Editor, Calendar and Importer. ConditionEditor validates authorized upstream fields. Ordered support rules stop at the first match. Reverse priority preserves port IDs. The final Other route handles unmatched categories.
- [Run history](../previews/workflow-builder/history.tsx) composes Data Table, Filters, Metrics, Timeline and Notification Center. Client processing is for the complete sample list. For a server endpoint apply authorized filters before aggregates, counts and paging.
- [Studio](../previews/workflow-builder/index.tsx) owns selection, draft, simulation, versions and scope. [Story prompts](../previews/workflow-builder/stories.tsx) name optional packages so the explorer generates a combined CLI command. The minimal preview uses only the base plugin.

## Verify locally

Use the shared Next Supabase explorer. If needed, start it with `HOST_FOLDER=next-supabase pnpm dev --host next-supabase`. Keep existing built Stack libraries in the sibling Stack checkout or set STACK_ROOT. The following commands use the existing workspace.

```sh
pnpm exec vp test run components/workflow-builder
pnpm exec tsc --noEmit
node tools/workflow-stack.mjs --cloudflare
pnpm exec playwright test tests/workflow-builder.spec.ts --reporter=line
pnpm build
pnpm api-report
node tools/workflow-check.mjs
pnpm ready
```

Omit `--cloudflare` for the database and local driver checks alone. The Stack runner also compiles the two package recipes and closes the disposable database. The registry checker compares every variant, hash, source file, required UI export and React instance with the prepared host. Other kit checks read manifests only. Clean installation, upgrades, production builds and cross-kit execution remain release checks.

Two local Chromium runs of the redesigned editor mounted 10, 50, 100 and 250 steps with their paths in 113–236, 118, 190–194 and 461–562 ms respectively. These samples include the Playwright click and assertions on the shared development host. They measure DOM mounting only. Frame rate, large fan-out and customer hardware need separate measurement. The tests also find, rename and refocus step 201 while preserving manual zoom, and exercise keyboard navigation from the 250-step overview.

The [design review](workflow-builder-design-review.md) includes the original observations and updated [desktop](workflow-builder/editor.png) and [mobile](workflow-builder/mobile.png) captures. Browser coverage includes keyboard authoring, simulated touch at 390 × 844, a shorter viewport and axe checks on the viewer, active decision and inspector sheet. Physical devices, software keyboards and assistive technology still need manual review.
