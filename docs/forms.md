# From a customer brief to an approved response

Start with the [minimal renderer](../components/forms/README.md), [visual builder](../components/form-studio/README.md) or [review queue](../components/form-review/README.md). All three packages contain editable React 19 source. Use host controls for fixed application forms, Properties for record edits, Forms for versioned questions and respondent journeys, Studio when customers author them, and Workflow Builder for business actions after acceptance.

## Run the shared explorer

Use the existing Next Supabase checkout, installed dependencies and built Stack checkout at `../stack`. The local links use package exports from that checkout. Webpack resolves those links outside the host. Run once and reuse the server.

```sh
HOST_FOLDER=next-supabase pnpm dev --host next-supabase --reuse-deps --webpack
```

1. In [Form Studio](http://localhost:3100/form-studio) change the first question to Contact name. In Logic, select the budget condition and set it to 7500.00. Simulation with a name, email and 6000.00 skips Production details. A budget of 9000.00 takes that page. Move a node, then undo and redo the condition. Layout and viewport are independent of business logic.
2. In Preview, try the mobile width and conversational presentation. Return to Writing or Design to edit the original question. Publish and open v1. The published copy stays fixed while you continue to edit. The explorer saves drafts and revisions in this browser. Sample uploads are temporary.
3. Try [vendor onboarding](http://localhost:3100/#/forms/vendor%20onboarding). International vendors need tax registration. Add a contact, add a location, then try a file. The local upload adapter simulates progress. For [recovery](http://localhost:3100/#/forms/failure%20and%20recovery) choose Concurrent edit, save, edit the email and save again. Compare, resolve and save the merged draft.
4. In [submission management](http://localhost:3100/form-review) filter the queue, assign a reviewer, compare a proposed correction, record a decision and export selected rows. [Analytics](http://localhost:3100/#/form-review/response%20analytics) uses labeled sample data. These stories have independent fixtures. For persistent results use the server integration below.

## Write a form

Open the [dinner invitation](http://localhost:3100/form-studio?example=dinner&view=writing). Click the end of a question and press Enter to write below it. Type `/email` on a new line and press Enter to add a question there. In the [reader survey](http://localhost:3100/form-studio?example=reader&view=writing) do the same inside a column: the new line and question stay in that column, and the block beside it does not move.

Drag from a paragraph across the questions below it. Copy the selection, open another form and paste it into the text. A rule that needs a question you did not copy is left out, and Studio says so. Paste a list of questions as plain text to create them in one step.

![Writing with columns, sections and questions](forms/writing.png)

## Design a responsive form

Open the [watercolor class](http://localhost:3100/form-studio?example=class&view=design). Drag the divider between the text and the picture. Choose **Mobile** in the inspector and change the order or hide the picture: the desktop version stays as it was. Drag **Email address** below **Your name** and undo.

The [guest list](http://localhost:3100/form-studio?example=guests&view=design) repeats one linked section. Change its spacing in one copy and see it in all of them, while every guest keeps a separate name and answers.

![Compare view with the outline and inspector](forms/build.png)

## Build a conversation

Open the [trip finder](http://localhost:3100/form-studio?example=trip&view=journey). Edit the welcome title on the screen, add a picture to a question and choose its side. The list on the left shows where each answer leads. **Play** runs the form from the current screen. A new branch reads “Not used yet” until it has a condition and a destination, so a half-finished rule never changes what respondents see.

![The welcome screen with its picture, the list of screens and the settings beside it](forms/journey.png)

Open the [two-tap poll](http://localhost:3100/form-studio?example=poll&view=design) for a pop-up. Its choices are **Buttons**, and **Continue after answering** moves on with each tap. Try it in Preview, or in a dialog under [Pop-up poll](http://localhost:3100/#/forms/pop-up%20poll).

![Button choices that continue by themselves, in a dialog on a phone](forms/buttons.png)

Stack keeps the ordered fields, validation and routes. The companion presentation carries the layout, media and responsive styles. The application must validate, save and publish the two together. See the [Studio guide](../components/form-studio/README.md) and the [renderer layouts](../components/forms/README.md).

## Workspaces

![The trip finder’s pages, the branch that skips one and both endings in Logic](forms/logic.png)

Open **Simulate** to try the active route. **Manage scenarios** keeps separate sets of sample answers. Click an edge label to inspect the actual rule. **Arrange** clears manual positions.

![Submission queue with a selected respondent and review actions](forms/review.png)

Choose **Needs review** to work through the queue. **Answers** uses the historical revision. **Activity** shows the review trail and **Changes** compares the proposed correction. On a phone, open the respondent and use **Queue** to return to the same view.

[See Journey on a phone in the dark theme](forms/mobile.png).

The explorer provides editable AI prompts and generates a combined plugin command for each story. The commands target the private registry. No installation or publishing takes place in these examples.

## Connect the service

The [executable integration](../examples/forms/stack.mts) uses the actual Stack store. Run it from this repository.

```sh
pnpm exec tsc -p examples/forms
node --import ./examples/forms/runtime.mjs examples/forms/stack.mts
```

The test database runs in memory and closes in a finally block. The workshop test duplicates a page with the Studio document planner, publishes the definition and stores its presentation in a tenant-scoped JSONB fixture keyed by publication. Reloading the two verifies that the copied page still has nine layers, its mobile image height and the correct placeholder. The host owns transactional storage. It creates a tenant form from the same `lead` definition used in Studio, applies the reviewed branch commands, serializes the captured definition, saves, publishes and checks the evaluator against the collector. It then exercises idempotency, rollback, conflict resolution, historical resume, isolation, amendments, exact calculations, survey extensions, private scoring, scoped attachments, lookups, funnel and exports. The Fetch round trip uses real handler and client serialization without a network listener.

| Layer                                                                                                                        | Owner                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Questions, visible path, repeat changes, formulas, rule validation, publication and receipt semantics                        | Stack Core, Client and Forms service |
| Controls, progress, navigation, editable graph, confirmation and review surfaces                                             | MakerKit UI                          |
| Tenant and actor resolution, capabilities, storage, retention, access revocation, application endpoints and review decisions | Application                          |
| Rich content, booking, collaboration, delivery, customer support and workflow execution                                      | Optional integrations                |

**Version baseline.** Tested with local Stack revision `5c8dfbb`. Use matching 1.0.1 releases of `@makerkit/forms`, `@makerkit/forms-core` and `@makerkit/forms-client`. The service import in UI source is type-only. Tests use `@makerkit/forms-testing` 1.0.0. The reference uses Public Intake 1.1.2, Booking 1.1.0, Workflows and Notifications 1.0.0, and Stack Kit 1.1.2. The optional Yjs binding is 1.0.0. Confirm registry access to these versions before distribution. The SDK links in this workspace are development-only.

### Load, edit and publish

Resolve an authorized `team = forms.forTenant(tenantId)` and `collector = team.forCollector(collectorId)` on the server. Scope queries and caches by actor, permissions and revision. Never accept either identity from the definition or answer body. For a new form use `team.createForm({ key, definition, policy })`. Give `createAuthoringDraft` the editable reference, authorized definition, current publication reference and extension registry. A local template identity from `instantiate` is only suitable for a sandbox.

Capture a candidate at review time. Persist using `updateDefinition` with the captured editable reference. Publish using `prepareStudioPublication(candidate, publicationId, cutover)` and `team.publishDefinition`. Recheck actor, publish capability, referenced resources and expected versions transactionally. Preserve the publication ID on uncertain writes. Reconcile against server state before replacing a local draft. Keep node positions, safe rich content, appearance and theme in a companion record keyed by the same revision. Validate and publish the pair together.

A page has ordered conditional branches and implicit fallthrough. Use a branch on an earlier page to skip another page. A conversational screen can be smaller than a step. Step-level visibility and arbitrary default wires have no independent Stack command. Use earlier, compatible answers, scoped repeat references and authorized context. In the [quote template](../components/form-studio/src/templates.ts), multiply day rate by days using `calculated_decimal`. Keep decimal strings exact, convert to integer minor units only at a bounded money control, and re-evaluate at acceptance. Keep private scores exclusively in authorized service results.

For signed-in submissions mount `createCollectorHandlers` as separate POST routes for submit, preview and the collector operations you support. Resolve identity before decoding and authorize the command against the expected publication or owned submission. Apply CSRF checks, size limits and rate limits appropriate to your application. On resume load `collector.getSubmissionView(id)` to recover the pinned publication, including after a newer version is live. Remove all old client state when access changes. Handle denied, erased and closed revisions explicitly.

For small public forms see [the Public Intake adapter](../examples/forms/public.mts). It expects the answers object directly. Use a dedicated route for this contract. The SDK Fetch transport sends a command envelope to the collector handlers. Resolve the allowed origin, IP from trusted infrastructure, publication, scoped collector and stable request key on the server. Bound bytes, reject invalid origin, validate the active definition and enforce rate limits before acceptance. Return a generic refusal. Keep file upload, lookup access, secret context and private calculations on separately authorized paths. Avoid including personal data in logs or error responses.

### Extend the field registry

The [SKU extension](../previews/forms/sku.ts) and [control adapters](../previews/forms/fixtures.tsx) share one normalization contract. Register the same extension on the service and UI. Include survey extensions if used.

```tsx
import {
  createCustomFields,
  surveyFields,
  type CustomFieldExtension,
} from '@kit/forms/model';

export const sku: CustomFieldExtension = {
  id: 'sku',
  version: 1,
  validateConfig: (config) => config === null,
  normalize: ({ value }) =>
    typeof value === 'string' && /^SKU-[0-9]{4}$/.test(value)
      ? { ok: true, value }
      : { ok: false, reason: 'invalid_sku' },
};
export const extensions = createCustomFields([...surveyFields, sku]);
```

Use a field with `type: 'custom', extension: 'sku', version: 1, config: null` and stable ID and label. Send `{ type: 'custom', value }` through the control change callback. Pass the same extensions to the authoring draft, builder, client session and renderer. Register an insertion tool with a unique slash command. Treat unavailable versions as requiring recovery. For a rich introduction store Editor JSON separately and render authorized content with `@kit/editor/render`. For an actual rich answer use a custom extension with document and reference validation.

- **Lookups** use a source ID and version. Keep dependent bindings in the definition. Use Entity Picker with abortable pages and a batch resolver scoped to tenant, access revision and parameters. Preserve missing IDs for correction. The service verifies membership again at submit.
- **Files** use a scoped, cancellable upload returning an opaque ID. Validate count and size in the UI. Verify tenant, owner, file status, type and scan results before acceptance. Supply an authorized display callback and expire abandoned uploads. Treat a preview asset ID as untrusted.
- **Drafts** preserve the submission reference, base answers and pending request. Use the SDK recovery APIs with protected, expiring storage. When a response is lost, retry the exact command and key. Merge only against a freshly authorized draft. Never assign new IDs when changing repeat order.
- **Accessibility** includes legends, labeled controls, error focus, keyboard alternatives to drag and accessible summary navigation. Retest custom controls, locales and dark tokens. Scope automated scans to the rendered surface and supplement them with manual keyboard, touch and screen-reader checks.

### Review, exports and metrics

Pass only approved historical projections. Use `querySubmissionsForReview` after validating filter fields, apply answer paths explicitly and bind a correction to its original through `amendsSubmissionId`. Check lineage using `getSubmissionLineageForReview`. Export by permission and immutable revision with `exportSubmissionsForReview`. `ndjson` retains nested rows. `flat_csv` writes separate repeat streams via `writeRepeat` with group paths and row relationships. Preserve these keys instead of multiplying unrelated groups. Use `writeRevision` for a historical data dictionary. Keep context and private scores excluded by default. For large jobs enqueue an authorized snapshot in your existing Data Exports service, report job status, then reauthorize the expiring download.

Load `getSubmissionFunnelForReview({ form: published.ref })`. Keep dates, timezone and revision visible. Distinguish persisted starts from view events. Compute abandonment only for a defined start cohort and window. Compute average completion time from matched start and finish events. For NPS use the percentage of valid 9–10 answers minus the percentage of 0–6 answers, including passives in the denominator. Pass authorized aggregates through Metrics cards and charts in the analytics children slot.

### Automate after acceptance

Open [Forms to Workflows](http://localhost:3100/#/form-studio/forms%20to%20workflows) to simulate a submitted brief. The local demonstration uses an editable workflow. The [server implementation](../examples/workflow-builder/north.mts) pins the published automation, stores a run with acceptance, dispatches after commit and validates approval decisions. Use stable deduplication keys for CRM tasks, reviewer alerts and outgoing work. Never send external requests inside the acceptance transaction.

```sh
node --import ./examples/workflow-builder/runtime.mjs examples/workflow-builder/stack.mts
node --import ./examples/workflow-builder/runtime.mjs examples/workflow-builder/check.mts
node tools/notification-stack.mjs
node --import ./tools/inbox/register.mjs --test --test-name-pattern="Shared Inbox reference|Forms acceptance" tools/inbox/stack.test.ts
```

See [transactional notifications](../examples/notification-center/stack.mts) for safe reviewer links, and [Shared Inbox](../tools/inbox/reference.ts) for replay-safe tickets. Use Calendar for pending requests. Confirm availability and deduplicate reservations in Booking with a service-owned time zone. A receipt alone does not reserve a slot.

### Optional collaboration

For one author, keep a single `createAuthoringDraft` and local history. For concurrent editors use captured versions, reload and explicit reconciliation. For realtime rooms install `@makerkit/forms-yjs` separately, create a tenant-scoped Y.Doc and bind `createYjsFormDraft(doc, extensions)`. Initialize once before sharing. Subscribe to snapshots, apply validated edits through `updateDefinition` and use `renameId` for identity changes. Keep invalid merged snapshots available for repair. Validate incoming updates on a disposable document using `applyFormsUpdate`. Discard rejected document state and request a complete resync for incomplete updates. The application owns authenticated transport, persistence, awareness and undo policy. Publish only a valid, version-checked snapshot. The default Studio does not connect to a room.

## Verification and distribution

For a private check that includes Form Studio, export `NEXT_PUBLIC_ENABLE_FORM_STUDIO=true` first. Leave it unset to check that only Forms and Form Review ship. Run `pnpm build`, `pnpm api-report`, `pnpm ready` and `pnpm exec playwright test tests/forms.spec.ts --trace off` with the shared explorer running. Test fixtures live outside customer packages. Run `node examples/forms/registry.mjs` after the build on the synced shared host to check package contents, hashes, UI exports and dependencies. The generated private registry declares package dependencies, host exports and source ownership. Review custom edits against a known original before upgrades. The representative host uses existing dependencies. Other hosts, clean installation, upgrade rehearsal and coordinated releases require separate verification.

[Renderer API](api/forms.md) · [Studio API](api/form-studio.md) · [Review API](api/form-review.md)
