# Filters, saved views and layout switching

Private review of `@kit/filters` 0.1.0. The editable [package](../components/filters), [customer guide](../components/filters/README.md), [generated API](api/filters.md), [architecture and parity review](filters-design.md) and [changeset](../.changeset/filters.md) live in this repository. No public install, publication, deployment or customer data is involved.

## Try the examples

With the [pinned sibling repositories](../tools/pins.json) available, run the following from the workspace root.

```sh
pnpm install --frozen-lockfile
pnpm dev --host next-supabase
```

Open [Filters](http://localhost:3100/filters). The explorer also exposes the [Deals story](http://localhost:3100/#/filters/deals). For the list alone run `pnpm dev --host next-supabase --component filters`. For a board and list on Start run `pnpm dev --host tanstack-supabase` and visit [Filters on Start](http://localhost:5173/filters).

The [Advanced Data Table](http://localhost:3100/#/data-table/deals) and Filters share one Deals example in the full explorer. [Quick filters](http://localhost:3100/#/data-table/quick%20filters) keeps the table-only workflow available. Standalone installations keep their own examples.

Try **Ask AI** in Deals. Choose “Deals over $40k closing this month”, edit or remove a chip, then apply. To narrow the selection, ask “Only those in negotiation”. The preview uses a local parser for amount comparisons, owners, stages and closing this month or quarter. The optional component accepts an application callback and includes no model provider.

1. In Deals choose **Search and filter → Add filter → Over $40k**. The 24 deals worth $986,000 become 11 worth $670,000. Save as Strategic accounts.
2. Switch to Board. Move Northstar from Qualified to Won with the handle or keyboard move dialog. Switch back and reload. The new stage and 11 records remain. Remove Value and reset to recover the saved condition.
3. Edit Northstar to $30,000. It leaves the view and the total becomes $628,000 for ten deals. Reset a filter to change what is visible. Resetting filters does not undo record mutations.
4. In Customers select a page and extend to 99,600 eligible accounts. Preview the export. Switch to Enterprise customers for 25,000 accounts and a cleared selection. Simulate a failed save or revision conflict.
5. In Projects filter Status to Backlog. Reject a move, retry, then see the accepted record leave the result. Minimal saves an ordinary company list. Scenarios includes slow and failing owners, large option lists, long names, an alternate surface and unavailable views. The larger pipeline pages 1,000 deals.

## Visual review

The interaction reference was Shopify's approach to reusable views and filtering. [Order views](https://help.shopify.com/en/manual/fulfillment/managing-orders/viewing-orders/searching-orders) [Filtering](https://help.shopify.com/en/manual/fulfillment/managing-orders/viewing-orders/filtering-orders)

The default toolbar shows frequently used views, a manager, creation and one search entry. Editing replaces the tabs with a compact active-view menu, search, conditions and relevant save actions. The layout switch remains beside the title. The former repeated quick filter and permanent action rows are gone. Tablet display tools collapse at 1,100 px. A board wrapper prevents the toolbar from taking vertical space away from the lanes.

![CRM with the $40,000 filter and unsaved changes](filters/toolbar-1280.png)

[Tablet toolbar](filters/toolbar-980.png) · [Full filtered result](filters/modified.png)

| Task                 | Screenshots from the Next Supabase playground                                                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browse               | [Default toolbar and table](filters/deals.png) · [Kanban](filters/board.png) · [Chips](filters/chips.png)                                                                                                                                     |
| Build                | [Fields](filters/fields.png) · [Operators](filters/operators.png) · [Multiple stages](filters/multiple.png) · [Date options](filters/date-options.png) · [Custom range](filters/custom-range.png) · [Nested AND and OR](filters/advanced.png) |
| Save                 | [Create](filters/save.png) · [Navigation](filters/views.png) · [Modified](filters/modified.png)                                                                                                                                               |
| Other records        | [Customers](filters/customers.png) · [Projects](filters/projects.png) · [Standalone list](filters/minimal.png) · [Scenarios](filters/lab.png)                                                                                                 |
| Responsive and theme | [Phone](filters/phone.png) · [Dark mode](filters/dark.png)                                                                                                                                                                                    |

Capture with `BOARD_URL=http://localhost:3100 node tools/filters-screens.mjs`. The [seven host baselines](../tests/visual) cover the landing example on each kit. The screenshots use Chromium, 1440 × 900 or 390 × 844, reduced motion and synthetic data. Separate checks examined widths from 320 through 1100 px.

## Implementation and API

- **Model**. Import `@kit/filters/model` for React-free field declarations, validation, date helpers, URL codecs, saved definitions, revision checks and local evaluation. The client entry reexports the model. No table engine, router, auth library or persistence client is required.
- **Editing**. Use `defineFilters<T>` to declare fields and allowed operators. Pass them to `useFilters`, either with an initial value or controlled value and onChange. Compose FilterSearch, FilterBuilder, ActiveFilters and QuickFilter or pass the same controller to SavedViews. Picker uses the host Select. Decorators support custom editors and option rendering. Dialog edits are drafts until applied. Enter commits search immediately and normal typing waits 240 ms.
- **Query**. Version 1 holds scope, search, ordered sort keys and an all/any tree. A condition has a field, operator and string values. Arity, allowed values, numeric ranges, calendar days, unknown properties and sort keys are checked at runtime. Decimal comparison uses integer scaling. Set membership, missing values and empty strings have separate semantics. The default limit is 30 conditions and three nested levels. The rich URL codec bounds raw JSON at 8,192 characters and rejects duplicate parameters. Keep sensitive searches out of URLs by sending only a view ID.
- **Evaluation**. Compile once per query and clock. Predicates short-circuit groups. Supply the application search predicate and scope records before evaluating them. Relative dates stay symbolic in storage. Evaluation resolves civil days at the supplied time and IANA zone, including skipped midnight and DST changes. The examples use January 15, 2027 for deals and customers and June 15 for projects.
- **Options**. Search waits 220 ms. Each load receives a page and abort signal. Discard superseded results, merge by ID and keep eight cached requests per mounted loader. Static options display in batches of 60. Resolve selected IDs separately when they lie outside the current page. Change the context and loader when permissions change. Server authorization remains necessary.
- **Views**. A versioned Definition holds the query, explicit search inclusion and optional app-typed presentation. SavedView adds identity, name, visibility, revision, owner and supported actions. SavedViews uses onSelect and asynchronous onWrite. It supports personal and team visibility, creation, reset, update, copy, rename, deletion, favorites, ordering and default selection according to supplied capabilities. ViewSwitcher is a controlled set of labelled buttons with compact icons and disabled reasons.
- **Identity**. queryKey normalizes commutative groups and set order. Membership identity excludes sorting and presentation. Combine it with resource, workspace, actor and permission version for selection. Preserve sort precedence for dirty checks. Excluded search and layout fields do not mark a view dirty.

## Application boundaries

[Sales](../previews/filters/sales.tsx) controls the existing [CRM](../previews/data-table/crm.tsx). Both layouts use the same rows and predicate. The table receives the complete matching list, controlled sorting, display preferences and scoped selection. It does no second search. The board pages matching lanes using complete totals and writes anchored moves against the full collection. Manual in-lane reordering is disabled under a table sort. Board order follows rank. Table grouping and column configuration are restored on return. Compatible page state is local to each layout. A different membership resets the active page. Neither cursors nor selection are saved.

[Customers](../previews/filters/customers.tsx) passes a validated query to a [server handler](../previews/filters/service.ts). It computes totals, eligible counts and exclusions across 100,000 generated records before returning a page. The client aborts obsolete loads and renders only results keyed to the active URL. [Projects](../previews/filters/projects.tsx) demonstrates a pending move lock, rejection and recalculation after acceptance without a table.

[The example adapter](../previews/filters/minimal.tsx) gives an explicit URL view precedence over the default and first built-in view. A validated URL query then overrides that view's query. A saved presentation overrides initial layout defaults in memory. Invalid links show recovery controls. Unsaved changes use namespaced history entries. Stored personal views are scoped to the example actor and resource. The demo uses local storage and simulates sharing.

For customer persistence build the authorized schema on the server. Resolve the authenticated principal, workspace and resource. Reject unauthorized fields, relations and actions. Validate the definition and presentation on read and write. In one transaction check the current revision, uniqueness and quota, then store the definition and return authoritative metadata. Return a typed ViewError for conflicts or denial. Retain unavailable originals for recovery, migration or explicit deletion. Refetch uncertain writes. Never persist drafts, selections, handlers, transient menus or page tokens.

The [reference audit](filters-design.md) identifies the reusable Internal Tools operator names, URL pairs, selection vocabulary, relative-date semantics and saved-view service rules. The flat compatibility adapter accepts representable canonical pairs and rejects lossy conversion. Rich groups, exact decimals, optional presentation and permissions are independent extensions. Existing SQL, generated templates, locks, routes and authorization remain application-owned. No existing database contract changed.

## Toolbar and editor refinement

The updated screenshots show a 32 px inline search bar aligned with the view selector, an inline operator next to the field name that wraps on narrow screens, and a checkmark for a visible single choice. Calendar shortcuts above the presets open a single-day or inclusive range picker. Tests select calendar days, verify returned rows and totals, and check that the calendar edges match the date inputs on desktop and at 320 px. [Phone range](filters/custom-range-mobile.png) · [Dark single-day picker](filters/custom-date-dark.png) The manager groups views by visibility, highlights the current selection and uses the host DropdownMenu for row actions. [Dark manager](filters/views-dark.png) Filter chips distinguish [edit hover](filters/chip-hover.png) and [remove hover](filters/chip-remove.png), with separate pressed, focus and open states. The updated Filters artifact has SHA-256 `b901e65b7a0d9b49409b04586e8ee7d1b533bc1cb4784dfab3469caca5c3f533`. The local ready check passed 56 unit tests, and all 20 Filters browser tests passed on Next Supabase. The seven-host and upgrade results below apply to the earlier digest.

## Distribution and upgrade evidence

The registry generator builds the full catalog in `artifacts/catalog.json` and lists digests in `artifacts/hashes.json`. The candidate for each row below is `artifacts/r/<variant>/v<major>/filters.json`. The isolated `pnpm registry:build filters` output under `artifacts/individual/filters` produced the same seven digests. All seven Filters items have SHA-256 `578d307c7dd42dba1c07a1a8a8db7eb8f95759b1bfc3924447601afa1fa0e8df`. The joint checks used Kanban `6e442ea606a8274b62515ce5f29bb6b4926f0718676105f0857fd4288461054f` and, where supported, Data Table `731940d87fa5c87f7f2893e60d1d8d6c28e138e7f65b060fd4e41f07b4d7f6ab`.

The [installer](../tools/install.mjs) uses pinned CLI and codemod snapshots with local catalog interception. The first package goes through the CLI. Subsequent packages use its staged add function. Checks compare installed bytes, the single intended web dependency change, exported UI modules, package entries and React identity. The [joint verifier](../tools/verify.mjs) compiles both guide examples and checks the host build. [Separate consumers](../tools/filters-independent.mjs) assert both layout packages are absent, typecheck and filter three companies to two London offices in Chromium. Next Supabase then adds Data Table, checks Kanban remains absent and filters two rows to one in the combined example.

| Host                | Variant              | Pinned revision or snapshot                                        | Joint build and browser tests | Standalone list |
| ------------------- | -------------------- | ------------------------------------------------------------------ | ----------------------------- | --------------- |
| next-supabase       | next-supabase/v4     | `09b1aca78862217e8c7e603d42aaf3c5256446e3`                         | All three, 29/29              | Passed          |
| next-drizzle        | next-drizzle/v2      | `3598406a551fb61ca77fcf6717cf93a8c33437d5`                         | All three, 29/29              | Passed          |
| void-cloudflare     | void-cloudflare/v1   | `4da168216cc449cd2ad5f0b360d149932a50c19b`                         | All three, 29/29              | Passed          |
| void-internal-tools | internal-tools/v1    | `eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4` | All three, 29/29              | Passed          |
| tanstack-supabase   | tanstack-supabase/v1 | `5399719fb9f0d3542cd1d24e23023c61812a8ef6`                         | Kanban and Filters, 16/16     | Passed          |
| tanstack-drizzle    | tanstack-drizzle/v1  | `63fd261291484fc0d12a58dd29027d701282afdc`                         | Kanban and Filters, 16/16     | Passed          |
| tanstack-prisma     | tanstack-prisma/v1   | `f4b5496f58fb982c4a7bb115aa2162dc27870601`                         | Kanban and Filters, 16/16     | Passed          |

`pnpm releasecheck` passed, including `pnpm test:compatibility`, 164 combined browser tests, three production smoke checks, staged upgrades and seven independent consumers. `pnpm test:consumer` also passed from a separate private copy with a frozen lockfile. The final byte comparison matched the editable package, isolated and full registry hashes, pinned revisions and installed files in all 14 matrix consumers.

The matrix writes private receipts to `artifacts/<host>.json` and `artifacts/<host>-filters-only.json`. All seven joint consumers passed production builds. Browser interaction suites run on real kit development servers. Each Start build also passed a production Nitro Kanban smoke test. Separate list checks cover typechecking and browser behavior. No second production build was run for the standalone variant. The full matrix started before final playground spacing and recovery refinements. The package digest stayed unchanged. The final Next Supabase playground received additional browser coverage.

[Upgrade rehearsal](../tools/filters-upgrade.mjs) used a synthetic 0.0.9 predecessor with an eight-day last-seven-days range. A was `d02a0259eaf12cfc7da2ef57f319c05696da1d7d655611f261ed8fde0e9cb255`, B is the Filters digest above. At January 15, 2027, A started on January 8 and the reviewed merge starts on January 9. The manifest updated. A custom risk field, label, editor, saved definition, local presentation edit and a deleted guide survived. The date file conflict exposed base, local and incoming text. The missing-base trial made no writes. The original definition validated after update and was rejected when its field was absent. All files and update bases for the previously customized table and board remained byte-identical. See `artifacts/filters-upgrade.json` and [the review decisions](../tools/filters-decisions.mjs).

## Checks and measurements

- `pnpm build`, `pnpm api-report`, `pnpm check`, `pnpm test` and `pnpm ready` cover declaration generation, registry creation, formatting, linting, types and regression checks. The initial follow-up unit run passed 46 tests. The release run began with 42, before four additional model tests. The isolated Internal Tools run passed 80 tests in seven files with disposable PostgreSQL 18, including the race for the last available view slot. The pinned CLI passed 148 tests.
- `BOARD_URL=http://localhost:3146 pnpm test:browser` passed 40 local tests. They cover the explorer, board, table, filters, revision conflicts, keyboard, pointer, emulated touch, dark mode, invalid URLs, history and recovery. The filtered CRM and 1,000-deal tests check membership, totals, paging and reload. Both translucent pinned edges and their scroll shadows have regression coverage.
- Axe reported no violations in the scoped WCAG 2.0/2.1 A and AA scans of the active CRM and sampled dialogs. Additional checks covered the field picker, date range, advanced group, manager, dark relation editor and field picker at 200% CSS zoom. Escape restored focus to Add filter. These automated results do not establish full accessibility conformance.
- The initial matrix exposed lost edit focus, a theme-transition timing issue and an empty-lane test race. Stabilizing the row update callback preserved the editor. Browser tests now wait for the theme transition, hydrated examples and empty destination. The clean combined run passed the original assertions. No failing host was removed.
- Verification runs use the private CLI fixture. Build output includes existing dependency peer notices, npm configuration and codemod deprecation warnings, a route-generator circular dependency warning, nested-workspace warnings and missing billing settings for synthetic builds. No real billing integration was exercised.

### Performance

Run `BOARD_URL=http://localhost:3146/kanban pnpm performance` against a full Next Supabase server. Change the port for your session. The [measurement script](../tools/filters-performance.mjs) writes `artifacts/filters-performance.json`. This sample used macOS, Node 26.13.1, pnpm 12.21.0, Chromium 161.0.8219.4, 1440 × 900, reduced motion and local development mode. Elapsed time includes Playwright interaction, the expected visible result and two animation frames. These are individual observations while other builds were running.

| Interaction                                        | Milliseconds |
| -------------------------------------------------- | -----------: |
| Open 100 fields                                    |          113 |
| Find Metric 95                                     |           50 |
| Find one of 1,000 static options                   |           49 |
| Apply a condition to 10,000 local records          |          105 |
| Remove it                                          |           67 |
| Add a second nested group                          |           86 |
| Find and switch among 50 views                     |          140 |
| Switch to board / back to table                    |     85 / 117 |
| Replace a pending owner lookup among 1,000 options |          801 |
| Switch to a 25,000-account subset of 100,000       |          117 |
| Type team984@ and show its server result           |          333 |

The eight-character search made one server request. The async owner test includes debounce and a simulated 240 ms loader delay. The first intentionally slow request remains pending when the replacement starts. Keeping drafts inside the editor avoids re-evaluating the collection on each intermediate value. The pipeline reuses its compiled predicate. The lab memoizes the 10,000-row result by query. No virtualization dependency was introduced. Repeat on the customer's devices and data before setting a latency budget.

## Limits and next component

The examples are synthetic. Team sharing, revision failures and writes are illustrative. Browser storage does not guarantee atomic cross-tab updates. The customer service enumerates generated records and returns export counts only. A production implementation needs indexed queries, server authorization, real transactions and durable retry reconciliation. The bounded URL format may still exceed limits imposed by a particular proxy. Use saved IDs for long or sensitive queries. The Internal Tools adapter covers the flat subset. No migration of a live customer database or published registry was attempted.

Manual screen-reader testing, physical touch devices, non-Chromium browsers and production traffic remain unverified. Source snapshots and screenshots are private. Distribution still needs the normal licensing, CLI, codemod and recovery review.

The next CRM component should be a record detail panel with an activity timeline. A shared record ID and revision can open the same panel from a table row or board card. Save changes through the application, re-evaluate the current view and restore focus to a surviving record when the edited record leaves the result.
