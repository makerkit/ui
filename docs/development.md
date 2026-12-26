# Host development

1. Use Node 24 and pnpm 12.21.0. Run `pnpm install --frozen-lockfile`. Each host's pnpm pin takes over inside its checkout. Keep automatic pnpm version switching enabled.
2. Place the repositories listed in tools/pins.json side by side or set KIT_SOURCES to the absolute directory containing them. The keys are host flags and the array values give directory and Git revision. Only your chosen kit is needed for development.
3. Run `pnpm dev --host next-supabase` or substitute next-drizzle, void-cloudflare or void-internal-tools. Use localhost at /kanban on port 3100 for Next or 5173 for Void. Set PORT to override. Use localhost for Next because binding the dev server to the numeric address caused a locale rewrite loop.
4. Switch by stopping the process and rerunning with a new host. `pnpm host --host void-cloudflare` refreshes types without starting a server. Restart the TS language service if it retained old paths.

tools/host.mjs clones committed Git objects without hard links and checks out a detached pin. It adds the editable package and synthetic screen inside the disposable clone. No sibling working tree data is copied. Void SaaS gets a generated local auth secret and both Void runtimes optimize the drag dependency with React. Internal Tools starts its own in-memory PGlite and runs the host's migrations for normal staff middleware. No production services are needed.

The authoring-only pnpm hook omits the unresolved local UI workspace edge. Node resolves the active web manifest's public button export and writes tsconfig.host.json. The actual consumer retains workspace:* and uses its own TS config. The test transform explicitly compiles JSX because Next preserves it for the framework compiler. Unit rendering inlines Base UI into the test renderer to avoid crossing React instances. Editing source or previews updates only the changed file. Restart after manifest or config changes. A standalone Vite page would omit route compilation and Worker startup, so this pilot uses the native servers.

## Troubleshooting

If a pin is missing, fetch that commit in the source mirror. If a checkout is stale, stop its server, move the generated host directory aside and prepare again. Never store work there. Generated consumers accumulate under hosts and can be removed after review. Allow several GB of scratch space per run. Clean installs need registry and font network access. A local React hook failure on Void warrants checking both optimizer lists and restarting the disposable server with a clean Vite cache. Inspect the actual export if editor resolution fails. No fake declarations are needed.
