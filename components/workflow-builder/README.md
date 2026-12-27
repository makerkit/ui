# Workflow Builder

Build an automation or resource state editor inside a React 19 app. The application owns the records, authorization, transactions, scheduling and execution. You can use the same UI with an existing engine.

## Open an empty editor

The private registry item `workflow-builder` owns `packages/workflow-builder`. After coordinated release, install it from the project root with `npx @makerkit/cli plugins add workflow-builder`. Check the existing package first and review custom edits against their original base before upgrading.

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

- For **Assign Deal Owner**, store an opaque owner ID. Compose `AssigneePicker` from `@kit/entity-picker` in Inspector with a scoped eligible source, getId, getLabel and a batch resolver. Pass the selected ID to onChange. Resolve the summary from authorized display data. Preserve unavailable IDs and reject publication until a replacement is chosen. Recheck membership and record access under lock.
- For reusable settings use controlled `PropertyEditor` from `@kit/properties`. Write even incomplete input to the draft, validate independently and label affected wrappers with `data-field`. Avoid local forms that lose data on selection change. Use `@kit/calendar/scheduling` to capture a wall time and IANA zone. Choose a DST policy in your scheduler.
- The default ports are `in` and `out`. Triggers have no input and end nodes have no output. For a condition use `ports: () => ({ inputs: [{id:'in'}], outputs: [{id:'yes', label:'Yes'}, {id:'no', label:'No', fallback:true}] })`. Keep port IDs stable across label edits. The canvas refreshes handle measurements when the port list changes. Reconnect invalid routes explicitly.
- Install `@kit/filters` for predicates. Define typed permitted fields with defineFilters. Use one controlled useFilters owner with FilterBuilder and ActiveFilters. Store the JSON query under config.condition. Revalidate with `validateFilters` from `@kit/filters/model` against fields available at this step. Reject search, sort and scope for a predicate. Use compileFilters on a complete, authorized input. Evaluate ordered outcomes with first match winning and a final fallback. For a dynamic operand resolve the typed reference on the server, then validate the resulting literal with Filters. Never evaluate expression strings.
- Use `variableResolver(definition, registry, context)(stepId)` to restrict variables to the unique upstream path and authorized context. A reference contains `kind: 'variable'`, source step ID and field ID. Use stable field IDs for nested data, group for presentation and redacted sample values only. Use `VariablePicker` for a popup, `WorkflowVariables` for inline search, and `textTokens` for a safe text preview. For rich content, use `@kit/editor` with a registered Lexical node for atomic tokens, validate the canonical document and resolve each permitted token at send time.
- `FieldMapper` consumes variables, destinations, controlled mappings and optional suggestions and operations. Bind a literal or a reference to each destination. Expand a row to switch modes, clear the binding or apply a transform. Supply an ISO currency code such as USD on a numeric destination for a formatted preview in major units. This leaves the stored amount unchanged. The application supplies typed operation IDs and pure allowlisted transforms. Use `mapFields(destinations, variables, mappings, operations, resolve)` with a resolver keyed by both source and field at execution. Without a resolver the output is a preview. Check issues before using values. For positional CSV headers use `suggestColumns` from `@kit/importer/model` and preserve duplicates for explicit review.

## Connect a CRM to Stack

