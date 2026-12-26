# Editor verification

The private candidate installs as editable source in `packages/editor`. See the [design notes](editor-design.md), [consumer guide](../components/editor/README.md), [optional integrations](editor-forms.md) and [declarations](api/editor.md). The pinned kit revisions live in [pins.json](../tools/pins.json). No public install, upload or release is part of this rehearsal.

## Preview gallery

Run `pnpm dev` and open [Deal activity in the shared component explorer](http://localhost:3100/#/editor/deal%20activity). Search for `@kit/editor` to see all seven stories. Select [Launch notes](http://localhost:3100/#/editor/launch%20notes) for the independent example. The header opens the current story in isolation. Use the shared sidebar to switch workflows. These are actual local Chromium captures. All six were inspected on each of the two hosts below. Requests, eligibility and uploads use local fixtures.

| Flow                                                              | Next Supabase                                  | Void Cloudflare                                  | Interaction                                                                |
| ----------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------- |
| [CRM](http://localhost:3100/#/editor/deal%20activity)             | [Deal](editor/next-supabase/deal.png)          | [Deal](editor/void-cloudflare/deal.png)          | Edit a property, mention one of two people named Sarah Chen and reply.     |
| [Project](http://localhost:3100/#/editor/issue)                   | [Issue](editor/next-supabase/project.png)      | [Issue](editor/void-cloudflare/project.png)      | Select a range, use the checklist, open the sidebar or reference an issue. |
| [Support](http://localhost:3100/#/editor/support)                 | [Reply](editor/next-supabase/support.png)      | [Reply](editor/void-cloudflare/support.png)      | Switch drafts, attach a file and retry a rejected reply.                   |
| [Knowledge base](http://localhost:3100/#/editor/knowledge%20base) | [Document](editor/next-supabase/document.png)  | [Document](editor/void-cloudflare/document.png)  | Compare preview, Markdown and HTML before applying edits.                  |
| [AI prompt](http://localhost:3100/#/editor/ai%20prompt)           | [Mobile dark](editor/next-supabase/prompt.png) | [Mobile dark](editor/void-cloudflare/prompt.png) | Attach context and use Enter to submit locally.                            |
| [Playground](http://localhost:3100/#/editor/playground)           | [States](editor/next-supabase/playground.png)  | [States](editor/void-cloudflare/playground.png)  | Switch presets, test record changes and compare serializations.            |

## Loading measurements

Run `node tools/editor-bundle.mjs` after installing dependencies. The script builds production ESM entries with Vite+, targets ES2023 and sums distinct minified chunks, compressing each separately. It externalizes host React, React DOM and UI components. The initial column includes static imports. Mounted adds the interactive runtime and its static dependencies. The last column adds every dynamic chunk in that build. All sizes are bytes, excluding CSS, framework and network overhead. Do not add rows together. Independent builds can contain the same dependencies.

| Entry             | Initial gzip | Mounted gzip | All gzip | Mounted uncompressed |
| ----------------- | -----------: | -----------: | -------: | -------------------: |
| RichText          |        2,800 |        2,800 |    2,800 |                7,033 |
| Composer          |        1,540 |      133,979 |  142,671 |              412,239 |
| Compact           |        1,544 |      133,983 |  142,675 |              412,245 |
| Document          |        1,544 |      133,983 |  142,675 |              412,245 |
| Source entry      |      116,219 |      116,219 |  116,219 |              349,737 |
| Extension exports |       87,590 |       87,590 |   87,590 |              277,540 |

The first local measurement before the final validation and asset handling changes was 2,642 bytes gzip for RichText, 1,539 for the Composer entry and 133,647 mounted. This compares two development revisions of the same package. The generated graph excludes Lexical, icons and the HTML parser from RichText. It contains no table, Shiki or Prism modules. The file controls, image controls and suggestions add 2,332, 1,146 and 5,214 bytes gzip respectively when enabled. Compact and Document use the same runtime entry. Composer also shares its underlying formatting and Markdown code, including code node definitions. The optional code extension activates only with codeBlocks. Mount on demand if the editor is behind an Edit button. Import source mode from a lazy application route when needed.

## Installation and review

`pnpm registry:build editor` reproduced the full registry item. The same 27 files are staged for seven variants. The candidate SHA-256 is `e4e94cbe77cf80ac20990c07d4abd22f065dc750d4c05d83845e510e8d2eac02`. Each consumer must resolve a single Lexical engine across the direct packages and the host React peers. Internal Tools must also resolve the same engine and React composer context from its existing UI. The staged CLI upgrade from a synthetic previous release exercised an overlapping change, a separate local customization, a local deletion and missing merge history. Only reviewed changes were applied. The resulting Next web typecheck passed.

The consumer harness compiles installed examples and optional form examples when the corresponding dependencies are exposed. It checks the production build and launches the browser against a disposable host. Start additionally serves the built route. Use `node tools/entity-evidence.mjs --editor HOST...` to compare installed bytes, revisions and hashes for independent and combined receipts after a complete run.

## Verification scope

Repository checks and the browser suite exercise content integrity, failed writes, changing scope, action menus, file lifecycle, native reset, keyboard composition events and emulated touch. Axe checks the field. Physical touch, native IME candidate windows, screen readers, live storage authorization and production network behavior need separate review. A successful isolated install alone cannot certify a combined kit. Distribution requires the full current matrix and the separate checks in [release review](review.md).

## Checked candidate

The seven independent installs below matched the catalog and individual registry item byte for byte, including all 27 installed files. Each passed dependency resolution, type checks, production compilation and three independent Chromium cases. These cover formatting and submit, recipients and draft races, and touch plus automated accessibility. Combined-only cases are deliberately excluded from the minimal fixture. Start additionally ran a browser case against the production server.

| Kit                 | Revision   | Independent result                                                          |
| ------------------- | ---------- | --------------------------------------------------------------------------- |
| Next Supabase       | 09b1aca788 | Passed                                                                      |
| Next Drizzle        | 3598406a55 | Passed                                                                      |
| Void Cloudflare     | 4da168216c | Passed                                                                      |
| Void Internal Tools | eb72a84ff2 | Passed on a fresh run with the cold route checked first                     |
| TanStack Supabase   | 5399719fb9 | Passed after representing the recursive document as a serialized form field |
| TanStack Drizzle    | 63fd261291 | Passed                                                                      |
| TanStack Prisma     | f4b5496f58 | Passed                                                                      |

## Shared stories

Each of the seven hosts also passed the focused shared-explorer rehearsal. All 98 Editor cases passed, 14 per host. The 27 Editor files matched the same item in all 14 independent and shared checkouts. These checks install Kanban fixtures, Entity Picker, Properties, Filters and Data Table where supported. They type-check and exercise the shared development app. They exclude unrelated catalog families. Production compilation is verified in the independent runs above.

The shared Next explorer passed 22 checks including 14 Editor cases, deep-link navigation, the editor link shortcut and a pending deal save racing a newer record revision. The separate explorer on port 3146 also passed the focused deal and navigation checks. The Void Cloudflare development host passed the same 14 Editor cases across two runs. The gallery was captured in the shared explorer. The final pnpm ready run passed 111 tests, including 27 Editor cases, after the workspace formatting settled and API reports were regenerated. The staged CLI passed 148 tests. A pre-existing warning about a possibly undefined process ID remains in the table production harness. The Void development servers logged an aborted CSS collection request on cold navigation. Check production styling and the existing Internal Tools record workflows manually before deployment.

## Remaining release gates

The broader Next browser run passed 92 cases with two visual differences in the Filters and Data Table deals views. These differences reproduced on the shared app. The editable cells changed padding during concurrent Data Table development. The original snapshots and thresholds are intact. The first Next consumer run also hit a cold Filters request and the combined fixture lacked an updated Properties readiness marker. The fresh Filters install passed. The combined Next Supabase production build and all 14 Editor checks passed. Its two remaining failures were the same visual comparisons.

The full release run ended with 13 failing jobs out of 35. It encountered concurrent changes to Entity Picker source, the Data Table guide and the Money Input catalog and codemod. Other failures included Entity Picker snapshots and Money Input browser cases. The original Internal Tools timeout and recursive form example failure remain recorded in that run, despite the clean individual repeats. A passing full matrix is still required before distribution.
