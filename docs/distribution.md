# Local registry pilot

Run `pnpm registry:build` to stage the catalog fragment, versioned items and hashes in artifacts. Run `pnpm test:consumer` for a fresh Next Supabase install plus the upgrade replay. Generated files and scratch checkouts are ignored. Keep them private.

## Integration boundaries

- The existing plugin source repo contains editable packages. The inspected makerkit-next public/r items use registry:block, registry:file and explicit path, target and UTF-8 content. No matching end-to-end registry publisher was located in the named checkouts. tools/registry.mjs emits that shape directly. The item carries codemodVersion. The installed manifest owns package version, exports, private flag, dependencies and peers. No shadcn dependency resolver or install extension is assumed.
- In the pinned CLI the workspace detector checks Void first and reads the major from root package.json. plugins-model owns id, name, description, variant paths and env vars. isInstalled checks for a named manifest with exports. The CLI adds files and saves bases before running a codemod. Its standalone diff and outdated commands compare fetched source. The bulk update command can replace all files after confirmation.
- MAKERKIT_PLUGINS_REGISTRY_URL affects catalog discovery only, with a one-hour home cache and fallback. The item downloader requests makerkit.dev/r/{variant}/v{major}/kanban.json with username. tools/stage.mjs is a test-only Node preload matching those exact paths to hashed files. It isolates username and catalog caches. Neither customer code nor CLI production transport imports it.
- The local workflow uses the real CLI command, MAKERKIT_CODEMODS_PATH and codemod workflow runner. The pinned CLI references a sibling handoff dist, built from a separate pinned makerkit clone. A test-only tsdown entry exposes the same utilities invoked by MCP. tools/workflow.yaml writes an explicit workspace dependency and runs pnpm install. pnpm add alone produced a fixed version or a catalog indirection at these pins.
- The registry proxy in makerkit-next checks GitHub organization membership using the supplied username. That alone does not establish the requester's identity or individual kit entitlement. Confirm authentication, entitlement and cache isolation before exposing licensed source. No live access was attempted.

## Coordinated adoption after review

1. Apply tools/cli.patch in CLI at the pin, test it, and merge the generated catalog fragment into the bundled defaults and configured remote catalog. Keep the existing definitions. The patch checks capability, supported major, target shape, existing paths and wiring, and writes new files exclusively. It cannot make installation transactional. A failed codemod can leave source files and an incomplete dependency. Inspect the diff before recovery. Do not rerun over partial work.
2. Review the three generated codemods under hosts/plugins-codemods/codemods/{variant}/kanban. Adopt those folders in plugins-codemods and reconcile their version with the registry item. Only the Void workflow needs tools/void.cjs behavior. Verify publishing permissions and version availability independently.
3. Once access and recovery are approved, coordinate the catalog, matching versioned items under makerkit-next/apps/web/public/r, and codemods. Merge directory indexes where used. Do not overwrite an existing catalog. The pilot stages files only. No permanent host changes are required before installation.

## Customer-owned updates

The MCP check utility compares base, local and remote. Equal local and remote is unchanged. A local-only edit is also unchanged. Upstream-only is updated. Both edited is conflict. Missing local with a base is deleted_locally. With no base a divergent local is no_base, and a missing local looks added. Remote omissions are outside this comparison. The apply utility trusts supplied content and advances the base even for skip. Omit unresolved files entirely. Do not auto-apply a two-way comparison.

tools/upgrade.mjs makes a synthetic predecessor by removing the gap guard and lowering its version. tools/decisions.mjs proves stale-gap behavior before and after the reviewed merge. It renames the cache to reproduce the missing-base condition and restores it before writing. No automatic merge algorithm is implied.

Proposed follow-up: commit a small lock file with plugin, variant, kit major, release, artifact SHA-256 and per-target baseline hashes. Store immutable, authenticated release snapshots. Recover missing bases by verified hash and record per-file revisions for deferred merges. Recheck local hashes immediately before applying and refuse drift. Until then preserve the original item in private release storage. The existing cache under node_modules/.cache/makerkit/bases is disposable.
