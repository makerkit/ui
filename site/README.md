# MakerKit UI at ui.makerkit.dev

Astro builds a searchable component catalog, example pages and standalone embeds. Each page loads its interactive story as a React island. The site uses the same story definitions, artwork, shared Deals view and editable integration prompts as the [kit explorer](../previews/explorer). The starter snippets come from the component guides.

## Run the site

Use Node 24.11+ in the 24.x line or Node 26 and the repository's pinned pnpm. From the repository root, run `pnpm install --frozen-lockfile`. Reuse the prepared `hosts/next-supabase` checkout and `tsconfig.host.json`. For a first setup, follow the [explorer prerequisites](../README.md#run-the-explorer) and run `HOST_FOLDER=next-supabase pnpm host --host next-supabase`. The site imports the kit's public controls and theme at build time. The Next.js explorer server can stay stopped.

Provide a built Stack checkout with Booking and its memory adapter (tested with Stack commit `346d0a8`, including `staff().blocks` and `bookings.reconcile`) at `../stack` or set `STACK_ROOT` to its absolute path. Use the same inputs in CI. Keep the licensed host private.

```sh
pnpm --filter @makerkit/ui-site dev
```

Visit [the catalog](http://127.0.0.1:4321/), [studio scheduling](http://127.0.0.1:4321/examples/studio-booking) or [lead routing](http://127.0.0.1:4321/examples/lead-routing). Use ⌘ K or Ctrl K to jump to a story.

## Usage docs

The [getting started guide](http://127.0.0.1:4321/docs) lives in `site/src/getting-started.md`. Astro renders each catalog package’s README at `/docs/<id>`. Keep these guides customer-facing, use level-two headings for navigation and link to public routes. Keep internal fixture instructions and private paths in the authoring docs. Each guide includes a kit CLI path and a manual source path. The install panel reads the registry targets and UI controls from `tools/component.mjs` and resolves runtime dependencies and import paths from workspace manifests. Keep source-only prerequisites distinct from bundled plugin files. Check `site/tests/docs.spec.ts` after editing guides.

### Live examples in guides

Each guide starts with a focused React example. The Preview and Code tabs read the same TSX file. Use a self-contained default export in `site/src/widgets/<id>.tsx` or a standalone explorer example included in the globs in `Playground.astro` and `Widget.tsx`. Add an interaction hint to `Playground.astro`. Keep the example portable and use public imports and synthetic data. The larger demos open the existing catalog embeds on demand and unload on close.

## Explore variants

Open the [component explorer](http://127.0.0.1:4321/examples). Expand a component or press `/` and filter by component, package or variant name. Use the arrow keys and Enter to open a match. Escape clears the filter. On mobile, tap **Variants** to reopen the list. Hiding the sidebar gives the live demo the full width.

Each named variant has a shareable `/examples/<slug>` URL. **Code & setup** shows the component starter and plugin command. **AI prompt** lets you adapt the selected example to your project.

## Verify and serve

Stop the dev server before starting the build on the same port.

```sh
pnpm --filter @makerkit/ui-site check
pnpm --filter @makerkit/ui-site build
HOST=127.0.0.1 PORT=4321 pnpm --filter @makerkit/ui-site start
```

In another terminal, run `pnpm --filter @makerkit/ui-site test` with Playwright Chromium installed. Set `SITE_URL` for a different port. Include the cross-site tests by running MakerKit Next locally and supplying its origin, for example `MARKETING_URL=http://127.0.0.1:3388 pnpm --filter @makerkit/ui-site test`.

Serve the Node entry point with its installed dependencies and both parts of `site/dist`. The static files alone omit the demo APIs. Use HTTPS at `ui.makerkit.dev` and forward the original host and protocol through a trusted reverse proxy. Allow the marketing origin to frame `/embed/*`. Keep demo APIs uncached, apply rate limits at the edge and pass JSON requests up to 64 KiB. Test a booking from the embedded page after deployment.

Use synthetic data. The assignment and booking examples store state in process memory. Use a single process or sticky routing. Restarting it discards the examples. Booking expires idle sessions after ten minutes on the next request. At 256 active sessions new visitors can retry when capacity frees up. The lead routing and import stories simulate their workflows locally. Usage and plan, Stack automations, Inbox Human-in-the-loop and Support intake require local database fixtures and stay in the kit explorer. Never expose the development Inbox route on the public site.

## Build a customer support inbox

Open the [shared inbox](http://127.0.0.1:4321/examples/shared-inbox). The 15 public examples use local state, simulated AI responses and test audio. No mail, AI, microphone or phone provider is connected. On Next.js Supabase v4, install Editor with Inbox. See the [Inbox guide](../components/inbox/README.md) and [Stack integration tests](../tools/inbox/stack.test.ts).

## Connect the sites

- MakerKit Next reads `GET /api/variants` when visitors open the directory or a component from the gallery. The response contains public component IDs, titles, variant names and slugs only. Preserve the endpoint’s cross-origin response header and five-minute cache lifetime. The same catalog drives Astro’s sidebar.
- Link to `/components/<id>` for an overview or `/examples/<slug>` for a named story, setup instructions and prompt.
- Use `/embed/<slug>?theme=dark` or `?theme=light` for the interactive story without site navigation. Embeds default to light even on a dark device or when the catalog has a saved dark theme. They request no indexing. A story may supply an optional `embed` component to keep the preview focused on a single task.
- Keep the public aliases in [catalog.ts](src/catalog.ts) stable. Next uses `shared-inbox`, `studio-booking`, `lead-routing` and `contact-import`. The frame announces `makerkit-ui:ready` with the slug and accepts `makerkit-ui:theme` from its parent.
- MakerKit Next uses `http://127.0.0.1:4321` in development and `https://ui.makerkit.dev` in production. Override `NEXT_PUBLIC_MAKERKIT_UI_ORIGIN` before building Next if the site is hosted elsewhere. Update Astro's site URL and trusted domains for a different production origin.
