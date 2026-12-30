# Host development

1. Use Node 24 and pnpm 12.21.0. Run `pnpm install --frozen-lockfile`. Each host's pnpm pin takes over inside its checkout. Keep automatic pnpm version switching enabled.
2. Place the repositories listed in tools/pins.json side by side or set KIT_SOURCES to the absolute directory containing them. The keys are host flags and the array values give directory and Git revision. Only your chosen kit is needed for development.
3. Run `pnpm dev --host next-supabase` or substitute next-drizzle, void-cloudflare or void-internal-tools. Use localhost at /kanban on port 3100 for Next or 5173 for Void. Set PORT to override. Use localhost for Next because binding the dev server to the numeric address caused a locale rewrite loop.
4. Switch by stopping the process and rerunning with a new host. `pnpm host --host void-cloudflare` refreshes types without starting a server. Restart the TS language service if it retained old paths.

tools/host.mjs clones committed Git objects without hard links and checks out a detached pin. It adds the editable package and synthetic screen inside the disposable clone. No sibling working tree data is copied. Void SaaS gets a generated local auth secret and both Void runtimes optimize the drag dependency with React. Internal Tools starts its own in-memory PGlite and runs the host's migrations for normal staff middleware. No production services are needed.

The authoring-only pnpm hook omits the unresolved local UI workspace edge. Node resolves the active web manifest's public Button, Select and Dialog exports and writes tsconfig.host.json. The actual consumer retains workspace:* and uses its own TS config. The test transform explicitly compiles JSX because Next preserves it for the framework compiler. Unit rendering inlines Base UI into the test renderer to avoid crossing React instances. Editing source or previews updates only the changed file. Restart after manifest or config changes. The explorer runs on each kit’s development server to exercise route compilation and Worker startup.

## TanStack Start

Use `pnpm dev --host tanstack-supabase --component kanban`, `tanstack-drizzle` or `tanstack-prisma` on port 5173. The adapter mounts an unauthenticated fixture in `apps/web/src/routes/kanban.tsx`, copies the example into `src/components` and runs `pnpm generate-routes` in the isolated app. It preserves the root providers and the existing auth guards. The Drizzle and Prisma fixtures use the checked-in environment template and a random local auth secret. Prisma also runs `pnpm --filter @kit/database prisma:generate`. No migrations run. Only the component source ships in the registry.

## Troubleshooting

If a pin is missing, fetch that commit in the source mirror. If a checkout is stale, stop its server, move the generated host directory aside and prepare again. Never store work there. Generated consumers accumulate under hosts and can be removed after review. Allow several GB of scratch space per run. Clean installs need registry and font network access. A local React hook failure on Void warrants checking both optimizer lists and restarting the disposable server with a clean Vite cache. Inspect the actual export if editor resolution fails. No fake declarations are needed.

## Filter previews

Use the full host for the pipeline and server directory. The adapter mounts a synthetic GET route at `/api/filter-demo` only alongside the table. The standalone path copies just the company directory with its local view adapter. Start mounts the project, directory and scenario examples.

Run `pnpm host --host next-supabase` after a clean checkout or a host change. For Calendar the development mapping uses declarations generated from the selected UI package to isolate that package's compiler options. Vite resolves the actual public entry at runtime. The editor mappings and generated UI declarations stay in the development workspace.

## Record a release

Run `pnpm exec changeset` for customer-visible changes. Select the affected packages and describe any migration steps. Use an empty changeset for site-only updates.

For a release, review `pnpm exec changeset status`, then summarize the pending notes in [CHANGELOG.md](../CHANGELOG.md) before running `pnpm exec changeset version`. Changesets consumes the pending files and updates the affected private package versions. Keep the catalog version in the root `package.json` and the newest level-two changelog heading in sync. The site renders that file at `/changelog`. Use absolute `https://ui.makerkit.dev` links so the same notes work on GitHub.

Run `pnpm ready`, `pnpm check:targets` and the [site checks](../site/README.md#verify-and-serve). The site build generates and checks both [public MIT formats](../site/README.md#component-registries). Keep licensed kit checkouts and private fixtures out of the release. Verify clean consumer installs separately.
