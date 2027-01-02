# Workflow Builder

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React Flow (`@xyflow/react`) powers the canvas, nodes, connections and viewport. Workflow Builder adds graph validation and editing controls using React and `@kit/ui`.

Build an automation or resource state editor inside a React 19 app. The application owns the records, authorization, transactions, scheduling and execution. You can use the same UI with an existing engine.

Try the full-page [lead intake example](https://ui.makerkit.dev/screens/intake). Open Automation to edit a draft follow-up workflow for sales enquiries.

## Open an empty editor

Run `npx @makerkit/cli plugins add workflow-builder` at the kit root to install the source in `packages/ui/src/plugins/workflow-builder`. Check the existing package first and review custom edits against their original base before upgrading.

The client entry imports `@xyflow/react/style.css` through the package dependency. Keep this import and React Flow attribution. Include the package source in Tailwind's workspace scan and keep a single instance of React and React DOM. The host supplies theme tokens and the public Button, Command, Input, Select, Dialog, Sheet, Popover and Tooltip exports. A custom height must resolve to a real size, including the parent for percentage heights.

```tsx
'use client';
import { useState } from 'react';

import { Input } from '@kit/ui/input';
import {
  WorkflowBuilder,
  defineStep,
  type Draft,
  type Registry,
} from '@kit/workflow-builder';

const task = defineStep({
  type: 'create-task',
  version: 1,
  name: 'Create task',
  kind: 'action',
  defaults: { title: 'Follow up tomorrow' },
  accepts: (c) => typeof c.title === 'string',
  summary: (c) => c.title || 'Choose a title',
  validate: (c) =>
    c.title.trim()
      ? []
      : [{ severity: 'error', field: 'title', message: 'Name the task' }],
  Inspector: ({ value, onChange }) => (
    <label data-field="title">
      Task title
      <Input
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.target.value })}
      />
    </label>
  ),
});
const registry: Registry = [
  {
    type: 'lead',
    name: 'Lead created',
    version: 1,
    kind: 'trigger',
    defaults: {},
    fields: () => [{ id: 'name', type: 'text', label: 'Name' }],
  },
  task,
  { type: 'finish', name: 'Finish', kind: 'end', version: 1, defaults: {} },
];
export function NewWorkflow({ scopeKey }: { scopeKey: string }) {
  const [value, onChange] = useState<Draft>({
    definition: {
      schema: 1,
      id: 'new',
      mode: 'automation',
      revision: '0',
      name: 'Lead follow-up',
      nodes: [],
      edges: [],
    },
    layout: { direction: 'down', positions: {} },
  });
  return (
    <WorkflowBuilder
      scopeKey={scopeKey}
      registry={registry}
      value={value}
      onChange={onChange}
      initialPanel="palette"
    />
  );
}
```

Choose **Add trigger** if the catalog is closed. Choose **Lead created**, then **Add after** and **Create task**. Change the title in the inspector. Use the plus on an existing path to insert a single-input, single-output step. For a disconnected step, select the upstream node and choose **Connect to**. Select a connection to relabel, reconnect or remove it. Disconnecting leaves downstream configuration intact for repair. On a connected branch, choose **Insert before** in the route row. A free route offers **Add step** and a list of eligible existing destinations. Escape cancels placement. The Outline supports these operations without dragging.

## Add domain controls and branches

Keep registration arrays and app components stable. Use `type` for identity, `name` for the label, `version` for configuration and `meta` for safe domain data. Give a custom node an icon, category, description, defaults and an Inspector. Provide `render` for custom card content. Keep interactive controls out of the drag surface or use React Flow's `nodrag nopan nowheel` classes. Return `unavailable` reasons for authorized but temporarily disabled choices. Exclude unauthorized choices entirely.

Register multiple versions of a step to edit older drafts or inspect historical runs. The canvas, inspector, validation and port checks use the exact saved type and version. The palette offers one version per type, normally the highest. Set `defaultForNew: true` on one registration to keep new drafts on an earlier version during a rollout. Use `WorkflowPalette.include` to filter those defaults by context. Duplicate type/version pairs or multiple defaults produce validation errors and remove that type from the palette. Keep the authorized server catalog in sync.

Use `indexSteps(registry).resolve(node)` to read an existing registration, or `indexSteps(registry).forNew('create-task')` to build your own picker. Unknown versions keep their saved data and require review. Call `migrateWorkflow(draft.definition, registry)` explicitly on a copy to upgrade. The highest registered version needs a `migrate(oldStep)` callback that understands the older configuration. Check the returned definition with `validateWorkflow` and repair any changed ports before publication. Keep historical snapshots immutable.

In the **Minimal** example, add **Record created**, then **Create task**. Only the second task version appears in the palette. Its card shows the new priority field. The earlier registration is still available when opening older drafts.

### Limit new choices without changing existing steps

Use `creationPolicy(creation, definition)` for choices such as a quota, a retired integration that remains editable, or a step allowed only on a particular route. Return a reason to disable creation or `undefined` to allow it. The palette shows the reason and the builder checks again when applying the command. A thrown policy or empty reason blocks the operation.

The proposal includes `operation` (`add`, `insert`, `duplicate` or `paste`) and `steps` with the exact type and version for every proposed step. Appending carries `source` and `output`. Inserting carries the existing `edge` ID. Dropping on blank canvas is a disconnected add. Check the entire batch for duplicate and paste.

```ts
import type { StepCreationPolicy } from '@kit/workflow-builder/model';

const creationPolicy: StepCreationPolicy = ({ steps }, current) => {
  const tasks = steps.filter((step) => step.type === 'task').length;
  const existing = current.nodes.filter((step) => step.type === 'task').length;
  if (tasks && tasks + existing > 1) return 'One task per automation';
};
```

Pass this callback to WorkflowBuilder or StateMachineBuilder. In **Minimal**, turn on **Limit to one task** after adding a task. The existing task remains editable. The palette, Duplicate and paste block a second task. In custom editors use `stepCreationProblem(definition, creation, policy)` for display and `applyCommand(draft, catalog, command, policy)` to enforce it. Denied commands throw `StepCreationError` before creating IDs. This policy concerns new steps only. Undo, redo, restoring versions, changing connections and publishing require independent checks against the complete definition. Keep authorization and publication validation on the server.

### Compose the toolbar and palette

`renderToolbar(tools, defaults)` replaces the contents of the built-in toolbar. Include `defaults` to wrap them, return `undefined` for normal controls, or return `null` to omit the toolbar. To reorder controls, return a fragment containing the parts you need. `tools` exposes `heading`, `history`, `add`, `outline`, `validation`, `versions`, `extra` (the existing additive `toolbar` prop), `test`, `save` and `review`. The heading contains status and on compact screens also includes validation and the overflow menu with history, versions and save. In **Minimal** the compact layout wraps the defaults, and the desktop layout places validation first.

Use `name`, `status`, `compact`, `readOnly`, `dirty`, `invalid`, `pending` and `uncertain` for additional context. Render each part once from the current render to keep its keyboard and pending behavior. The builder keeps confirmation, receipt checks and recovery outside the toolbar. Changing presentation leaves shortcuts enabled. Use `readOnly` or omit write handlers to restrict actions.

Pass `renderPaletteItem(spec, defaults, { category, disabledReason })` to a builder or `renderItem` to WorkflowPalette. Wrap `defaults` to add a version tag or replace the contents with a non-interactive description including any disabled reason. Return `undefined` for defaults or `null` to hide the item. The command retains search, focus, drag handling and choice eligibility. Use `creationPolicy` for restrictions. Removing content alone does not restrict commands.

For the **Variable picker** example, `VariablePicker.trigger` takes the Base UI `render` element or function from the host PopoverTrigger. Forward the props, handlers and ref to one focusable button. Its supplied children contain the current variable or fallback text. The picker retains the label, error description and selection logic.

### Style the builder and localize diagnostics

`WorkflowBuilder.className` extends the base styling and replaces the default 680px height. Include a height such as `h-[720px]` when setting it. The standalone `WorkflowCanvas` also accepts sizing classes. Use `[data-slot="workflow-builder"]` for the root and `workflow-toolbar`, `workflow-canvas`, `workflow-step`, `workflow-panel`, `workflow-search`, `workflow-inspector`, `workflow-outline` and `workflow-validation` for the individual parts. The panel carries `data-panel` with its current mode and may appear in a mobile sheet outside the root.

Pass `translate={(label, count) => messages(label, count) ?? label}` on the builder for palette labels, validation counts and diagnostics, the toolbar name and panel titles. Standalone `WorkflowPalette` and `WorkflowValidator` accept the same callback. The model keeps its original messages. Supply localized names, descriptions and inspectors in your own registrations and use `ariaLabelConfig` for React Flow. Other built-in editing actions retain their English labels.

### Compose application steps

- For **Assign Deal Owner**, store an opaque owner ID. Compose `AssigneePicker` from `@kit/entity-picker` in Inspector with a scoped eligible source, getId, getLabel and a batch resolver. Pass the selected ID to onChange. Resolve the summary from authorized display data. Preserve unavailable IDs and reject publication until a replacement is chosen. Recheck membership and record access under lock.
- For reusable settings use controlled `PropertyEditor` from `@kit/properties`. Write even incomplete input to the draft, validate independently and label affected wrappers with `data-field`. Avoid local forms that lose data on selection change. Use `@kit/calendar/scheduling` to capture a wall time and IANA zone. Choose a DST policy in your scheduler.
- The default ports are `in` and `out`. Triggers have no input and end nodes have no output. For a condition use `ports: () => ({ inputs: [{id:'in'}], outputs: [{id:'yes', label:'Yes'}, {id:'no', label:'No', fallback:true}] })`. Keep port IDs stable across label edits. The canvas refreshes handle measurements when the port list changes. Reconnect invalid routes explicitly.
- Give approvals at least two outcomes. Connect each one and mark only the final outcome as the fallback. The refund example routes `approved` to the approval record and `changes` back to the requester.
- Install `@kit/filters` for predicates. Define typed permitted fields with defineFilters. Use one controlled useFilters owner with FilterBuilder and ActiveFilters. Store the JSON query under config.condition. Revalidate with `validateFilters` from `@kit/filters/model` against fields available at this step. Reject search, sort and scope for a predicate. Use compileFilters on a complete, authorized input. Evaluate ordered outcomes with first match winning and a final fallback. For a dynamic operand resolve the typed reference on the server, then validate the resulting literal with Filters. Never evaluate expression strings.
- Use `variableResolver(definition, registry, context)(stepId)` to restrict variables to the unique upstream path and authorized context. A reference contains `kind: 'variable'`, source step ID and field ID. Use stable field IDs for nested data, group for presentation and redacted sample values only. Use `VariablePicker` for a popup, `WorkflowVariables` for inline search, and `textTokens` for a safe text preview. For rich content, use `@kit/editor` with a registered Lexical node for atomic tokens, validate the canonical document and resolve each permitted token at send time.
- `FieldMapper` consumes variables, destinations, controlled mappings and optional suggestions and operations. Bind a literal or a reference to each destination. Expand a row to switch modes, clear the binding or apply a transform. Supply an ISO currency code such as USD on a numeric destination for a formatted preview in major units. This leaves the stored amount unchanged. The application supplies typed operation IDs and pure allowlisted transforms. Use `mapFields(destinations, variables, mappings, operations, resolve)` with a resolver keyed by both source and field at execution. Without a resolver the output is a preview. Check issues before using values. For positional CSV headers use `suggestColumns` from `@kit/importer/model` and preserve duplicates for explicit review.

## Connect a CRM to Stack

The editor works with your own backend or [MakerKit Workflows](https://makerkit.dev/docs/stack/workflows). For the CRM example, install the SDKs in the server package and reuse your Postgres driver. Use `pg` if you need a driver.

```bash
pnpm add @makerkit/workflows @makerkit/workflows-postgres @makerkit/stack-kit @makerkit/forms @makerkit/forms-postgres @makerkit/notifications @makerkit/workflows-core @makerkit/approvals
pnpm add -D @makerkit/workflows-testing @electric-sql/pglite
```

[Apply the migrations and configure a worker](https://makerkit.dev/docs/stack/workflows/production). Keep SQL adapters and action handlers on the server.

1. Register server actions with the same type, version and port IDs as the editor catalog. Parse the serialized schema 1 definition with @makerkit/workflows-core. Use @makerkit/workflows to validate against the allowed server registry. Validate the separate layout before storage. Load one session with the current draft and pinned live version.
2. Bind `onSave` and `onPublish` to your authenticated route. Pass `{ draft, expectedRevision, key: requestId }` to `client.save` or `client.publish`. Use the empty revision for creation. Check `client.recover(requestId)` after a lost response. Load history with `client.versions(workflowId)`. Keep the presentation scope separate from authoritative actor and tenant identity.
3. Bind a published Forms revision to an AcceptancePolicy. Inside finalization call `client.inTransaction(tx).accept(event)` with the submission ID, original instant and an allowed payload. This pins the current workflow revision. After commit, call `drive(runId)` for each local run. With Cloudflare, dispatch the commands recorded in the transaction. The Workflows PostgreSQL and Drizzle adapters can join existing transactions.
4. Register the CRM mapping, threshold, owner assignment, inbox notification, timer and task handlers. Use `notifications.forTenant(tenantId).inTransaction(tx).publish(...)` with a stable key. Check current permissions and deal status after the delay. Use a separate sender for external delivery.
5. In a transactional action request an approval for the locked subject and return an approval wait. Check subject version, assignee and expected approval revision at decision time. Call `client.inTransaction(tx).signal(...)` with the confirmed decision. A provider event only wakes the execution. A vendor correction requires an authorized Forms amendment linked by amendsSubmissionId.
6. Use @makerkit/workflows-testing with explicit simulators for WorkflowPreview. For real history load the original version and ordered attempt pages. Pass a safe projection to WorkflowRunViewer. A run keeps its published revision. Use `retry` for eligible failed steps. Reconcile uncertain effects with the external provider before taking further action.

## Adapt an existing engine or a resource workflow

Keep server handlers in a private allowlist. Project your engine's safe node IDs, versions, configuration and outcomes into the editor. Store an explicit mapping back to native IDs. Validate on import and export. Reject unsupported topology instead of flattening it. Keep layout and viewport separately, and adapt engine events into Attempt records.

Use `StateMachineBuilder` with `mode: 'machine'` and a state registration. Project the Internal Tools Kit defineWorkflow result on the server. Map statuses to nodes with stable IDs, initial to the initial ID and final to node.final. Expand each transition's from list into source/target pairs. Preserve its action as permission and use stable edge IDs. Supply the permitted action names in `permissions`. Newly drawn transitions need an explicit action. Check both the action and the permitted source and target pair on the server. Keep the database column, permission functions and ownership checks server-side. A final marker controls completion and reassignment. It does not remove a declared move.

For scoped choices, pass a pure `transitionPolicy` to the builder. It receives stable source, target, input and output IDs. The inspector stores choice IDs and displays their labels. Reconnecting preserves prior selections, flags invalid values and lets Undo restore the previous route.

```ts
import {
  type TransitionPolicy,
  validateWorkflow,
} from '@kit/workflow-builder/model';

const transitions: TransitionPolicy = ({ source, target }) => {
  if (source === 'proposal' && target === 'won')
    return {
      permissions: [{ id: 'close', label: 'Close deal' }],
      guards: [{ id: 'manager', label: 'Manager approval' }],
      requireGuard: true,
    };
  return { permissions: [] };
};

const issues = validateWorkflow(
  workflow,
  catalog,
  context,
  undefined,
  transitions,
);
```

An empty permission list rejects a route. Returning `undefined` preserves the global permission selector and free-text guard. Omitting `guards` allows free text, while an empty list forbids guards. Global `permissions` further narrow the editor choices. The inspector and canvas exclude destinations with no permitted action. Existing disallowed transitions stay visible for recovery. Build the policy independently on the server from authorized routes. Pass the same kinds of constraints to `validateWorkflow(definition, registry, context, validate, transitionPolicy, permissions)` and `checkConnection(definition, registry, replaceId, transitionPolicy, permissions)`. Resolve guard IDs through an allowlist and evaluate guards again when executing a move.

For a Kanban move use canMove to filter destinations, beforeMove to collect additional inputs, and onMove to call your authorized transition endpoint with the original from, to, ID, revision, neighbors and request ID. Inside the transaction lock scope and record, check transitionOf and action permissions, then use the existing transition operation and append its timeline entry. Reconcile conflicts, audit and notify using the host's established post-commit path. Never set the record status through a generic edit.

## Save, publish and inspect

Keep `value` controlled. Return the same draft object from onChange until another edit arrives. Key the owning editor by tenant, actor, workflow, access revision and loaded session. Reset controlled selection too. Use onSave and onPublish to submit the captured draft, scopeKey, expectedRevision and requestId. Use one idempotency key for retries of that request. The callback resolves with a saved revision or a conflict/unknown result with safe messaging. Preserve local work in onRecover, refetch uncertain outcomes and open a new scoped session to rebase. autosaveMs is optional. A late acknowledgement marks only the submitted draft as saved.

A thrown write or `status: 'unknown'` pauses manual saves, keyboard saves, autosave and publication. Editing stays available. Pass `onReconcile` to enable Check save or Check publication. Each check receives the original `WorkflowWrite` with `operation` (`save` or `publish`), draft snapshot, scope, revision and request ID. Look up that receipt with the authenticated server. Return `{ status: 'saved', revision }` on success. Later edits remain unsaved. Return `unknown` with a safe message while unresolved, including when a receipt may still arrive. Return `conflict` with a message for a confirmed refusal, or `{ status: 'not-saved' }` only when the server guarantees no write occurred. Both allow manual retry. `onRecover` still receives the current working draft. Without a lookup callback, recover it into a new session after checking the server. Track pending IDs in the app to recover across navigation.

When navigating or replacing the editor with a loading state, persist `onPendingWrite(intent, requestId)` synchronously outside the session. The callback receives a copy of the exact operation before dispatch, then `null` for that request after a known result. Clear only the matching ID. Throw before dispatch if the snapshot cannot be stored. On returning, restore `initialWrite` alongside the current working draft. Only a matching scope, workflow ID and mode can restore a write. Reconciliation uses the original snapshot and keeps newer edits. The **Version history** example stores the operation in memory across remounts. Protect any durable snapshot as carefully as the draft itself.

On the server, authorize first, limit payload size, parseWorkflow, verify the application schema, tenant, actor, permission and expected revision under lock. Validate every configuration and reference, then call validateWorkflow against a server-owned catalog. Recheck integration ownership, recipient eligibility and capabilities. Invalid drafts can be stored separately. Refuse errors on publication. Insert an immutable snapshot and advance the revision atomically. Keep opaque connection IDs in place of credentials. Never dispatch by arbitrary input, evaluate code or log raw submissions.

Pass the authorized published snapshot as `liveVersion` when the session opens. Set `unsaved` for a new copy. **Review changes** compares that snapshot with the working draft and distinguishes layout edits. Supply `review(before, after)` for readable, authorized old and new values. Publishing unchanged business logic is disabled unless you set `allowRepublish`. Enforce that policy again in the publish handler.

Use `versionPanel={(restore) => <WorkflowVersionHistory versions={versions} current={value} restore={restore} />}` with immutable versions scoped to this actor and workflow. The restore command preserves identity and the working revision. The next write still uses the latest acknowledged revision. A local recovery copy lasts for this mounted session. Changing scope or opening another workflow discards it. Persist important work through the application before switching sessions.

Use `initialSelection` for an uncontrolled starting step, or own `selection` with `onSelectionChange`. Place a focused explanation in `details` with `inspectorOverlay` for the matching route. The main `overlay` takes precedence. Use `testPanel` for WorkflowPreview and pass the last `result` with `onResult` to retain it between panel visits. WorkflowPreview requires your side-effect-free simulate callback. Keep the draft and input references stable between edits, clear the parent overlay on input changes and key the session by scope. Keep sample values synthetic. Select an event path through executionOverlay. For historical records supply safe, ordered, uniquely identified attempts and their original snapshot.

```tsx
import {
  WorkflowRunViewer,
  type Registry,
  type WorkflowRun,
} from '@kit/workflow-builder';
export function ReviewRun(props: {
  run: WorkflowRun;
  scopeKey: string;
  registry: Registry;
}) {
  return <WorkflowRunViewer {...props} />;
}
```

An absent event leaves the step unreported. Emit an explicit skipped status only when the engine can establish it. Set `retryLabel` to describe the exact operation your callback retries. Use the timeline slot for `@kit/timeline`. Supply retry, cancel or resume only with authorized application commands. Build history around `@kit/data-table` with stable run IDs, application-owned pagination, search and sorting. Never use client filtering for incomplete pages.

## Interaction and performance

The canvas opens at a readable zoom. **Fit View** frames the graph. At small scales the section navigator returns to a readable step. **Outline** searches every step, including folded branches. Folding changes only the view. Below 760 CSS pixels of container width the outline opens first. Tap **Canvas** for the diagram, or edit a step in the full-width sheet. Use **Expand panel** on desktop for wide schemas.

Tab to nodes and edges and press Enter to inspect. Use A to add a step, Delete to request removal and Ctrl or Command with Z, Shift+Z, D, C, V or S for undo, redo, duplicate, internal copy, paste or save. Hold Shift to select a rectangle. Selection, execution state and measurements never enter the definition. Typing coalesces by step and field. Dragging commits at the end. Move earlier is available for supported adjacent linear actions. Arrange explicitly for down or right layout. A deterministic spanning forest handles cycles. Dense cross-links can require manual adjustment. Use a bounded editor container, the mobile Sheet and the outline for large graphs. Provide ariaLabelConfig for React Flow translations. Keep focus, error announcements and reduced motion in your own controls.

The **Refund approval** example uses a `defineStep` inspector for a manager's spending limit and reviewer. The step rejects self-review and out-of-range limits. The graph's `validate` callback blocks any path that bypasses approval. Use `liveVersion` and `review` to show how both rules treat the same $650 request. Recheck the authorized route at publication and the actual requester, reviewer and amount at execution. The example only simulates a decision.

## Guidance for customization

Pass `translate` to localize step actions and names of controls, the outline, canvas settings and keyboard help. Keep `{step}` and `{count}` in messages that use them. Step IDs and the focus target stay stable when labels change. Use `ariaLabelConfig` for React Flow’s own controls and localize application step names in the registry.

Register application steps in the consuming app. Extend with typed inspectors, stable IDs and a server-owned catalog. Preserve unknown configurations and write explicit version migrations. Keep Filters-based ConditionEditor and Data Table-based WorkflowRunHistory in the application so each can use its own field definitions, authorization and data source. Test one valid path, one rejected edit, a stale response, keyboard operation and the small-screen outline before shipping.

## API guide

| Entry                         | Purpose                                                                                                                                                                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kit/workflow-builder`       | WorkflowBuilder, StateMachineBuilder, WorkflowCanvas, WorkflowNode, WorkflowEdge, WorkflowToolbar, WorkflowPalette, WorkflowInspector, WorkflowOutline and WorkflowValidator                                                                                      |
| Client compositions           | WorkflowViewer, WorkflowRunViewer, WorkflowPreview, WorkflowVersionHistory, WorkflowTemplates, FieldMapper, VariablePicker and WorkflowVariables                                                                                                                  |
| Extension points              | WorkflowTools, PaletteItemRenderer, StepCreation, StepCreationPolicy, stepCreationProblem and StepCreationError                                                                                                                                                   |
| `@kit/workflow-builder/model` | Serializable types, parseWorkflow, migrateWorkflow, validateWorkflow, connectionProblem, checkConnection, graphIndex, dependencies, references, variableResolver, applyCommand, arrange, history, advance, compareDrafts, restoreDraft, mapFields and instantiate |

The version 1 envelope requires a string revision, ID, name, mode, nodes and edges. Unknown types and configuration survive parsing. Provide explicit per-type migrations for older versions. Future schemas are rejected. Keep the raw input for recovery. Automations require one trigger, a reachable acyclic graph, one incoming route per step and one edge per output. Actions may terminate. Joins and parallel fan-out are unsupported. Machines require an initial state and at least one transition, allow cycles and disallow self or duplicate transitions.

Use `toFlow` to inspect the presentation projection. For custom edges pass a stable edgeTypes table and edgeType selector to the canvas or builder. Import the corresponding EdgeProps from the declared React Flow dependency inside this editable package, preserve source and target handles, and render the native BaseEdge and an accessible label. Keep application plugins outside the package unless you explicitly add their dependencies.
