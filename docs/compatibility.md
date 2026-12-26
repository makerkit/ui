# Compatibility contract

The selected host must expose @kit/ui/button and support Button type, ref, ghost, outline, sm, icon-sm, className, click, pointer and ARIA attributes. The host owns Base UI behavior, focus, fonts, density, borders and color variables. Badge and DropdownMenu are available across the inspected sources. Kanban needs neither. The move form uses the host’s public `@kit/ui/dialog` and `@kit/ui/select` components. DialogContent must accept initialFocus, finalFocus and showCloseButton. SelectContent must support alignItemWithTrigger. The host supplies the portal, keyboard navigation and theme. base-mira ships a smaller default control and radius than base-nova.

All inspected kits list apps/* and supply React and React DOM from the app catalog. The plugin uses catalog dev dependencies and React 19 peers. This also satisfies Next's manypkg postinstall. Do not link the central component directory. Each install verifies React and React DOM resolved by the web app, component and dnd-kit point to identical files.

| Host                 | Source revision                                                  | Evidence                                                     |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Next Supabase        | 09b1aca78862217e8c7e603d42aaf3c5256446e3                         | App Router, base-nova, v4 candidate                          |
| Void Cloudflare SaaS | 4da168216cc449cd2ad5f0b360d149932a50c19b                         | Vite+ Worker, base-mira, v1 candidate                        |
| Void Internal Tools  | eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4 | Same v1 item, independent PGlite identity, base-mira         |
| Next Drizzle         | 3598406a551fb61ca77fcf6717cf93a8c33437d5                         | App Router, base-nova, v2 candidate                          |
| Next Prisma          | bef2f476059d48699fbc8699ceab3b3b45324689                         | Source only. No dedicated Prisma generation or build fixture |
| TanStack Supabase    | 5399719fb9f0d3542cd1d24e23023c61812a8ef6                         | TanStack Start, v1, Vite and Nitro                           |
| TanStack Drizzle     | 63fd261291484fc0d12a58dd29027d701282afdc                         | TanStack Start, v1, Vite and Nitro                           |
| TanStack Prisma      | f4b5496f58fb982c4a7bb115aa2162dc27870601                         | TanStack Start, v1, Vite and Nitro                           |

Next Prisma remains a source-only discovery target. The three TanStack hosts use the Start file router and `apps/web/src/styles.css`. The CLI checks that stylesheet for workspace sources. See [verification](report.md) for measured results.

Native Void type checking uses the root Vite+ configuration. An extra standalone web tsc requires --lib ESNext,DOM,DOM.Iterable at these pins. The default ES2022 declarations reject existing Map.groupBy and Intl decimal string formatting, plus Promise.withResolvers and toSorted in SaaS. No checked-out tsconfig is patched.

Both Void apps need @kit/kanban > @dnd-kit/core in the Vite optimizer shared by client and void_worker. A cold SaaS request previously failed in useShared after mid-request optimization. The local workflow updates compilerRuntime or clientDeps according to the actual host file. Keep the Internal Tools Access middleware intact.

## Filters

Filters uses the public Button, Select, Calendar, Dialog, DropdownMenu and Input exports and React 19. The model entry can run on the server without a UI import. All seven pinned consumer targets support Filters with Kanban. Both Next and both Void targets also include Data Table. The three Start previews use Projects as the landing example. See [Filters evidence](filters-report.md) for the scope of each check.

## Editor

The seven [pinned variants](../tools/pins.json) target React 19 and Lexical 0.54.0. Internal Tools already ships that Lexical version. Verify the resolved engine and React identities on install. Both Void variants optimize the nested imports. TanStack Supabase lacks Attachment, so the default tray uses Item and Progress. [Optional integrations](editor-forms.md) show how to supply the host Attachment component when available. See [Editor evidence](editor-report.md) for the actual scope of verification.
