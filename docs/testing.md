# Verification

Select a reference kit with `pnpm host --host next-supabase`. Install the matching browser with `pnpm exec playwright install chromium`.

| Command                 | Scope                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- |
| pnpm build              | Strict declaration emit and staged registry generation                                                               |
| pnpm api-report         | Refresh docs/api after reviewing the declaration diff                                                                |
| pnpm check              | Vite+ formatting, typed lint and explicit tsc                                                                        |
| pnpm test               | Deterministic gap projection and real server-rendered components using the active host Button                        |
| pnpm ready              | Build, check, unit and component tests, then verify the API report                                                   |
| pnpm test:browser       | Running Next dev host by default. For Void use KIT=void-cloudflare BOARD_URL=http://localhost:5173 pnpm test:browser |
| pnpm performance        | Running Void development host by default. Override BOARD_URL with the full /kanban URL                               |
| pnpm test:consumer      | Fresh Next Supabase artifact consumer and update replay                                                              |
| pnpm test:compatibility | Seven fresh Kanban consumers, CLI tests and update replay                                                            |
| pnpm releasecheck       | Fast checks and the complete compatibility run                                                                       |

The matrix creates disposable detached clones, runs the CLI before adding any fixture files and requires exact installed contents, dependency resolution and preservation of other application manifest fields. It adds an example route, compiles the README snippets and customizes the deal renderer with a customer data attribute that Playwright checks. It asserts first HTTP status, hydration, board CSS and interactions against native development servers. Production compilation is a separate check. The extra Void tsc standard libraries are described in compatibility.md. PGlite is only used for Internal Tools middleware. Do not deploy the fixtures.

The browser suite exercises pointer and touch drag, touch alternatives, keyboard focus, persistence, page loading, review cancellation, read-only mode, permissions, revalidation, unknown outcomes, scrolling and the 1,000-record bound. Axe scans the playground main region after the details dialog closes against WCAG 2 A/AA and 2.1 AA tags. It cannot certify accessibility. Snapshots are host-specific under tests/visual. Use the matching macOS ARM64 Chromium build, inspect differences, and refresh intentionally with `pnpm test:browser --update-snapshots -g visual` and the correct KIT and BOARD_URL. Traces remain local on failure.

## Private runner

The workflow targets a trusted ephemeral macOS ARM64 runner labeled makerkit-ui. Provide KIT_SOURCES as an Actions variable pointing to read-only local mirrors named as in tools/pins.json. The Void SaaS local directory differs from its upstream name void-cloudflare-saas-kit. Preserve the Git object format of each source, including the Internal Tools SHA-256 clone. The CLI depends on makerkit/packages/handoff, which gets built in a separate pinned clone. Use an environment with pnpm version management, Git supporting both object formats, package network access and free ports 4520–4526. Vite+ setup caches dependencies. The job has read-only repository permissions and no publishing step. Restrict the runner to trusted main revisions. Missing mirrors, commits, consumer files or tests fail the check.

## TanStack Start

Each v1 kit generates the file route before type checking. The Prisma kit generates its client first. The web build runs the host’s `pnpm run build` lifecycle with a synthetic HTTPS site URL and local Supabase settings. The production check starts Nitro on loopback, checks for the deal in the HTTP response, then uses Chromium to move the deal and filter recruiters after hydration. The development server then runs the board suite against the same installed files. These fixtures do not require a running database.

## Performance sample

On macOS ARM64 with Node 26.13.1 and headless Chromium 161.0.8219.4, one local Next Supabase development run with live reordering at 1440 × 900 measured the following. Heap numbers follow a forced browser garbage collection. Timing includes Playwright overhead.

| Workload                                                               | Result                                                                             |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Initial 24-deal fixture                                                | 22 cards mounted, 850 document elements, 16.2 MB JS heap                           |
| Switch to 1,000 deals across six stages                                | 133 ms to 120 cards, 3,527 document elements, 22.1 MB heap                         |
| 65 pointer steps and 400 ms edge dwell                                 | 500 px horizontal scrolling, 108 sampled intervals, median 16.7 ms and p95 33.3 ms |
| After drop                                                             | 22.8 MB heap                                                                       |
| Earlier Void SaaS production client route chunk before live reordering | About 76 kB minified, 27.5 kB gzip including examples, excluding shared chunks     |

