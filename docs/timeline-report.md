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

No initial graph contains Lexical. The lab pages 10,000 deterministic local events in batches of 500. A Chromium sample took 87 ms to show the first 500 and 62 ms to show a live insertion. These timings include Playwright overhead. Browser checks also assert a visible row stays within two pixels of its prior position.

## Checks and limits

The local build, API generation and `pnpm ready` passed with Node 24.24.0 and pnpm 12.21.0. All 123 component tests passed. The existing process ID warning in tools/table-production.mjs remains. Twelve integrated Playwright tests passed against an in-memory Vite build with Next Supabase UI, including keyboard, axe, emulated touch, dark mode, stale writes and request recovery. This local run uses the host UI source and styles without a full application checkout.

The registry produced byte-identical private items across all seven target variants. Each includes a manifest, README and six source files. Pinned TanStack Supabase uses the common Item-based presentation. Six other host manifests allow the enhanced preview. The [export follow-up](https://github.com/makerkit/tanstack-supabase-saas-kit-turbo/pull/23) is separate from the pinned consumer.

Release requires fresh staged installs, production builds, hydration, paired package checks, upgrade replay and matching receipts in the [verification matrix](testing.md). A manifest check alone cannot establish native compatibility. The fixtures simulate application services. Real authorization, persistent receipts, screen reader review and physical device testing remain application or rollout work.

The pinned Next Supabase development host passed all 12 integrated timeline tests. The eight explorer checks passed after renaming the ambiguous Playground link and rerunning the failed navigation test. The separate `pnpm test:consumer --timeline-only` run passed the staged CLI install, guide type checks, production build and standalone browser test.

## Final candidate

The private registry item has SHA-256 `abb7238790952f40c80a44b12b629c4109298b4eb6987cdcce0a1de5225a5711`. After the Internal Tools contrast fix, all seven standalone consumers installed that exact item and passed native production builds and browser checks. The standalone test waits for hydration before activating a category. The Internal Tools theme also passed a focused axe rerun.

Three clean Next Supabase projects added Editor, Editor with Entity Picker, and Editor with Entity Picker and Properties respectively. Each retained a local Timeline export and typechecked its integration. The Properties combination passed on an isolated retry. The Timeline upgrade replay checked the recorded base, local deletion, missing base, conflict resolution and preservation of a local change.
