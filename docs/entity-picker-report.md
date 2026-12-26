# Entity Picker implementation and verification

The private `@kit/entity-picker` package provides editable source for choosing records, assigning owners and managing links. The version in the package is 0.1.0. The local registry and staged CLI are the distribution boundary for this rehearsal. Nothing was published or deployed.

## Shared explorer and field refinement

The [Account form](http://localhost:3146/#/entity-picker/account), [Deals pipeline](http://localhost:3146/#/entity-picker/deals), [Projects board](http://localhost:3146/#/entity-picker/projects) and [Picker scenarios](http://localhost:3146/#/entity-picker/picker%20scenarios) are stories in the existing explorer. Data Table, Filters and Entity Picker all use the same Deals story when installed together. The AI search fixture maps names to the same authorized IDs as the manual filters. To restart this shared development host use the following command.

```sh
HOST_FOLDER=filter-lab PORT=3146 pnpm dev --host next-supabase --component kanban --component data-table --component filters --component entity-picker --component money-input --component properties
```

The default field inherits the host Button height. Next Supabase uses 32 px for Button, Input and Select. Compact values keep their label and avatar in one line. Full descriptions remain in the results. The Link action uses an icon and text without the selector chevron. The popup uses the public host Popover with its Base UI portal, positioning, dismissal and focus management. EntitySearch handles the combobox and listbox. A spacing rule had applied a 4 px margin when focus guards mounted. At both 1440 and 390 px the four triggers now keep their exact vertical positions when each opens.

For wide cell editors use `presentation="popover"` on EditableCell and mount EntitySearch through renderInput. The first click opens search, the footer saves or cancels, and the cell retains its original height and value until the app accepts the draft. Existing inline text editors retain their original behavior.

Hovering a deal reveals the editable Company, Value, Stage and Owner controls. All four open anchored panels with a common Cancel and Save footer. Project cards separate the assignee from a borderless stack of participants. A numeric count appears only when additional participants are hidden.

![Editable fields on row hover](entity-picker/row-hover.png)

![Company search in the shared explorer](entity-picker/shared-editor.png)

## Original release evidence

The following release counts, hashes and performance figures describe the earlier candidate before the field refinement.

**The original release check passed in the isolated candidate.** A fresh `pnpm releasecheck` in `hosts/ep-gate` exited successfully with snapshot updates disabled. The run covered 207 combined browser tests, 28 standalone picker tests and six Start production smoke tests, totaling 241 passes. The companion install and upgrade checks passed. The [final receipt](../hosts/ep-gate/artifacts/entity-evidence.json) records all 14 installs. All eight delivered files per install matched that candidate’s picker source byte for byte, and all 14 Picker images matched the working tree.

Two reviewed Data Table mobile images in this candidate differ from the working tree. The compact toolbar fits on one row on Void Cloudflare and Internal Tools. Those separate Table baseline updates remain isolated. The workspace also acquired concurrent Editable Properties changes. A new release run from that broader workspace may therefore give different results.

## Run the examples

From MakerKit UI, with the pinned sibling sources available, use the workspace package manager.

```sh
pnpm host --host next-supabase
pnpm dev --host next-supabase
```

Open [the playground](http://localhost:3100/entity-picker) or select Entity Picker in the explorer. To keep another session separate, use `HOST_FOLDER=entity-dev PORT=3191 pnpm dev --host next-supabase`. The standalone route in an independent install contains the Account example. The Start integrations add Projects. Both Next and both Void integrations also supply Deals and Scenarios.

| Where                 | Try it                                                                                                                                                                                   | Evidence                                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account               | Pick a company, change the owner and submit. Check the repeated participant IDs, then reset.                                                                                             | [Overview](entity-picker/account.png) · [Company](entity-picker/company.png) · [Owner](entity-picker/owner.png) · [Participants](entity-picker/participants.png) |
| Account owner         | Type slow, fail or unlisted. Load the second page and retry. Change directories during a request.                                                                                        | [Loading](entity-picker/loading.png) · [Failure](entity-picker/failure.png) · [Empty](entity-picker/empty.png)                                                   |
| Account contacts      | Try linking Daniel, create a contact, load more and confirm unlinking. Expand the group or type @sa in a comment.                                                                        | [Link](entity-picker/link.png) · [Overflow](entity-picker/overflow.png) · [Mention](entity-picker/mentions.png)                                                  |
| Deals                 | Open Fjord Labs. Try Daniel Brown, then an eligible owner. Change participants, company and contacts.                                                                                    | [Inspector](entity-picker/inspector.png) · [Owner in dialog](entity-picker/nested.png)                                                                           |
| Deals table and board | Edit an owner inline, reassign selected rows or use the avatar on the board. Return to the table.                                                                                        | [Inline edit](entity-picker/inline.png) · [Board action](entity-picker/board.png)                                                                                |
| Saved views           | Select Noor Patel on the next page of the Owner filter, save and reload. Restrict the filter directory below the list and restore access. Assign a matching deal to yourself.            | [Filter editor](entity-picker/filter.png)                                                                                                                        |
| Projects              | Change a task owner, add participants and move the card with its handle.                                                                                                                 | [Project board](entity-picker/project.png)                                                                                                                       |
| Scenarios             | Try a required contract company, create one in a nested dialog, or exercise refusal and concurrent edits in Assignment. Search also contains task dependencies and performance fixtures. | [Create](entity-picker/create.png) · [Reviewer](entity-picker/reviewer.png)                                                                                      |
| Themes and touch      | Switch theme and try selecting participants at 390px.                                                                                                                                    | [Mobile](entity-picker/mobile.png) · [Mobile dark](entity-picker/mobile-dark.png) · [Desktop dark](entity-picker/dark.png)                                       |

![Deal details with assignment, participants, stage, contacts and related opportunities](entity-picker/inspector.png)

## Package and ownership

The [customer guide](../components/entity-picker/README.md) contains runnable examples, integration recipes and an API table. See the [generated declarations](api/entity-picker.md) for exact signatures and the [form examples](entity-picker-forms.md) for React Hook Form and TanStack Form. The registry ships the README, manifest and six source files to `packages/entity-picker`. The host supplies React 19, React DOM and the public Button, Popover and Dialog components from `@kit/ui`. No plugin, router, database, icon set, form package, query library or global provider is required.

| Source      | Public surface and contract                                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| index.ts    | Single client entry. Consumers can edit the installed source.                                                                                                                                                                                           |
| model.ts    | Use `entityOption` with `EntityOption` or provide generic `Accessors<T>` with string getId and getLabel. Source, SearchRequest, SearchPage, LoadOptions and ResolveEntities describe the transport. Pure request and selection helpers stay internal.   |
| search.tsx  | `useEntitySearch(source, query, enabled)` and `EntitySearch` share the same engine. Inline selection returns the chosen record. Supply renderOption, onCreate or custom actions as needed.                                                              |
| picker.tsx  | `EntityPicker` emits a string or null. A required field emits a string. `EntityMultiPicker` emits ordered, unique strings and supports min, max, locked, limit, closeOnSelect and confirm. `AssigneePicker` adds the unassigned state and eligibleSelf. |
| display.tsx | `EntityDisplay`, `EntityChip` and `EntityGroup` compose text, avatars, descriptions, links, status, removal, locking and overflow. Rendering these views makes no directory requests.                                                                   |
| related.tsx | `RelatedEntities` renders supplied links. onLink receives new IDs. onUnlink receives the original item so the application can check its version. Links and directory search have independent paging and retry.                                          |

### Search, selection and writes

The [reference review](entity-picker-design.md) maps the Internal Tools implementations to the new package. RelationPicker informed the picked snapshot, option search supplied the timer, generation and cancellation pattern, and record work informed current-owner and eligible-self behavior. Related records, approvals and the timeline supplied examples of separate link permissions, reviewer policy and recipient identity. The standalone engine adds accumulating pages, explicit scope changes, batched lookup and retained unavailable IDs.

Use complete local records or a stable scoped loadOptions function. Queries trim and collapse whitespace. Local matching searches labels and descriptions and initially renders 50 options. Remote search starts at page one, debounces nonempty text for 220 ms by default, forwards optional cursors and suppresses late successes and errors even if the loader ignores cancellation. An append failure keeps the old rows. Retry repeats that page. New search sessions replace old results. There is no shared result cache.

The picker consults selected snapshots, authorized initialItems and local options before resolving missing IDs as a batch. It projects the result in selection order. Missing entries stay selected and a failed batch is retryable. Change scopeKey and replace application-supplied data when the actor, tenant, permissions or purpose changes. Controlled IDs belong to the parent. Uncontrolled IDs live outside the scoped search session. Reset the parent or remount the field when the record itself changes. Apply checks the opening selection against current props. Disabled inputs are omitted, read-only IDs submit, and native multi fields repeat the same name.

The app chooses eligible people, permission-specific labels and relationship capabilities. Pending writes lock controls. A refusal preserves the previous selection. Create runs only on explicit activation and returns a record or null. A separately created record can survive Cancel. Use one application transaction for atomic creation and linking. Check both records, membership, role, revision, uniqueness and visibility on the server. Verify neighbor order on moves. Preserve the request ID across retries, reconcile versions and refetch ambiguous outcomes. An unavailable ID, client filter or hidden button grants no access.

### Integration decisions

- The existing Sales collection owns rows, saved layouts and filters above the Table and Board. The inspector and bulk, inline and card editors consume the same rows. The demo migrates older name-only fixtures on read and stores explicit IDs on edit. Its entity views have a separate query namespace so existing name-based saved views remain usable.
- The Filters editor maps Option.value to identity and delegates to the field loader and resolver. A restricted directory demonstrates loss of a filter label with the saved ID retained. Restricting filter choices does not revoke access to the underlying demo rows. Keep server filtering, counts, pagination, saved-view permissions and revision checks in the application.
- Table cells show already available names. Only an active owner editor performs a remote search. EditableCell owns the temporary input. The app checks the original row before saving. Deal actions on the board use that same save path. Project cards use app-provided actions alongside a separate drag handle.
- Account contacts exercise pagination, duplicate prevention, refusal and a protected relationship. Deal contacts share the creation directory with the filter editor. Other opportunities are read-only and task dependencies customize their content. The comment example keeps a plain-text draft and unique recipient IDs independently. Removing a recipient preserves text.
- Scenarios uses a bounded in-memory GET/POST fixture for reviewer policy, stale revisions, replay of the latest request and lost-response recovery. The case ID isolates synthetic examples. A production application still needs authenticated actor and tenant checks, durable storage, audit and transactional idempotency.

## Performance

`BOARD_URL=http://localhost:3191/kanban pnpm performance` completed against the Next Supabase development host. The picker measurements used Chromium 161.0.8219.4 at 1440 × 900 with reduced motion, Node 26.13.1 and workspace pnpm 12.21.0. Host build jobs were also running. Each timing includes Playwright interaction, a visible result and two animation frames. These are individual observations for comparison on this machine. The run does not establish production percentiles.

| Local records | Initial rows | Open   | Search for 000071 | React commits on open / search |
| ------------- | ------------ | ------ | ----------------- | ------------------------------ |
| 100           | 50           | 128 ms | 56 ms             | 9 / 2                          |
| 1,000         | 50           | 120 ms | 45 ms             | 6 / 2                          |
| 10,000        | 50           | 116 ms | 43 ms             | 6 / 2                          |

- Five open and dismiss cycles took 549 ms. Review accounts opened with 100 selections in 108 ms. The profiler counts commits inside the local picker including host positioning. Search commits stayed constant as data grew. Individual wasted renders were not attributed.
- A synthetic directory represents 100,000 records by generating 25 per page with a 240 ms transport delay. Opening, entering four successive search strings and seeing account 004210 took 1,267 ms including debounce. The opening request, final query and follow-up query made three calls. A scope switch canceled the last one. The 100 selected IDs triggered two lookup batches across two scopes. No full directory was transferred.
- Switching to 100 table display cells took 129 ms. Switching to 300 board cards took 185 ms. Heap after explicit garbage collection went from 15,784,784 to 19,261,560 bytes. The second reading includes a 10,000-record fixture and a changed selection context. This is not a leak test.
- `node tools/entity-bundle.mjs` measured a minified ES2023 entry with React and the host primitives external. The full family was 15,964 bytes (6,352 gzip). The single picker and entityOption were 13,513 bytes (5,606 gzip). Actual route transfer depends on the host bundler and shared chunks. See `artifacts/entity-performance.json` and `artifacts/entity-bundle.json`.

The evidence favors bounded local rendering and server pages for large sources. A virtualizer and query client would add installation and integration costs. Profile a real directory with representative labels, images and network latencies before changing that decision.

## Registry and reproducibility

Build from the workspace with `pnpm build && pnpm api-report`, check the generated declarations and changeset, then run `pnpm ready`. It includes registry generation, formatting, lint, strict TypeScript, unit tests and declaration comparison. Generate just this plugin with `node tools/registry.mjs entity-picker`. Compare files under `artifacts/individual/entity-picker/r` with `artifacts/r`. Run `pnpm test:consumer` for the pinned Next Supabase consumer and `pnpm releasecheck` for readiness and the full `pnpm test:compatibility` matrix. Use independent working directories for concurrent matrices because each owns its receipts and browser traces.

The seven registry items have identical bytes across variants and across standalone and combined generation. Each item contains eight files. The SHA-256 is `e008091048191f8f0f0c0286a27322e1d217d86f4a35969c89b129d2926feb97`. Registry metadata lives in `artifacts/catalog.json` and `artifacts/hashes.json`. Each path below is relative to `artifacts/r`. Full host revisions are pinned in [tools/pins.json](../tools/pins.json). The Internal Tools pin is a source digest.

| Target              | Registry item                             | Pin prefix     | Picker alone                                                 | Combined                                                          |
| ------------------- | ----------------------------------------- | -------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| next-supabase       | `next-supabase/v4/entity-picker.json`     | `09b1aca78862` | [4/4](../tests/visual/next-supabase/entity-picker.png)       | [36/36](../tests/visual/next-supabase/entity-workspace.png)       |
| next-drizzle        | `next-drizzle/v2/entity-picker.json`      | `3598406a551f` | [4/4](../tests/visual/next-drizzle/entity-picker.png)        | [36/36](../tests/visual/next-drizzle/entity-workspace.png)        |
| void-cloudflare     | `void-cloudflare/v1/entity-picker.json`   | `4da168216cc4` | [4/4](../tests/visual/void-cloudflare/entity-picker.png)     | [36/36](../tests/visual/void-cloudflare/entity-workspace.png)     |
| void-internal-tools | `internal-tools/v1/entity-picker.json`    | `eb72a84ff2c4` | [4/4](../tests/visual/void-internal-tools/entity-picker.png) | [36/36](../tests/visual/void-internal-tools/entity-workspace.png) |
| tanstack-supabase   | `tanstack-supabase/v1/entity-picker.json` | `5399719fb9f0` | [4/4](../tests/visual/tanstack-supabase/entity-picker.png)   | [21/21](../tests/visual/tanstack-supabase/entity-workspace.png)   |
| tanstack-drizzle    | `tanstack-drizzle/v1/entity-picker.json`  | `63fd26129148` | [4/4](../tests/visual/tanstack-drizzle/entity-picker.png)    | [21/21](../tests/visual/tanstack-drizzle/entity-workspace.png)    |
| tanstack-prisma     | `tanstack-prisma/v1/entity-picker.json`   | `f4b5496f58fb` | [4/4](../tests/visual/tanstack-prisma/entity-picker.png)     | [21/21](../tests/visual/tanstack-prisma/entity-workspace.png)     |

The counts link to host-specific visual baselines and cover the complete Playwright suites for each installation. Each run also built the web app and checked types. The first four targets combine Picker, Kanban, Data Table and Filters. Start combines Picker, Kanban and Filters because Data Table has no Start target in the release manifest. Start additionally checks the built Nitro server, a rendered route and an interactive browser smoke test. The other kits run browser checks through the development server after a production build. This evidence covers the pinned local hosts and synthetic examples.

The reviewed run used `hosts/ep-reviewed` to isolate tests from concurrent workspace edits. Two Start standalone Nitro launches collided with existing listeners on ports 5191 and 5192. Their fresh Supabase and Drizzle installations on ports 28941 and 28942 passed the same builds, production checks and browser suites. Then `tools/entity-evidence.mjs` matched package files, registry bytes and pinned revisions in all 14 checkouts. See [the local receipt](../hosts/ep-reviewed/artifacts/entity-evidence.json). The ignored checkouts and receipts are reproducible locally.

### Upgrade and independent installation

The separate `pnpm test:consumer` run in `hosts/ep-reviewed-consumer` passed. Next Supabase installed from the staged registry with the pinned CLI and local codemods. The picker-only checkout verified the absence of all three companion packages. The combined and standalone suites passed 36 and 4 tests respectively. The command also exercised independent Table and Filters installations and the upgrade workflows. See the [consumer evidence](../hosts/ep-reviewed-consumer/artifacts/entity-evidence.json).

- [Pair installations](../hosts/ep-reviewed-consumer/artifacts/entity-pairs.json) installed each companion first, edited its public entry, installed the picker, checked the edit and typechecked both imports. Each of the three pairs passed. Pair-only rendering was not separately exercised.
- [The A/B rehearsal](../hosts/ep-reviewed-consumer/artifacts/entity-upgrade.json) installed a 0.0.9 predecessor with trim-only normalization. Its SHA-256 was `eca2003586ef43b76abbecf66ab642b07fcf7c4e227f8c751cc276dfaae82685`. Release B collapses internal whitespace. The rehearsal executed the predecessor and successor behavior and checked the installed manifest update.
- The CLI surfaced the edited model as a conflict, reported the locally deleted README, and detected missing bases. The harness restored the bases before applying a reviewed decision for the known model conflict and manifest. The README stayed deleted. The chip edit, custom person icon, option renderer, loader, fallback name, assignment callback and selected ID survived. The application typechecked. The other plugins’ files and cached bases matched their pre-upgrade bytes. This models review of one known conflict. Customers must review their own differences.

### Verification details

- Internal Tools reference tests passed 29/29 across five suites in a disposable checkout. The new package passed 11/11 tests, including controlled timers and promises, late responses, retry, locking, native markup, missing IDs, duplicate links, single error announcements and the reviewer endpoint. Some interaction requirements are tested in Chromium instead of duplicating the browser in a simulated DOM.
- `pnpm build`, `pnpm api-report`, `pnpm registry:build` and `pnpm ready` passed on the candidate. The ready run passed 57/57 tests in eight files, strict compilation, format, lint and declaration comparison. There was a lint warning about the optional child process ID in the separate Table production harness. CLI tests passed 148/148 in 21 files. The picker type fixture checks generic records and intentionally invalid ID, source and callback combinations. README examples were compiled with the consumer. React Hook Form was typechecked on Next Supabase and TanStack Form on Start Supabase, where those libraries are direct application dependencies.
- `BOARD_URL=http://localhost:3191 pnpm test:browser --output=test-results/entity-regression` passed 65/65 local tests, including 16 picker workflows. A previous test read the inline draft before persistence. Waiting for the committed ID passed three repeated runs and then the full suite. The current board and inspector both enforce the territory refusal. The browser tests include saved IDs, disappearing records, lookup scope changes, delayed edits, duplicate labels, nested dialogs, touch, lost-response recovery and confirmed unlink.
- The original 21 gallery images were captured with `BOARD_URL=http://localhost:3191 node tools/entity-screens.mjs`. Visual review covered those states and 14 host baselines. The browser checks include keyboard traversal, focus return, dark touch input at 390px, overflow and scoped axe WCAG A/AA checks. Physical touch devices, assistive technology output, other browser engines and a full accessibility audit remain unverified.

## Scope and next work

**Completed and verified.** The package, examples, editable registry output, integration tests, generated declarations, reviewed baselines, independent installs, pair typechecks and A/B rehearsal are covered above. Code for the package and the Picker previews was compared against the isolated release candidate. The workspace also has concurrent changes to other components, including a subsequent Editable Properties integration. Results for this candidate do not establish compatibility for those later changes.

**Partially verified.** The fixtures demonstrate policy decisions, conflict handling, assignment receipt replay and recovery. The CRM uses browser storage and simulated latency. Project eligibility uses fixture rules. The example transport for the large directory simulates server pages in the browser. No production database, real customer permissions, notification delivery or scalable search service was exercised. Separate creation and linking can leave an unlinked record. A production unlink must compare the original relationship revision. No two-database-session unlink or authenticated multi-tenant race was exercised. The mention example has plain text and a recipient list, without a rich-text document model. The examples assume stable string IDs, stable remote loader identities and authorized snapshots supplied by the app.

**Release boundaries.** No public registry, live customer installation, publication or deployment was attempted. Licensing, immutable base recovery and distribution of the CLI and codemods require their own rollout. The candidate uses the staged CLI and local registry. Keep licensed sources and disposable host checkouts private.

**Recommendation.** Use the deal inspector to evaluate Editable Properties. Start with a row that owns its draft, restores focus, and reports pending, rejected and stale writes. Compose the existing picker for owner and company fields and keep the record schema, permissions, relationship queries and transaction in the application. Test navigating to another record during a save and preserving an unavailable assignee.