The route size is not an isolated dnd-kit measurement. Re-run under actual app data, slower devices and network conditions before setting budgets. These results are a single local sample, not a guarantee or leak test. The board memoizes rendered card children across internal pointer changes. Parent renders that recreate columns or renderers invalidate this cache. dnd-kit still updates wrappers and collision detection examines lanes and the hovered list. Projection preserves unaffected column references. Paging is the primary DOM bound. Loading every page increases cost. Virtualization needs fresh evidence plus keyboard focus and drag testing.

## Filters

Run `pnpm test:browser filters.spec.ts filter-interactions.spec.ts` against a full Next Supabase playground. Set BOARD_URL to its origin. To capture the private walkthrough run `BOARD_URL=http://localhost:3100 node tools/filters-screens.mjs`. Review the files in docs/filters. The seven host snapshots in tests/visual are separate regression checks. Use CAPTURE_FILTERS=1 only for an intentional baseline update, review the diffs and rerun without the flag.

The full matrix checks installed README snippets and exercises the joint route on each supported host. It also runs the staged upgrade and independent list checks. Use the full host for `pnpm performance`. See [workloads and results](filters-report.md).

## Properties

Run `pnpm test:browser properties-explorer.spec.ts` to edit all four stories in the shared component explorer. Use `pnpm test:browser properties.spec.ts property-integrations.spec.ts` for the full integration route. For the independent route use `PROPERTIES_ONLY=1 pnpm test:browser properties.spec.ts`. Set BOARD_URL to the origin and KIT to the host flag. Use `node tools/properties-screens.mjs` for private Next screenshots.

Each Properties-only consumer runs the same production, type, browser and receipt checks as an independent Entity Picker installation. The combined route exercises all supported packages. Start omits Data Table. Verify both receipts per host and the reviewed upgrade with `pnpm releasecheck`. See [Properties evidence](properties-report.md).

## Editor

Run `pnpm test:browser editor.spec.ts explorer.spec.ts` against the shared explorer started with `pnpm dev`. The installed consumer harness sets EDITOR_CANVAS=1 for its isolated route. Set EDITOR_ONLY=1 for an independent consumer. Set BOARD_URL and KIT to match the server. Use `node tools/editor-screens.mjs` on a full preview to refresh the private gallery and `node tools/editor-bundle.mjs` to measure production entries. See [Editor evidence](editor-report.md).

The seven-host matrix now uses 42 jobs on ports 4520–4561 by default. Next and Void browser checks request the first route before the browser interactions so cold compilation is checked separately. The matrix verifies the install, compiles guide snippets and compares the installed sources after a successful run.

For an Editor-specific integration check after staging the CLI and registry, run `node tools/editor-integration.mjs next-supabase 4752`. Pass a pinned host and an unused port. The script takes a private copy of the stage for that run, installs the Editor story dependencies through the CLI, checks exact file contents and host types, and runs the 14 Editor tests through the shared explorer. It writes a separate `-editor-stories.json` receipt. Keep the release matrix and standalone production checks as independent gates.

## Timeline

Use `pnpm test:browser timeline.spec.ts` against the full development server. Set BOARD_URL to its origin. Use `node tools/timeline-screens.mjs` for screenshots and the 500-row interaction sample, and `node tools/timeline-bundle.mjs` for isolated production dependency graphs. The private `pnpm test:consumer --timeline-only` job checks a clean standalone Next install. Full verification also runs paired installs, upgrades, native builds and browser checks for each supported host. See [Timeline evidence](timeline-report.md).

The matrix runs a single consumer at a time by default. Override MATRIX_WORKERS on a dedicated runner. A fresh matrix checkout borrows pinned Git objects read-only. Its installed package files are compared after the browser run and retained under artifacts/installed for the final evidence checks. Disposable checkouts and CLI sessions are removed at process exit. Interrupted processes can leave scratch directories. Never store work there. Development hosts stay available for editor resolution and hot reload.

Use `MATRIX_KEEP=1` only if you need the resulting checkouts for inspection or a separate run of `tools/table-production.mjs`. Use `CAPTURE_TIMELINE=1` to capture the combined previews on each host, then review the screenshots in docs/timeline and artifacts/timeline-&lt;host&gt;.

## Inbox

Use the full Next Supabase host. Run `pnpm exec vp test run components/inbox`, `pnpm test:inbox-stack` with the sibling Stack checkout and `pnpm test:browser inbox.spec.ts` against the running host. The focused suite uses a local tone and simulated microphone. See [fixture scope, browser requirements and deferred checks](inbox-report.md).
