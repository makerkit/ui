# Standalone shadcn registry

> **v1 Alpha** · Component APIs and installation steps may change before the stable release.

Install any published component family into a plain React 19 app. The local registry serves editable TypeScript source without a MakerKit workspace, CLI, account or token. The example keeps one invoice in memory. Reload to reset it.

In a [MakerKit starter kit](../../README.md#build-with-makerkit-starter-kits), use the MakerKit CLI. The commands below assume standalone import paths and can prompt you to replace the kit’s shared controls.

Before updating a customized component, read the [changelog](../../CHANGELOG.md) and commit your local edits so you can review the diff.

## Use the site registry

The Astro site serves the registry at `https://ui.makerkit.dev/r/{name}.json`. Use that URL for `@makerkit` in the configuration below when using the deployed site. For development, run the [Astro site](../../site/README.md) at `http://127.0.0.1:4321/r/{name}.json` or use the standalone server below.

## Serve the items

From the MakerKit UI repository with its pinned dependencies installed, run

```sh
pnpm registry:shadcn
python3 -m http.server 41789 --bind 127.0.0.1 --directory artifacts/shadcn
```

The build validates the same source as the workspace registry. It emits a JSON item for each component, rewrites public UI imports and declares the official shadcn controls and npm dependencies. The existing MakerKit catalog stays separate.

## Install into a Vite app

Use a separate React 19 TypeScript app with Tailwind 4, the standard `@/*` alias to `src/*` and shadcn Base UI. For an uninitialized app with those Vite prerequisites, run

```sh
npx shadcn@4.24.1 init --template vite --base base --preset nova --no-monorepo
```

Merge this entry into the app's `components.json`, preserving any other registries.

```json
{
  "registries": {
    "@makerkit": "http://127.0.0.1:41789/{name}.json"
  }
}
```

From the app root, install the invoice example dependencies

```sh
npx shadcn@4.24.1 add @makerkit/money-input @makerkit/kanban @makerkit/data-table
```

Inspect the new directories under `src/components`. The CLI installs the shared primitives under `src/components/ui`, plus `@dnd-kit/core` and `@tanstack/react-table`. Review any conflicts with existing files before accepting changes.

## Install the complete catalog

The Forms component uses ES2023 array methods. Use modern browsers and include `ES2023`, `DOM` and `DOM.Iterable` in your TypeScript `lib` setting when targeting earlier JavaScript versions.

These 16 items pull in the remaining components through registry dependencies. Run this after registering `@makerkit` with the [site registry](../../README.md#install-with-shadcnui) or the local server above. Use the namespace exactly as configured above so sibling items resolve.

```sh
npx shadcn@4.24.1 add \
  @makerkit/agentic @makerkit/approvals @makerkit/calendar @makerkit/custom-dashboard \
  @makerkit/document-builder @makerkit/entity-picker @makerkit/file-manager \
  @makerkit/form-review @makerkit/workflow-builder @makerkit/global-search \
  @makerkit/importer @makerkit/inbox @makerkit/integration-center \
  @makerkit/kanban @makerkit/logic-engine @makerkit/notification-center
```

You can also install any sibling directly with the same prefix. The remaining IDs are `data-table`, `editor`, `filters`, `forms`, `metrics`, `money-input`, `properties` and `timeline`.

Use local imports such as `@/components/editor/render` in place of `@kit/editor/render` in the package examples. Wrap the app in `TooltipProvider` from `@/components/ui/tooltip` when using tooltips. The Forms family installs the public `@makerkit/forms`, `@makerkit/forms-client` and `@makerkit/forms-core` SDKs from npm. Your app still supplies data, permissions and persistence.

## Try the invoice example

In a scratch app, use [the example](App.tsx.template) as `src/App.tsx`. Keep the generated theme CSS imported in the Vite entry point. Run the app's type check and production build, then serve it with `npx vite preview --host 127.0.0.1 --port 41790 --strictPort`.

From the MakerKit UI repo with Playwright Chromium installed, run `node examples/shadcn/check.mjs`. It checks exact cents, keyboard and touch moves, desktop sorting and viewport overflow.

For a full catalog smoke test, generate a module from every public export in this repo with `node examples/shadcn/entrypoints.mjs > /path/to/app/src/entrypoints.ts`. Import `./entrypoints` from the scratch app's main.tsx, rebuild and run `node examples/shadcn/check.mjs http://127.0.0.1:41790 --all`. This also checks that every entry point loads in Chromium.

Tested with shadcn 4.24.1, base-nova and the default aliases. Kanban and Data Table use Base UI trigger and focus APIs. Radix, other styles, custom aliases and other frameworks are untested.
