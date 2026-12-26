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

## What ships

The canonical package and its tests live in components/kanban. The three example apps share previews/kanban. The host adapters, registry generator and consumer checks live in tools. Browser tests and 16 reference images live in tests. The hosts and artifacts directories are disposable and ignored by Git.

One client entry, controlled ordered columns, dnd-kit core pointer sensors and auto-scroll, a keyboard and touch move dialog, independent pages, custom content, app-provided labels and review, serialized optimistic moves and rollback over fresh state. The host owns shadcn and React. Only Button is imported. No host aliases, playground, framework routes or fixtures ship.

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

Version 0.1.0. Each item contains the same eight files with SHA-256 `aff12fa0f22a438aa898433182874dcb412804e6d62403ec3ff48548f1d54c02` for the complete JSON. Paths are relative to this repository.

| Consumer                  | Staged item                                | Host revision                                                    |
| ------------------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Next Supabase             | artifacts/r/next-supabase/v4/kanban.json   | 09b1aca78862217e8c7e603d42aaf3c5256446e3                         |
| Cloudflare SaaS           | artifacts/r/void-cloudflare/v1/kanban.json | 4da168216cc449cd2ad5f0b360d149932a50c19b                         |
| Cloudflare Internal Tools | artifacts/r/void-cloudflare/v1/kanban.json | eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4 |
| Next Drizzle              | artifacts/r/next-drizzle/v2/kanban.json    | 3598406a551fb61ca77fcf6717cf93a8c33437d5                         |

The isolated CLI uses the actual plugins add command, test-local download transport and actual workflow runner. Registry item content, public imports, workspace wiring, original manifest fields and React and React DOM identities were verified before app fixtures. The app-specific card marker was then asserted in Chromium. Direct development sync was separate. Initial HMR tests preserved a window sentinel on both primary hosts after limiting writes to changed files.

The A/B replay installed a synthetic 0.0.9 predecessor with SHA-256 `8d7c547a31d1be8390db8c3e2be90967daf78f9f04038be0619bd14a79b60859`. The modified app call-to-action, local shadow customization and a customer comment survived. A missing README stayed deleted. The real check utility reported five unchanged, one updated, one conflict and one locally deleted file. Without cached bases, the same tree yielded four unchanged, three no-base and one added file. After restoration and explicit resolution, the apply utility wrote only the manifest and merged model. The installed model preserved a concurrent insertion in B where A incorrectly projected over the changed gap. Tests also cover repeat install, partial install and missing Button export.

## Local verification

The frozen install and `pnpm ready` passed, including declaration emit, registry generation, Vite+ checks, TypeScript, seven model and rendering tests and the API comparison. The isolated CLI passed type checking and 127 tests. The upgrade replay passed.

| Consumer            | CLI install | Type checks               | Production build | Chromium |
| ------------------- | ----------- | ------------------------- | ---------------- | -------- |
| Next Supabase       | Passed      | Passed                    | Next passed      | 12/12    |
| Next Drizzle        | Passed      | Passed                    | Next passed      | 12/12    |
| Void Internal Tools | Passed      | Passed with Void settings | Vite+ passed     | 12/12    |
| Void SaaS           | Passed      | Passed with Void settings | Vite+ passed     | 12/12    |

The final combined `pnpm releasecheck` passed locally with 48 browser test passes. An earlier run reached Void SaaS before its server was listening. The runner now waits for a listening port and fails explicitly after four minutes. Local Playwright output is isolated from concurrent kit runs.

Next used `pnpm typecheck` and `pnpm exec next build`. Void used `pnpm exec vp check --no-fmt --no-lint` at the root, then `pnpm exec tsc --noEmit --lib ESNext,DOM,DOM.Iterable` and `pnpm exec vp build` in the web app. See [existing ES2022 declaration errors](compatibility.md). Each consumer ran `pnpm test:browser` on its development server. The [test cases](../tests/board.spec.ts) include touch, keyboard, focus, axe, screenshots, stale state, errors, paging and drag scrolling. A separate [performance run](testing.md) mounted 120 cards from 1,000 records.

## Scope and follow-up

See [test procedures and measured performance](testing.md) and [all eight targets](compatibility.md). Next Prisma and the three TanStack Start kits had source inspection only. CI is configured for a private runner and has not run remotely. The playground simulates server responses and persists fixtures in localStorage. No live CRM mutation, screen-reader session, physical device, Firefox or WebKit is implied.

Before adding a component, resolve [distribution and recovery](distribution.md). Review the CLI patch and three generated codemods. Authenticate the licensed requester, verify kit entitlement and make original artifacts recoverable. The current check/apply replay uses an explicit review decision with the underlying MCP utilities, without a live MCP conversation. A lost base is unsafe for unattended updates. The generic CLI bulk update can replace edits. Keep this private until those release decisions are made.
