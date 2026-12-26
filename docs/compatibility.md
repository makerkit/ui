# Compatibility contract

The selected host must expose @kit/ui/button and support Button type, ref, ghost, outline, sm, icon-sm, className, click, pointer and ARIA attributes. The host owns Base UI behavior, focus, fonts, density, borders and color variables. Badge and DropdownMenu are available across the inspected sources. Kanban needs neither. Its native dialog and selects avoid coupling position selection to menu composition. base-mira ships a smaller default control and radius than base-nova.

All inspected kits list apps/* and supply React and React DOM from the app catalog. The plugin uses catalog dev dependencies and React 19 peers. This also satisfies Next's manypkg postinstall. Do not link the central component directory. Each install verifies React and React DOM resolved by the web app, component and dnd-kit point to identical files.

| Host                 | Source revision                                                  | Evidence                                                     |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Next Supabase        | 09b1aca78862217e8c7e603d42aaf3c5256446e3                         | App Router, base-nova, v4 candidate                          |
| Void Cloudflare SaaS | 4da168216cc449cd2ad5f0b360d149932a50c19b                         | Vite+ Worker, base-mira, v1 candidate                        |
| Void Internal Tools  | eb72a84ff2c4a801cbc68a60e73070548ef513f4ba4ddb2b3f1147ec38206ef4 | Same v1 item, independent PGlite identity, base-mira         |
| Next Drizzle         | 3598406a551fb61ca77fcf6717cf93a8c33437d5                         | App Router, base-nova, v2 candidate                          |
| Next Prisma          | bef2f476059d48699fbc8699ceab3b3b45324689                         | Source only. No dedicated Prisma generation or build fixture |
| TanStack Supabase    | 5399719fb9f0d3542cd1d24e23023c61812a8ef6                         | Source only. No Start route fixture                          |
| TanStack Drizzle     | b3ac128e22008c6ab675a8721ce5a2c5796c9c70                         | Source only. No Start route fixture                          |
| TanStack Prisma      | c597fa85e84dd65c6bf59b871b6613383b49e894                         | Source only. No Start or Prisma generation fixture           |

The latter four were discovery targets only and have no candidate catalog entries. Their public exports and broad workspace glob match the other Turbo kits. Start uses Vite and src/styles.css rather than a Next locale layout. See [verification](report.md) for measured results.

Native Void type checking uses the root Vite+ configuration. An extra standalone web tsc requires --lib ESNext,DOM,DOM.Iterable at these pins. The default ES2022 declarations reject existing Map.groupBy and Intl decimal string formatting, plus Promise.withResolvers and toSorted in SaaS. No checked-out tsconfig is patched.

Both Void apps need @kit/kanban > @dnd-kit/core in the Vite optimizer shared by client and void_worker. A cold SaaS request previously failed in useShared after mid-request optimization. The local workflow updates compilerRuntime or clientDeps according to the actual host file. Keep the Internal Tools Access middleware intact.
