# Adding an editable component

Begin with two real callers, one page of records and a failure case. Define what the app owns. Confirm the smallest public UI surface in the pinned kits and list those exports in `tools/component.mjs`. The editor and registry generator share this declaration. See the [workspace package contract](distribution.md#workspace-packages).

Create a private ESM package under components with an explicit source export, React peers, catalog development versions, workspace UI and only justified runtime dependencies. Extend the authoring hook for that package. Mark interactive entries as client code. Reuse semantic tokens. Put business fixtures under previews, keep transport out of the component and keep deterministic rules testable.

Write strict consumer tests with different models. Exercise a real host before adding abstractions. Extend the registry allowlist, tool entry points, API report and codemod for the demonstrated shape. Extract shared tooling only where the second implementation proves it useful. Require a clean independent installation and reviewed update as well as HMR. Leave product concepts like saved views, record URLs, employment decisions and deal approvals in the app.

To add a variant, pin its checkout, verify workspace discovery, React identity, exports, CSS scan paths and route setup, then wire its CLI definition and versioned item. Record both cold startup and compilation. A shared CLI variant requires compatible behavior across every kit it can select.
