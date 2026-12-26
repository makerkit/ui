# Advanced Data Table · private verification report

## What shipped in this checkout

[Editable source](../components/data-table/src) installs into `packages/data-table` as `@kit/data-table`. The registry contains the private ESM package, client entry, source and customer guide. Fixtures, host adapters, tests and Kanban stay outside it. No publication, deployment or customer migration took place.

Run `pnpm install --frozen-lockfile` with the pinned tools and sibling repositories available, then `pnpm dev --host next-supabase`. Open [Deals](http://localhost:3100/data-table) or the [explorer](http://localhost:3100/#/data-table/deals). Add `--component data-table` for the minimal independent example. Edit components or previews at the workspace root. Development sync overwrites mounted copies.

- **Deals** shares records and filters with Kanban. Change a stage, switch layouts, group by owner, compare totals and open details. Table sorting leaves board rank alone.
- **Transactions** shows cursor navigation, server sorting, financial formatting, details and page-level aggregates.
- **Customers** exercises matching selection, exclusions, permissions, confirmation, progress, partial failure and refresh across simulated server pages.

## API and responsibility

The [customer guide](../components/data-table/README.md) contains three TSX examples compiled inside each consumer, including editable deals and routed results. See the [generated API](api/data-table.md) and [parity decisions by source](data-table-design.md).

```tsx
<DataTable
  caption="Sales pipeline"
  data={deals}
  columns={columns}
  getRowId={(deal) => deal.id}
  search={search}
  grouping={byOwner ? ["owner"] : []}
  toolbar={filters}
  renderExpandedRow={(deal) => <DealDetails deal={deal} />}
/>
```

Supply stable TanStack column definitions inside a client boundary. To embed a short list, pass `controls={false}` and `pagination={false}`. For routed pages the app supplies rows, navigation destinations, query state and authenticated totals. Keep authorization, cursor translation, mutation retries, version checks, bulk confirmation and reconciliation in the app.

TanStack React Table 8.21.3 owns row models, accessor caches, local filtering, sorting, grouping, aggregation, expansion and pagination, plus column order, visibility, sizing and pinning APIs. Manual server modes keep already-paged rows intact. Server grouping covers the loaded page only. The wrapper provides the table and stacked layout, empty, refresh and error states, keyboard controls, resize and reorder interactions, normalized view storage, editable and formatted cells, and contextual actions. The public kit Select handles choices throughout. Sticky cells use theme transparency and backdrop blur, including hover and selection. Measured offsets include the checkbox and suspend when the center has less than 120 px left.

The Internal Tools selection model supplies the set operations behind explicit IDs and all-matching exclusions. Page toggles preserve off-page decisions. A scope change invalidates selection. Scope must identify the actor, permissions and authorized result set. Adapted work includes measured pinning, display settings, bulk action presentation, UTC date handling and minor-unit formatting. Next manual paging and Void destination links both fit the same API. Column preferences can be controlled or persisted separately from query state. Selection and edit drafts stay out of presentation storage.

## Visual review

Next Supabase production captures at 1440 × 940 and 390 × 844. The [light](data-table/pinned-light.png) and [dark](data-table/pinned-dark.png) pinned-column details come from the development host.

| Example      | Desktop light                                     | Desktop dark                                     | Mobile light                                     | Mobile dark                                     |
| ------------ | ------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------ | ----------------------------------------------- |
| Deals        | [View](data-table/Deals-desktop-light.png)        | [View](data-table/Deals-desktop-dark.png)        | [View](data-table/Deals-mobile-light.png)        | [View](data-table/Deals-mobile-dark.png)        |
| Transactions | [View](data-table/Transactions-desktop-light.png) | [View](data-table/Transactions-desktop-dark.png) | [View](data-table/Transactions-mobile-light.png) | [View](data-table/Transactions-mobile-dark.png) |
| Customers    | [View](data-table/Customers-desktop-light.png)    | [View](data-table/Customers-desktop-dark.png)    | [View](data-table/Customers-mobile-light.png)    | [View](data-table/Customers-mobile-dark.png)    |

## Pinned column shadow follow-up

The edge shadow appears after horizontal scrolling and clears when the table returns to its starting position. Only the boundary column in each pinned group gets a shadow. The right shadow clears when the column reaches its natural position. The refreshed detail images above show both edges. The updated item has SHA-256 `731940d87fa5c87f7f2893e60d1d8d6c28e138e7f65b060fd4e41f07b4d7f6ab`. All 23 component tests and 12 local table browser tests passed. The four-host matrix and performance figures below cover the preceding build.

## Verified consumers

`pnpm releasecheck` exited 0. Every row includes clean installation, exact installed file comparison, TypeScript, a production build and Chromium against the native development server. Each browser run includes 9 table and 13 Kanban cases. The table tests cover keyboard and pointer controls, real layout geometry, persistence, stale edits, permissions, visual comparisons and automated accessibility checks.

| Consumer               | Revision                                                         | First item | Typecheck / build | Browser |
| ---------------------- | ---------------------------------------------------------------- | ---------- | ----------------- | ------- |
| Next Supabase v4       | 09b1aca78862217e8c7e603d42aaf3c5256446e3                         | Kanban     | Pass / pass       | 22/22   |
| Next Drizzle v2        | 3598406a551fb61ca77fcf6717cf93a8c33437d5                         | Data Table | Pass / pass       | 22/22   |
| Void Internal Tools v1 | eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4 | Kanban     | Pass / pass       | 22/22   |
| Void Cloudflare v1     | 4da168216cc449cd2ad5f0b360d149932a50c19b                         | Data Table | Pass / pass       | 22/22   |

The authoring gate passed formatting, lint, type checking, declarations, API comparison and 23 tests across four files (16 table, 7 board). Pinned CLI type checking and 148 tests passed. The separate Internal Tools reference baseline passed 40 tests across seven files. Three additional Start variants passed 13 board tests and one production smoke test each. Their coverage is Kanban only.

The separate Next Supabase explorer run passed 26/26 in 53.1 seconds. This includes the same 22 cases, explorer navigation, drag and cross-tab preferences with pin suspension and restoration, page and grouping transitions, and a stacked touch edit. The cross-tab case uses Select keyboard typeahead. A separate paced pointer check selected Left twice and Right twice. Both themes passed computed transparency and blur assertions on pinned cells and headers.

## Distribution and upgrades

[Component definitions](../tools/component.mjs) drive package paths, supported kits, UI exports, runtime checks, host sync, examples, browser specs and API reports. The Void optimizer includes TanStack via the installed package. React resolution is checked in consumers. The authoring test renderer shares React with the external store shim and Lucide. That configuration stays in the workspace.

Use `pnpm registry:build` to generate the combined catalog and `artifacts/hashes.json`. Single-item builds write under `artifacts/individual/<id>/`. The four table items are byte-identical.

- `artifacts/r/next-supabase/v4/data-table.json`
- `artifacts/r/next-drizzle/v2/data-table.json`
- `artifacts/r/internal-tools/v1/data-table.json`
- `artifacts/r/void-cloudflare/v1/data-table.json`

The original matrix used Data Table SHA-256 `bf35544379598cd619d2150441cc5bebc789490913f3bbd9cf229aa93308e838`. Adjacent Kanban items have SHA-256 `6e442ea606a8274b62515ce5f29bb6b4926f0718676105f0857fd4288461054f`.

The private transport uses CLI revision `ca3f530dc28df4e60a9f715c086ac04e5d89a30b` and pinned codemods. The first add uses the CLI on a clean checkout. The second calls its sequential addPlugin path with the Git cleanliness check skipped because the first install made changes. Both installation orders preserve existing files and update bases. The [standalone proof](../tools/table-independent.mjs) typechecked a clean Next Supabase installation without Kanban and rendered Fjord Labs in a fixed-layout table.

The [upgrade rehearsal](../tools/table-upgrade.mjs) installed synthetic 0.0.9 with SHA-256 `7d0449774a86a2a718ea05ce6a5f1aa1c0adb8e7b705c2cb4eb17959d09c416b`. It reproduced the page exclusion bug, required an explicit merge in selection.ts, checked the fix and typechecked the upgraded web app. The custom renderer, column setting, locally edited cell style, saved 244 px width, deleted README and Kanban files and bases survived. Missing-base review made no automatic writes. The Kanban upgrade also passed. The customized A/B test used executable model assertions and type checking. Browser coverage ran on the packaged examples separately.

## Performance sample

Run `node tools/table-production.mjs` after the Next Supabase consumer build. This was a single local pass on macOS ARM64, Node 26.13.1 and Chromium 161.0.8219.4 with a 1440 × 900 viewport. Times include Playwright actions and two animation frames. Heap is used JS memory after forced collection, in decimal MB. Concurrent builds affected timings. Use these figures for regression comparisons only.

| Interaction                           |  ms | Heap MB | Mounted rows |
| ------------------------------------- | --: | ------: | -----------: |
| 50 × 10                               | 102 |     9.0 |           50 |
| 100 × 20                              | 295 |    14.2 |          100 |
| 500 × 10 custom                       | 442 |    24.5 |          500 |
| 50 × 80                               | 365 |    24.9 |           50 |
| Return to 50 × 10                     | 278 |    15.5 |           50 |
| Six sort and filter actions           | 300 |    11.7 |           50 |
| Resize 100 px in 30 steps             | 530 |    12.0 |           50 |
| Switch to 100,000 simulated customers | 269 |    11.6 |           50 |
| Select all 99,600 eligible            | 114 |    11.7 |           50 |
| Exclude ten records                   | 355 |    11.8 |           50 |
| Switch to 390 × 844 stacked           |  53 |    11.4 |           50 |

The demo route chunks measured 109.44 kB (34.67 gzip) on Void Cloudflare and 109.23 kB (34.59 gzip) on Internal Tools. They include example code and exclude shared chunks. The 5,000-cell workload cost the most heap among the row-heavy cases. Prefer bounded server pages. Profile repeated resize and large custom cells on target devices before adding virtualization.

## Limits and next work

The four requested host checks completed. The fixture backends simulate server results, denied writes, conflicts and bulk progress. Production database authorization, external billing credentials, deployed Worker behavior and real network latency remain unverified. Automated axe checks and Chromium touch emulation cover a subset of accessibility and device behavior. Physical touch, screen readers, other browser engines and a full RTL audit remain open. Pin sides are physical. Build logs include dependency and codemod compatibility warnings.

Build Filter Builder next. Give it typed operators, relationship pickers, cancellable asynchronous options, recoverable chips and a serializable query model. Let the app control URL encoding and saved views. Use one normalized query for the table and board, reset pagination on changes and invalidate matching selections when membership changes.
