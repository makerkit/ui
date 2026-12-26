# MakerKit UI · Kanban pilot

Local private source repository at /Users/giancarlo/Code/makerkit-ui. No remote, registry upload, deployment or public npm release. This review covers the staged candidate only.

## Try it

```sh
pnpm install --frozen-lockfile
pnpm dev --host next-supabase
```

Open [Next](http://localhost:3100/kanban). Stop it and run `pnpm dev --host void-cloudflare` for [Void](http://localhost:5173/kanban). The picker includes three applications and deterministic stress and failure scenarios. Customer installation is pending coordinated registry changes.

[Sales pipeline](../tests/visual/next-supabase/Pipeline.png) · [Project delivery](../tests/visual/void-cloudflare/Delivery.png) · [Recruiting](../tests/visual/void-internal-tools/Recruiting.png) · [Mobile dark](../tests/visual/next-drizzle/mobile-dark.png)

[Live drag preview](drag-live.png) shows Fjord Labs moving into Qualified. The other cards slide aside, the dashed slot matches the dragged card and both stage totals reflect the preview. Drop to submit or press Escape to cancel. In a separate Chromium check, the displaced card had one running slide animation with normal motion and zero with reduced motion.

[Start with Supabase](../tests/visual/tanstack-supabase/Pipeline.png) · [Start with Drizzle](../tests/visual/tanstack-drizzle/Delivery.png) · [Start with Prisma](../tests/visual/tanstack-prisma/Recruiting.png)

## What ships

The canonical package and its tests live in components/kanban. The three example apps share previews/kanban. The host adapters, registry generator and consumer checks live in tools. Browser tests and 28 Kanban reference images live in tests. The hosts and artifacts directories are disposable and ignored by Git.

One client entry, controlled ordered columns, dnd-kit core pointer sensors and auto-scroll, a keyboard and touch move dialog, independent pages, custom content, app-provided labels and review, serialized optimistic moves and rollback over fresh state. The host owns shadcn and React. The board imports Button, Select and Dialog from the host. No host aliases, playground, framework routes or fixtures ship.

```tsx
import { KanbanBoard } from "@kit/kanban";

<KanbanBoard
  columns={stages}
  getId={(deal) => deal.id}
  getLabel={(deal) => deal.company}
  renderCard={(deal) => <DealCard deal={deal} />}
  canMove={(deal, to) => allowed(deal, to)}
  beforeMove={reviewDeal}
  onMove={saveAndReconcile}
/>;
```

See [runnable examples and persistence rules](../components/kanban/README.md), [public types](api/kanban.md) and [design decisions](architecture.md). The app receives requestId, id, from, to, afterId and beforeId with the current item. It reconciles its authoritative snapshot before returning accepted, rejected or unknown. No backend, tenant checks or authentication ship in the board.

## Registry evidence

Version 0.1.0. Each item contains the same eight files with SHA-256 `6e442ea606a8274b62515ce5f29bb6b4926f0718676105f0857fd4288461054f` for the complete JSON. Paths are relative to this repository.

| Consumer                  | Staged item                                  | Host revision                                                    |
| ------------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Next Supabase             | artifacts/r/next-supabase/v4/kanban.json     | 09b1aca78862217e8c7e603d42aaf3c5256446e3                         |
| Cloudflare SaaS           | artifacts/r/void-cloudflare/v1/kanban.json   | 4da168216cc449cd2ad5f0b360d149932a50c19b                         |
| Cloudflare Internal Tools | artifacts/r/internal-tools/v1/kanban.json    | eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4 |
| Next Drizzle              | artifacts/r/next-drizzle/v2/kanban.json      | 3598406a551fb61ca77fcf6717cf93a8c33437d5                         |
| TanStack Supabase         | artifacts/r/tanstack-supabase/v1/kanban.json | 5399719fb9f0d3542cd1d24e23023c61812a8ef6                         |
| TanStack Drizzle          | artifacts/r/tanstack-drizzle/v1/kanban.json  | 63fd261291484fc0d12a58dd29027d701282afdc                         |
| TanStack Prisma           | artifacts/r/tanstack-prisma/v1/kanban.json   | f4b5496f58fb982c4a7bb115aa2162dc27870601                         |

CLI 2.2.1 at `ca3f530dc28df4e60a9f715c086ac04e5d89a30b` contains the loader and all seven Kanban definitions. See the [workspace package contract](distribution.md#workspace-packages).

The isolated CLI uses the actual plugins add command, test-local download transport and actual workflow runner. Registry item content, public imports, workspace wiring, original manifest fields and React and React DOM identities were verified before app fixtures. The app-specific card marker was then asserted in Chromium. Direct development sync was separate. Initial HMR tests preserved a window sentinel on both primary hosts after limiting writes to changed files.

The A/B replay installed a synthetic 0.0.9 predecessor with SHA-256 `f5fb69e6f087aabdc824c48841fff8baca0557650bc9bfcd1b9093297ca10198`. The modified app call-to-action, local shadow customization and a customer comment survived. A missing README stayed deleted. The real check utility reported five unchanged, one updated, one conflict and one locally deleted file. Without cached bases, the same tree yielded four unchanged, three no-base and one added file. After restoration and explicit resolution, the apply utility wrote only the manifest and merged model. The installed model preserved a concurrent insertion in B where A incorrectly projected over the changed gap. Tests also cover repeat install, partial install and missing Button, Select or Dialog exports.

## Local verification

The pinned CLI passed type checking and 148 tests. Kanban passed its seven model and rendering tests. The registry build and the upgrade replay passed. Each of the three TanStack hosts additionally passed a production check for SSR, hydration, an anchored move and recruiter filtering. The Chromium column counts development checks only.

| Consumer            | CLI install | Type checks               | Production build      | Chromium |
| ------------------- | ----------- | ------------------------- | --------------------- | -------- |
| Next Supabase       | Passed      | Passed                    | Next passed           | 13/13    |
| Next Drizzle        | Passed      | Passed                    | Next passed           | 13/13    |
| Void Internal Tools | Passed      | Passed with Void settings | Vite+ passed          | 13/13    |
| Void SaaS           | Passed      | Passed with Void settings | Vite+ passed          | 13/13    |
| TanStack Supabase   | Passed      | Passed                    | Vite and Nitro passed | 13/13    |
| TanStack Drizzle    | Passed      | Passed                    | Vite and Nitro passed | 13/13    |
| TanStack Prisma     | Passed      | Passed                    | Vite and Nitro passed | 13/13    |

These results span runs. The combined compatibility run encountered an in-progress Data Table preview in Next Drizzle and Internal Tools. Both passed clean Kanban-only reruns with the same staged item. The workspace-wide readiness check encountered formatting issues and a missing Data Table declaration during concurrent development. No combined release pass is claimed.

TanStack used `pnpm generate-routes`, `pnpm typecheck` and `pnpm run build` in the web app, plus `pnpm --filter @kit/database prisma:generate` for Prisma. The production check used a synthetic HTTPS site URL. No live credentials or database migrations were needed.

Next used `pnpm typecheck` and `pnpm exec next build`. Void used `pnpm exec vp check --no-fmt --no-lint` at the root, then `pnpm exec tsc --noEmit --lib ESNext,DOM,DOM.Iterable` and `pnpm exec vp build` in the web app. See [existing ES2022 declaration errors](compatibility.md). Each consumer ran `pnpm test:browser` on its development server. The [test cases](../tests/board.spec.ts) include touch, keyboard, focus, axe, screenshots, stale state, errors, paging and drag scrolling. A separate [performance run](testing.md) mounted 120 cards from 1,000 records.

## Scope and follow-up

See [test procedures and measured performance](testing.md) and [all eight targets](compatibility.md). Next Prisma had source inspection only. CI is configured for a private runner and has not run remotely. The playground simulates server responses and persists fixtures in localStorage. No live CRM mutation, screen-reader session, physical device, Firefox or WebKit is implied.

Before adding a component, resolve [distribution and recovery](distribution.md). Review the seven generated Kanban codemods. Authenticate the licensed requester, verify kit entitlement and make original artifacts recoverable. The current check/apply replay uses an explicit review decision with the underlying MCP utilities, without a live MCP conversation. A lost base is unsafe for unattended updates. The generic CLI bulk update can replace edits. Keep this private until those release decisions are made.
