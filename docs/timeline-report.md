# Activity Timeline verification

## Development candidate

Use the [customer guide](../components/timeline/README.md) for plain, domain-specific and rich integrations, the [design notes](timeline-design.md) for the extraction decisions and the [API report](api/timeline.md) for the public declarations.

Timeline owns presentation and supplies pure reconciliation helpers. The host supplies shadcn components and the application supplies permissions, identity maps, cursors, history and mutations. Internal Tools contributes the record history conventions and the plain text adapter. The Editor discussion contributes the single active Composer, scoped drafts and thread interactions. RichText, mentions, file selection, upload state and attachment rendering stay in Editor. The package adds no editor engine, database schema, query client or transport.

## Preview gallery

Run `pnpm dev --host next-supabase` and open [Deal history](http://localhost:3100/#/timeline/deal%20history). The standalone registry preview is available through `pnpm dev --host next-supabase --component timeline`. Use a separate folder for a different component selection.

| Example                                 | Interaction                                                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [Deal history](timeline/deal.png)       | Expand historical amounts, edit a property, open the pipeline and move the deal.                               |
| [Issue discussion](timeline/issue.png)  | Switch to the 320 px panel, reply, cancel and resume the draft.                                                |
| [Support ticket](timeline/support.png)  | Switch between customer and internal drafts, then confirm the audience on the resulting comment.               |
| [Team activity](timeline/dashboard.png) | Reveal more records and follow a subject link.                                                                 |
| [Internal Tools](timeline/legacy.png)   | Review unverified senders, archive the record and page through plain history.                                  |
| [Playground](timeline/lab.png)          | Simulate failure, unknown delivery, a duplicate live event or a remote edit. Switch records and revoke access. |

## Production JavaScript

Run `node tools/timeline-bundle.mjs` to build minified ES modules and inspect their import graphs. Figures in bytes exclude React, React DOM, host UI and CSS. Gzip totals sum independently compressed chunks. The interactive total includes lazy imports.

| Entry                     | Initial | Initial gzip | All gzip | Lexical modules in graph |
| ------------------------- | ------: | -----------: | -------: | -----------------------: |
| History                   |  13,791 |        5,067 |    5,067 |                        0 |
| Plain discussion          |  14,586 |        5,273 |    5,273 |                        0 |
| Rich display              |  21,570 |        7,785 |    7,785 |                        0 |
| Composer and rich display |  25,860 |       10,246 |  148,961 |                       37 |

No initial graph contains Lexical. The lab pages 10,000 deterministic local events in batches of 500. The native browser measurements below cover the first 500 rows and one subsequent insertion. These timings include Playwright overhead. Browser checks also assert a visible row stays within two pixels of its prior position.

## Checks and limits

The local build, API generation and `pnpm ready` passed with Node 24.24.0 and pnpm 12.21.0. All 123 component tests passed. The existing process ID warning in tools/table-production.mjs remains. Twelve integrated Playwright tests passed against an in-memory Vite build with Next Supabase UI, including keyboard, axe, emulated touch, dark mode, stale writes and request recovery. This local run uses the host UI source and styles without a full application checkout.

The registry produced byte-identical private items across all seven target variants. Each includes a manifest, README and six source files. Pinned TanStack Supabase uses the common Item-based presentation. Six other host manifests allow the enhanced preview. The [export follow-up](https://github.com/makerkit/tanstack-supabase-saas-kit-turbo/pull/23) is separate from the pinned consumer.

Release requires fresh staged installs, production builds, hydration, paired package checks, upgrade replay and matching receipts in the [verification matrix](testing.md). A manifest check alone cannot establish native compatibility. The fixtures simulate application services. Real authorization, persistent receipts, screen reader review and physical device testing remain application or rollout work.

The pinned Next Supabase development host passed all 12 integrated timeline tests. The eight explorer checks passed after renaming the ambiguous Playground link and rerunning the failed navigation test. The separate `pnpm test:consumer --timeline-only` run passed the staged CLI install, guide type checks, production build and standalone browser test.

## Final candidate

The private registry item has SHA-256 `abb7238790952f40c80a44b12b629c4109298b4eb6987cdcce0a1de5225a5711`. After the Internal Tools contrast fix, all seven standalone consumers installed that exact item and passed native production builds and browser checks. The standalone test waits for hydration before activating a category. The Internal Tools theme also passed a focused axe rerun.

Three clean Next Supabase projects added Editor, Editor with Entity Picker, and Editor with Entity Picker and Properties respectively. Each retained a local Timeline export and typechecked its integration. The Properties combination passed on an isolated retry. The Timeline upgrade replay checked the recorded base, local deletion, missing base, conflict resolution and preservation of a local change.

### Native previews

The table shows one Chromium sample per combined development consumer. The screenshot tool times each interaction through the expected DOM result. Production compilation is a separate gate.

| Host                | Pinned revision | First 500 rows | Live insert |
| ------------------- | --------------- | -------------: | ----------: |
| next-supabase       | `09b1aca78862`  |         208 ms |       59 ms |
| next-drizzle        | `3598406a551f`  |         210 ms |       64 ms |
| void-cloudflare     | `4da168216cc4`  |         194 ms |       55 ms |
| void-internal-tools | `eb72a84ff2c4`  |         199 ms |       67 ms |
| tanstack-supabase   | `5399719fb9f0`  |         202 ms |       68 ms |
| tanstack-drizzle    | `63fd26129148`  |         206 ms |       66 ms |
| tanstack-prisma     | `f4b5496f58fb`  |         193 ms |       68 ms |

The first release run exposed early clicks on server-rendered controls, insufficient tab contrast on Internal Tools and outdated screenshots. We synchronized the standalone Timeline and Money Input tests with hydration, used the host muted text color and reviewed the existing compact Table controls and Entity Picker layouts. Snapshot thresholds stayed unchanged. After a repeated Editor paste failure, the browser test now checks that the asynchronous suggestion list opens and closes and that the composer keeps focus.

### Matrix outcome

All 42 consumer jobs passed across the original run and targeted retries. The seven combined suites passed 81 applicable cases each on Next and Void and 65 each on TanStack Start. All twelve Timeline integration cases passed per host. Every host also passed the standalone Timeline case. The installed-source comparison matched all fourteen Timeline installs to the same private item. Editor, Properties and Entity Picker each passed their fourteen source comparisons. All ten upgrade, pairing and independent-install checks completed.

The single `pnpm releasecheck` command exited unsuccessfully after browser timeouts and a canceled dependency install. We reran failed jobs and jobs affected by the revised package through the same verification scripts. Final checks compared receipt revisions, registry hashes and saved installed files. A clean uninterrupted release run, human accessibility review and the separate distribution approvals in [release review](review.md) are still outstanding. Nothing was published.
