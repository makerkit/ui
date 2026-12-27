# Local registry pilot

Run `pnpm registry:build` to stage the catalog fragment, versioned items and hashes in artifacts. Run `pnpm test:consumer` for a fresh Next Supabase install plus the upgrade replay. Generated files and scratch checkouts are ignored. Keep them private.

## Integration boundaries

- The existing plugin source repo contains editable packages. The inspected makerkit-next public/r items use registry:block, registry:file and explicit path, target and UTF-8 content. No matching end-to-end registry publisher was located in the named checkouts. tools/registry.mjs emits that shape directly. The item carries codemodVersion. The installed manifest owns package version, exports, private flag, dependencies and peers. No shadcn dependency resolver or install extension is assumed.
- In the pinned CLI the workspace detector checks Void first and reads the major from root package.json. plugins-model owns id, name, description, variant paths and env vars. isInstalled checks for a named manifest with exports. The CLI adds files and saves bases before running a codemod. Its standalone diff and outdated commands compare fetched source. The bulk update command can replace all files after confirmation.
- MAKERKIT_PLUGINS_REGISTRY_URL affects catalog discovery only, with a one-hour home cache and fallback. The item downloader requests makerkit.dev/r/{variant}/v{major}/kanban.json with username. tools/stage.mjs is a test-only Node preload matching those exact paths to hashed files. It isolates username and catalog caches. Neither customer code nor CLI production transport imports it.
- The local workflow uses the real CLI command, MAKERKIT_CODEMODS_PATH and codemod workflow runner. The pinned CLI references a sibling handoff dist, built from a separate pinned makerkit clone. A test-only tsdown entry exposes the same utilities invoked by MCP. tools/workflow.yaml writes an explicit workspace dependency and runs pnpm install. pnpm add alone produced a fixed version or a catalog indirection at these pins.
- The registry proxy in makerkit-next checks GitHub organization membership using the supplied username. That alone does not establish the requester's identity or individual kit entitlement. Confirm authentication, entitlement and cache isolation before exposing licensed source. No live access was attempted.

## Workspace packages

The bundled or remote catalog maps a plugin ID to its supported variants and package path. The item’s optional `meta.workspacePackage` enables exclusive installation. Configure the item in [tools/component.mjs](../tools/component.mjs). A second component can use different kit majors, exports and optimizer dependencies. For example, a calendar package could declare the following.

```json
{
  "meta": {
    "workspacePackage": {
      "kits": { "next-supabase": [4], "void-cloudflare": [1] },
      "uiExports": ["button", "calendar"],
      "optimizeDeps": { "void-cloudflare": ["date-fns"] }
    }
  }
}
```

The installer checks the requested variant and major, app peers, workspace, declared UI exports and optional optimizer setup before writing. The item must own a fresh `packages/<plugin-id>` directory. It may include package.json, README.md and nested TS, TSX, CSS and JSON files in src. The manifest’s root export must point at an included source file. Existing plugin layouts keep their original install behavior when this metadata is absent. Invalid metadata fails before writing. This contract covers initial installs. Update review and baseline recovery are separate.

## Coordinated adoption after review

1. CLI 2.2.1 at the pinned commit contains the bundled Kanban definition and generic installer. The isolated build adds a test entry point for upgrade checks. After review, merge the generated catalog fragment into any configured remote catalog. Keep the existing definitions. The patch checks capability, supported major, target shape, existing paths and wiring, and writes new files exclusively. It cannot make installation transactional. A failed codemod can leave source files and an incomplete dependency. Inspect the diff before recovery. Do not rerun over partial work.
2. Review the seven generated Kanban codemods under hosts/plugins-codemods/codemods/{variant}/kanban. Adopt those folders in plugins-codemods and reconcile their version with the registry item. Both Void identifiers need tools/void.cjs behavior. Verify publishing permissions and version availability independently.
3. Once access and recovery are approved, coordinate the catalog, matching versioned items under makerkit-next/apps/web/public/r, and codemods. Merge directory indexes where used. Do not overwrite an existing catalog. The pilot stages files only. No permanent host changes are required before installation.

## Customer-owned updates

The MCP check utility compares base, local and remote. Equal local and remote is unchanged. A local-only edit is also unchanged. Upstream-only is updated. Both edited is conflict. Missing local with a base is deleted_locally. With no base a divergent local is no_base, and a missing local looks added. Remote omissions are outside this comparison. The apply utility trusts supplied content and advances the base even for skip. Omit unresolved files entirely. Do not auto-apply a two-way comparison.

tools/upgrade.mjs makes a synthetic predecessor by removing the gap guard and lowering its version. tools/decisions.mjs proves stale-gap behavior before and after the reviewed merge. It renames the cache to reproduce the missing-base condition and restores it before writing. No automatic merge algorithm is implied.

Proposed follow-up: commit a small lock file with plugin, variant, kit major, release, artifact SHA-256 and per-target baseline hashes. Store immutable, authenticated release snapshots. Recover missing bases by verified hash and record per-file revisions for deferred merges. Recheck local hashes immediately before applying and refuse drift. Until then preserve the original item in private release storage. The existing cache under node_modules/.cache/makerkit/bases is disposable.

## Filters candidate

Run `pnpm registry:build filters` for an isolated catalog under `artifacts/individual/filters`. Compare hashes against the complete build. The item installs editable source, manifest and guide under `packages/filters`. It exposes the client and a separate model subpath. There is no runtime package to add beyond the host UI and React peers. The app supplies both layout packages independently. Never include a preview route, fixture service, stored view or editor mapping in the item.

During review keep local deletions and files whose base is missing untouched. Check definition compatibility separately from file merges. Preserve the original definition if an operator, field or layout cannot be migrated. See [the upgrade rehearsal](filters-report.md).

## Editable Properties

The `properties` item owns `packages/properties` and exports the client entry and `./model`. The package declares TanStack React Form directly. Both Void codemods include the nested dependency in the client and Worker optimizer lists. Generate only this item with `pnpm registry:build properties`. The full matrix compares source and hashes against independent and combined installations. The synthetic update changes monetary precision behavior. The rehearsal preserves customer edits, withholds a deletion and checks for a missing base before applying reviewed files.

## Editor

Use `pnpm registry:build editor` for the isolated item. It contains a private manifest, README and approved flat sources. Keep all Lexical packages pinned together. The CLI checks the public UI exports, the web workspace dependency and source scanning. Void also needs the nested optimizer entries. Check independent installs without Entity Picker or Properties, then check combined installations. Rehearse local edits and unavailable history with `node tools/editor-upgrade.mjs` after preparing the staged CLI. Preserve deleted files and require review before merging. See [Editor evidence](editor-report.md).

## Inbox

The Next Supabase v4 Inbox item targets `packages/inbox`. Install Editor with it. The registry declares Editor and the manifest references the editable workspace package. The optional supporting UI packages in full explorer stories stay outside this item. Compare `pnpm registry:build inbox` output with the full registry and check each required public UI export. See the [integration report](inbox-report.md) for release limitations.