The Builder stays independent of Stack. If you choose [MakerKit Workflows](https://github.com/makerkit/stack/tree/main/libraries/workflows), use the coordinated workspace builds until the SDK is published. Add the Stack packages through your package manager separately from the editable UI plugin. Keep the Worker, SQL adapters and action handlers on the server.

1. Register server actions with the same type, version and port IDs as the editor catalog. Parse the serialized schema 1 definition with @makerkit/workflows-core. Use @makerkit/workflows to validate against the allowed server registry. Validate the separate layout before storage. Load one session with the current draft and pinned live version.
2. Bind `onSave` and `onPublish` to your authenticated route. Pass `{ draft, expectedRevision, key: requestId }` to `client.save` or `client.publish`. Use the empty revision for creation. Check `client.recover(requestId)` after a lost response. Load history with `client.versions(workflowId)`. Keep the presentation scope separate from authoritative actor and tenant identity.
3. Bind a published Forms revision to an AcceptancePolicy. Inside finalization call `client.inTransaction(tx).accept(event)` with the submission ID, original instant and an allowed payload. This pins the current workflow revision and records dispatch work in the same transaction. Dispatch only after commit. The Workflows PostgreSQL and Drizzle adapters can join existing transactions.
4. Register the CRM mapping, threshold, owner assignment, inbox notification, timer and task handlers. Use `notifications.forTenant(tenantId).inTransaction(tx).publish(...)` with a stable key. Check current permissions and deal status after the delay. Use a separate sender for external delivery.
5. In a transactional action request an approval for the locked subject and return an approval wait. Check subject version, assignee and expected approval revision at decision time. Call `client.inTransaction(tx).signal(...)` with the confirmed decision. A provider event only wakes the execution. A vendor correction requires an authorized Forms amendment linked by amendsSubmissionId.
6. Use @makerkit/workflows-testing with explicit simulators for WorkflowPreview. For real history load the original version and ordered attempt pages. Pass a safe projection to WorkflowRunViewer. A run keeps its published revision. Use `retry` for eligible failed steps. Reconcile uncertain effects with the external provider before taking further action. See the [Cloudflare guide](https://github.com/makerkit/stack/tree/main/libraries/workflows/packages/cloudflare) for deployment boundaries.

## Adapt an existing engine or a resource workflow

Keep server handlers in a private allowlist. Project your engine's safe node IDs, versions, configuration and outcomes into the editor. Store an explicit mapping back to native IDs. Validate on import and export. Reject unsupported topology instead of flattening it. Keep layout and viewport separately, and adapt engine events into Attempt records.

Use `StateMachineBuilder` with `mode: 'machine'` and a state registration. Project the Internal Tools Kit defineWorkflow result on the server. Map statuses to nodes with stable IDs, initial to the initial ID and final to node.final. Expand each transition's from list into source/target pairs. Preserve its action as permission and use stable edge IDs. Supply the permitted action names in `permissions`. Newly drawn transitions need an explicit action. Check both the action and the permitted source and target pair on the server. Keep the database column, permission functions and ownership checks server-side. A final marker controls completion and reassignment. It does not remove a declared move.

For a Kanban move use canMove to filter destinations, beforeMove to collect additional inputs, and onMove to call your authorized transition endpoint with the original from, to, ID, revision, neighbors and request ID. Inside the transaction lock scope and record, check transitionOf and action permissions, then use the existing transition operation and append its timeline entry. Reconcile conflicts, audit and notify using the host's established post-commit path. Never set the record status through a generic edit.

## Save, publish and inspect

Keep `value` controlled. Return the same draft object from onChange until another edit arrives. Key the owning editor by tenant, actor, workflow, access revision and loaded session. Reset controlled selection too. Use onSave and onPublish to submit the captured draft, scopeKey, expectedRevision and requestId. Use one idempotency key for retries of that request. The callback resolves with a saved revision or a conflict/unknown result with safe messaging. Preserve local work in onRecover, refetch uncertain outcomes and open a new scoped session to rebase. autosaveMs is optional. A late acknowledgement marks only the submitted draft as saved.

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

## Guidance for customization

Register application steps in the consuming app. Extend with typed inspectors, stable IDs and a server-owned catalog. Preserve unknown configurations and write explicit version migrations. Keep Filters-based ConditionEditor and Data Table-based WorkflowRunHistory in the application so each can use its own field definitions, authorization and data source. Test one valid path, one rejected edit, a stale response, keyboard operation and the small-screen outline before shipping.

## API guide

| Entry                         | Purpose                                                                                                                                                                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kit/workflow-builder`       | WorkflowBuilder, StateMachineBuilder, WorkflowCanvas, WorkflowNode, WorkflowEdge, WorkflowToolbar, WorkflowPalette, WorkflowInspector, WorkflowOutline and WorkflowValidator                                                                                      |
| Client compositions           | WorkflowViewer, WorkflowRunViewer, WorkflowPreview, WorkflowVersionHistory, WorkflowTemplates, FieldMapper, VariablePicker and WorkflowVariables                                                                                                                  |
| `@kit/workflow-builder/model` | Serializable types, parseWorkflow, migrateWorkflow, validateWorkflow, connectionProblem, checkConnection, graphIndex, dependencies, references, variableResolver, applyCommand, arrange, history, advance, compareDrafts, restoreDraft, mapFields and instantiate |

The version 1 envelope requires a string revision, ID, name, mode, nodes and edges. Unknown types and configuration survive parsing. Provide explicit per-type migrations for older versions. Future schemas are rejected. Keep the raw input for recovery. Automations require one trigger, a reachable acyclic graph, one incoming route per step and one edge per output. Actions may terminate. Joins and parallel fan-out are unsupported. Machines require an initial state and at least one transition, allow cycles and disallow self or duplicate transitions.

Use `toFlow` to inspect the presentation projection. For custom edges pass a stable edgeTypes table and edgeType selector to the canvas or builder. Import the corresponding EdgeProps from the declared React Flow dependency inside this editable package, preserve source and target handles, and render the native BaseEdge and an accessible label. Keep application plugins outside the package unless you explicitly add their dependencies.
