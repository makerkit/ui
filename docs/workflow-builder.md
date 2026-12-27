# Workflow Builder in MakerKit UI

Start with the [empty editor](http://localhost:3100/#/workflow-builder/minimal) and the [package quickstart](../components/workflow-builder/README.md). The registry item contains the editor, the server-safe model and its guide. Integrations below live in this workspace. The explorer uses synthetic data and local state throughout, including save and publish.

## Try North Studio

1. Open [Stack Forms routing](http://localhost:3100/#/workflow-builder/stack%20forms%20routing). Open **Map Organization** and select **Project type**. The new preview is Campaign.
2. Select **Qualify lead**. Change **Threshold (USD)** from 5000 to 9000. The $7,500 sample now follows **No → Add to review queue**. Open **Test both routes** for values below, at and above the threshold. **Advanced** opens the full Filters editor. Use **Test** for a separate simulation with a $10,000 enquiry and **Review changes** for the proposed release.
3. In [Version history](http://localhost:3100/#/workflow-builder/version%20history), rename a step, open **Versions**, compare revision 0 and choose **Keep a copy and restore**. Undo restores your edit. Simulate a conflict, save and recover into a copy with its own revision history. A workspace switch creates a fresh editor session and clears the previous selection.
4. Open [Run history](http://localhost:3100/#/workflow-builder/run%20history). Choose **Needs attention** and inspect Run 103. The failed step opens directly. Retry delivery. Both attempts remain on the original snapshot. Run 102 can be resumed or cancelled.

The [shared definitions](../previews/workflow-builder/domain.ts) drive both the browser simulator and the [Stack integration](../examples/workflow-builder/stack.mts). The harness serializes two CRM versions with different mappings and thresholds. The form revision selects a versioned acceptance policy. Each policy loads its own immutable definition under the tenant, parses and verifies it, and evaluates the configured steps. A unique submission key protects the run. Per-step keys protect effects and tasks. Membership checks precede assignment, task creation and notification publication. A forced transaction failure leaves no committed run effects. A separate worker exercises retry with a fake sender and deterministic time.

The server example admits only the CRM topology and supported edits to mapping, condition and owner. It rejects other shapes. The browser has no write path to PGlite. For your app, replace the demo session with authenticated context and store drafts separately from immutable revisions. Use the existing service to verify eligibility, content, limits and expected revisions transactionally. Keep arbitrary callbacks, credentials and vendor payloads out of the graph.

On a phone, choose a step from the outline and use **Back to outline** to continue. On desktop, fold a route from the decision inspector or search the outline for a destination. Try **Fit View** in [Large workflows](http://localhost:3100/#/workflow-builder/large%20workflows) with 250 steps and choose a section to resume editing.

## Map Stack capabilities to steps

These are application choices for representing operations. The trigger names belong to the host. No automatic event discovery or arbitrary graph execution is assumed.

| Library         | Application trigger, condition or action                                                                                                                  | Evidence                                              |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Forms           | Publish, checkpoint and branch inside a form. Accept a final submission through its pinned policy. Link authorized amendments to the previous submission. | Real SDK and PGlite                                   |
| Approvals       | Pause on a vendor or purchase decision. Verify assignee and subject version. Save a unique resume event on an applied purchase decision.                  | Real SDK and PGlite                                   |
| Notifications   | Publish a scoped inbox and email request in the transaction. Retry delivery after commit with the original key.                                           | Real SDK, fake delivery                               |
| Stack Kit       | Share SQL transaction boundaries, migrations, test clock and database across the integrations.                                                            | Real testing infrastructure                           |
| Booking         | On booking creation, schedule a reminder. Recheck cancellation and the current scheduled time before delivery.                                            | Simulation with Calendar controls                     |
| Conversations   | Use authorized thread data as the input to a category rule.                                                                                               | Support fixture                                       |
| Shared Inbox    | Route the selected category to the eligible operator queue, falling back to General.                                                                      | Support fixture                                       |
| Imports         | Inspect failed row counts after completion, notify the administrator once and record the outcome.                                                         | Completion fixture, real Importer mapping suggestions |
| Files           | Begin document review after a verified upload is attached to the authorized record.                                                                       | Document template only                                |
| Messaging       | Schedule a movable guest reminder and check recipient consent at delivery.                                                                                | Future adapter                                        |
| Integrations    | Publish an allowed tenant event to subscriptions and let a worker handle signed delivery retries.                                                         | Future adapter                                        |
| Data Exports    | Check export completion and expiry before sharing a newly authorized download.                                                                            | Future adapter                                        |
| Bulk Operations | Submit a reviewed selection, resume in bounded batches and branch on per-record outcomes.                                                                 | Future adapter                                        |
| Change History  | Record a versioned transition inside the record transaction and project safe details into Timeline.                                                       | Future adapter                                        |
| Usage Metering  | Record each billable action once with a stable event identity.                                                                                            | Future adapter                                        |
| Limits          | Reserve capacity before queuing work and settle or cancel it on completion.                                                                               | Future adapter                                        |
| Entitlements    | Check feature access from the authorized plan and overrides before allowing an integration.                                                               | Future adapter                                        |
| Public Intake   | Guard a public request before invoking the form or booking service.                                                                                       | Future adapter                                        |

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
node tools/workflow-stack.mjs
pnpm exec playwright test tests/workflow-builder.spec.ts --reporter=line
pnpm build
pnpm api-report
node tools/workflow-check.mjs
pnpm ready
```

The Stack runner also compiles the two package recipes and closes the disposable database. The registry checker compares every variant, hash, source file, required UI export and React instance with the prepared host. Other kit checks read manifests only. Clean installation, upgrades, production builds and cross-kit execution remain release checks.

Two local Chromium runs of the redesigned editor mounted 10, 50, 100 and 250 steps with their paths in 113–236, 118, 190–194 and 461–562 ms respectively. These samples include the Playwright click and assertions on the shared development host. They measure DOM mounting only. Frame rate, large fan-out and customer hardware need separate measurement. The tests also find, rename and refocus step 201 while preserving manual zoom, and exercise keyboard navigation from the 250-step overview.

The [design review](workflow-builder-design-review.md) includes the original observations and updated [desktop](workflow-builder/editor.png) and [mobile](workflow-builder/mobile.png) captures. Browser coverage includes keyboard authoring, simulated touch at 390 × 844, a shorter viewport and axe checks on the viewer, active decision and inspector sheet. Physical devices, software keyboards and assistive technology still need manual review.
