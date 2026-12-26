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
| pnpm test:compatibility | Four fresh consumers, CLI tests and update replay                                                                    |
| pnpm releasecheck       | Fast checks and the complete compatibility run                                                                       |

The matrix creates disposable detached clones, runs the CLI before adding any fixture files and requires exact installed contents, dependency resolution and preservation of other application manifest fields. It adds an example route, compiles the README snippets and customizes the deal renderer with a customer data attribute that Playwright checks. It asserts first HTTP status, hydration, board CSS and interactions against native development servers. Production compilation is a separate check. The extra Void tsc standard libraries are described in compatibility.md. PGlite is only used for Internal Tools middleware. Do not deploy the fixtures.

The browser suite exercises pointer and touch drag, touch alternatives, keyboard focus, persistence, page loading, review cancellation, read-only mode, permissions, revalidation, unknown outcomes, scrolling and the 1,000-record bound. Axe scans the playground main region after the details dialog closes against WCAG 2 A/AA and 2.1 AA tags. It cannot certify accessibility. Snapshots are host-specific under tests/visual. Use the matching macOS ARM64 Chromium build, inspect differences, and refresh intentionally with `pnpm test:browser --update-snapshots -g visual` and the correct KIT and BOARD_URL. Traces remain local on failure.

## Private runner

The workflow targets a trusted ephemeral macOS ARM64 runner labeled makerkit-ui. Provide KIT_SOURCES as an Actions variable pointing to read-only local mirrors named as in tools/pins.json. The Void SaaS local directory differs from its upstream name void-cloudflare-saas-kit. Preserve the Git object format of each source, including the Internal Tools SHA-256 clone. The CLI depends on makerkit/packages/handoff, which gets built in a separate pinned clone. Use an environment with pnpm version management, Git supporting both object formats, package network access and free ports 4520–4523. Vite+ setup caches dependencies. The job has read-only repository permissions and no publishing step. Restrict the runner to trusted main revisions. Missing mirrors, commits, consumer files or tests fail the check.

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
