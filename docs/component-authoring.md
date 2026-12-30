# Adding an editable component

## Extensibility standard

See [customer customization examples](customer-customization.md) for the public hooks that change individual controls, workflows and policies across the libraries.

Keep a working default caller alongside a customized caller that uses only public imports. A customization must let the app change presentation or a business rule without taking over unrelated behavior. Preserve existing defaults, signatures, exports, state ownership and callback timing.

| Need                                | Contract                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surround a control with app content | Accept children or a named additive slot. Keep the trigger, label and interactive content semantically separate.                                                                                                                                                                                                            |
| Replace a trigger or button         | Forward the host primitive's Base UI `render` type, for example `trigger?: ComponentProps<typeof DialogTrigger>['render']`. Support an element and a function. Forward all supplied props and the ref to one focusable element. Do not nest buttons or recreate the primitive's handlers.                                   |
| Replace a record, panel or toolbar  | Pass a typed record or draft and the permitted actions from the existing owner. Document whether a hook adds, wraps or replaces content. For new replacement renderers, `undefined` keeps the built-in UI and `null` intentionally renders nothing. Keep required safety and recovery controls outside replaceable content. |
| Change a rule                       | Provide an optional, typed policy at the decision point. Use one resolver for menu choices, editing and validation. Keep IDs separate from labels. Preserve unknown saved data for recovery.                                                                                                                                |
| Style a feature                     | New root `className` props add to semantic defaults. Identify stable parts with documented `data-slot` values. Keep existing replacement semantics such as Kanban height and Entity Picker trigger styling. Use the host for overlays.                                                                                      |
| Localize a surface                  | Prefer instance-scoped labels or `translate(label, count?)` with English defaults. Use the locale for formatted counts and dates. Include accessible names, live updates, empty states and recovery. Keep existing translation contracts working.                                                                           |

Keep one owner for requests and pending state. Bind actions to the current access scope and draft revision. A replacement must preserve server authorization, checked versions, exact values, pagination, input validation and retry identity. Expose only permitted actions. Keep persistence, transport and product policy in the app.

Check the unchanged and customized callers with strict TypeScript. Exercise a second locale, keyboard and touch, narrow layout, returned focus, stale work and recovery where relevant. Include an example that uses no private imports or edits to the installed package. Verify the generated item resolves its own source files and declares its dependencies and host controls.

## Choosing an extension point

The following options are additive. Each link leads to the package guide.

| Package                                                            | What the app can change                                                                 | What the library keeps                                                        |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Data Table](../components/data-table/README.md)                   | Replace or wrap the toolbar with `renderDefaultTools`.                                  | Sorting, resizing, pending guards and selection stay on the table.            |
| [Filters](../components/filters/README.md)                         | Set naming and quota rules with `validateView`.                                         | SavedViews keeps the draft on a failed save.                                  |
| [Kanban](../components/kanban/README.md)                           | Supply lightweight content with `renderDragOverlay`.                                    | The board handles drag sensors, drop targets and rollback.                    |
| [Entity Picker](../components/entity-picker/README.md)             | Use `matches` for local aliases and `triggerRender` for a custom button.                | Remote ordering, missing IDs, keyboard access and submission remain intact.   |
| [Properties](../components/properties/README.md)                   | Derive options and formatting from the draft with `derivePresentation`.                 | Field identity, permissions, reset and changed-only saves stay with the form. |
| [Money Input](../components/money-input/README.md)                 | Use `onCurrencyChangeRequest` to confirm, decline or explicitly clear an amount.        | The input checks whether conversion between units is exact.                   |
| [Editor](../components/editor/README.md)                           | Declare validated textless cards in `meaningfulNodes` and pass the policy to `excerpt`. | Validation, send readiness and excerpts share the same document rules.        |
| [Inbox](../components/inbox/README.md)                             | Set `trigger`, `translate` and `lang` per widget.                                       | The host dialog manages keyboard focus. Drafts stay scoped.                   |
| [Notification Center](../components/notification-center/README.md) | Use the third `renderItem` argument to build an actionable row.                         | The center tracks pending receipts and reconciliation.                        |
| [Timeline](../components/timeline/README.md)                       | Supply `groupProps` for each contiguous group.                                          | The timeline keeps order and the scroll anchor.                               |
| [Workflow Builder](../components/workflow-builder/README.md)       | Register multiple versions, select `defaultForNew` and migrate explicitly.              | `indexSteps` resolves saved versions and detects duplicate registrations.     |
| [Calendar](../components/calendar/README.md)                       | Supply editable or read-only `attendee` details.                                        | The booking flow retains review, holds and retry identity.                    |
| [Importer](../components/importer/README.md)                       | Use `trigger` on dialogs and `renderReviewBody` for app-owned pages.                    | The wizard checks decisions, totals and approval against the staged plan.     |
| [Metrics](../components/metrics/README.md)                         | Declare `buckets` on a metric and customize `selectTrigger`.                            | Report controls and validation share the allowed intervals.                   |

After `pnpm build`, use `pnpm api-report data-table filters` to refresh only those two reports. Add `--check` to compare without writing. Omit the names for all packages. The `pnpm ready` check always verifies every report.

## Package checklist

Begin with two real callers, one page of records and a failure case. Define what the app owns. Confirm the smallest public UI surface in the pinned kits and list those exports in `tools/component.mjs`. The editor and registry generator share this declaration.

Create a private ESM package under components with an explicit source export, React peers, catalog development versions, workspace UI and only justified runtime dependencies. Extend the authoring hook for that package. Mark interactive entries as client code. Reuse semantic tokens. Put business fixtures under previews, keep transport out of the component and keep deterministic rules testable.

Write strict consumer tests with different models. Exercise a real host before adding abstractions. Extend the registry allowlist, tool entry points, API report and codemod for the demonstrated shape. Extract shared tooling only where the second implementation proves it useful. Require a clean independent installation and reviewed update as well as HMR. Leave product concepts like saved views, record URLs, employment decisions and deal approvals in the app.

To add a variant, pin its checkout, verify workspace discovery, React identity, exports, CSS scan paths and route setup, then wire its CLI definition and versioned item. Record both cold startup and compilation. A shared CLI variant requires compatible behavior across every kit it can select.
