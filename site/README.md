# MakerKit UI at ui.makerkit.dev

Astro builds a searchable component catalog, example pages and standalone embeds. Each page loads its interactive story as a React island. The site uses the same story definitions, artwork, shared Deals view and editable integration prompts as the [kit explorer](../previews/explorer). The starter snippets come from the component guides.

## Run the site

Use Node 24.11+ in the 24.x line or Node 26 and the repository's pinned pnpm. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm --filter @makerkit/ui-site dev
```

The catalog uses workspace component exports and published Booking and Forms packages. The site’s private `@kit/ui` workspace package prepares the public shadcn Base controls and Nova styles from a [pinned revision](ui/prepare.mjs). A cold build needs access to npm and `raw.githubusercontent.com`. Generated files stay out of Git. Only the separate kit explorer and host integration checks need local checkouts.

Visit [the catalog](http://127.0.0.1:4321/), [studio scheduling](http://127.0.0.1:4321/examples/studio-booking) or [lead routing](http://127.0.0.1:4321/examples/lead-routing). Use ⌘ K or Ctrl K to jump to a story.

## Deploy to Vercel

1. Import this repository and set the project **Root Directory** to `site`. Enable **Include source files outside of the Root Directory in the Build Step** so the workspace packages, previews, guides and lockfile are available.
2. Select Node.js 24.x. Leave the install, build and output settings at their defaults. [vercel.json](vercel.json) pins pnpm for the frozen workspace install and runs the Astro build. The [Vercel adapter](https://docs.astro.build/en/guides/integrations-guide/vercel/) writes static pages, registry files and the API function to `site/.vercel/output`.
3. Deploy without any private tokens, host paths or Stack environment variables. Check `/api/variants`, `/r/registry.json`, `/r/kits/next-supabase/v4/inbox.json` and `/embed/studio-booking` on the deployment.

To exercise the packaged function locally after installing dependencies, run both commands from the repository root.

```sh
pnpm --filter @makerkit/ui-site build:vercel
pnpm --filter @makerkit/ui-site test:vercel
```

Assignment and booking demos use synthetic data in process memory. A cold start or a request routed to another instance can reset a session. Start the demo again if that happens.

## Form Studio publication

Form Studio stays in the private development explorer. Public builds omit its guides, examples, embeds, variants and registry items by default. Forms and Submission Management remain available.

To include the builder, export `NEXT_PUBLIC_ENABLE_FORM_STUDIO=true` in the build environment before running the registry, Astro build and site tests. Use the same flag for the makerkit-next build. Redeploy the UI site first when enabling it. To withdraw it, unset the flag, rebuild both sites and replace the previous deployment including registry files.

## Component registries

Astro generates both formats from the published MIT components on dev startup and every build. Restart the dev server after component source changes. The Node and Vercel builds check the final static output against the catalog. Missing, changed or unexpected files fail the build. Keep the generated `site/public/r/` directory out of Git.

- **Starter kits** use the MakerKit CLI. After the existing membership check, makerkit.dev serves local plugins first and looks up missing versioned items at `https://ui.makerkit.dev/r/kits/<variant>/v<major>/<id>.json`. The UI site serves these MIT files publicly. The generator reads only the component manifest, README and approved source. Keep licensed kit files, private fixtures and the local artifacts directory out of the deployment.
- **Standalone React apps** use the shadcn registry below. It installs controls and rewrites imports to `@/components/…`. Running this command inside a starter kit can overwrite shared controls.

Deploy the UI site before enabling the makerkit.dev fallback. Subsequent component updates ship with the UI site alone. Copying JSON into the marketing site would hide newer versions. Adding a new plugin ID also requires registering it in the MakerKit CLI catalog.

### Standalone shadcn registry

The [registry index](https://ui.makerkit.dev/r/registry.json) lists the components. Configure `@makerkit` as `https://ui.makerkit.dev/r/{name}.json` in the consumer’s `components.json`. For local checks, use `http://127.0.0.1:4321/r/{name}.json`. Run `npx shadcn@4.24.1 search @makerkit` and `npx shadcn@4.24.1 add @makerkit/inbox --dry-run` in that app. See the [standalone example](../examples/shadcn/README.md) for the complete catalog check.

## Usage docs

To add a family to the public catalog, register its interactive guide in `site/src/playgrounds.ts`. Include a working example, a usage guide and an integration prompt. Registry entries in development stay out of the site until their guide is registered.

The [getting started guide](http://127.0.0.1:4321/docs) lives in `site/src/getting-started.md`. Astro renders each catalog package’s README at `/docs/<id>`. Keep these guides customer-facing, use level-two headings for navigation and link to public routes. Keep internal fixture instructions and private paths in the authoring docs. Each guide starts with the shadcn command and also includes the kit CLI and manual source paths. The install panel reads the registry targets and UI controls from `tools/component.mjs` and resolves runtime dependencies and import paths from workspace manifests. Keep source-only prerequisites distinct from bundled plugin files. Check `site/tests/docs.spec.ts` after editing guides.

### Live examples in guides

Each guide starts with a focused React example. The Preview and Code tabs read the same TSX file. Use a self-contained default export in `site/src/widgets/<id>.tsx` or a standalone explorer example included in the globs in `Playground.astro` and `Widget.tsx`. Add an interaction hint to `Playground.astro`. Keep the example portable and use public imports and synthetic data. The larger demos open the existing catalog embeds on demand and unload on close.

## Application screens

Open the [screens gallery](http://127.0.0.1:4321/screens) to try full apps in a MakerKit team workspace. In the [AI sales analyst demo](http://127.0.0.1:4321/screens/agentic-workspace), ask about quarterly sales, trace answers to the ledger and save a report. Try the [newsletter editor](http://127.0.0.1:4321/screens/email-marketing) to simulate a campaign or the [client portal](http://127.0.0.1:4321/screens/client-portal) to review a design proof. Filter the gallery by app, workspace or component. Combine search terms such as `calendar kanban` to find apps that use both. Navigate with the sidebar or press Ctrl/⌘ K to search. Edits stay in memory as you move between sections. Reset from the toolbar, switch workspaces or reload to restore the sample data. **Code** includes the app, its supporting files and the shared workspace with imports for the selected project.

In [Daybook](http://127.0.0.1:4321/screens/accounting), create an invoice, record a partial payment and match a bank transaction. At the [clinic front desk](http://127.0.0.1:4321/screens/clinic), schedule a visit, check patients in and book a patient from the waitlist. The demo clock is fixed at 10:15 London time on 14 June 2027. Use fictional details only.

Try bulk completion in the [run sheet](http://127.0.0.1:4321/screens/studio#run-sheet) or compare suggested owners in [routing rules](http://127.0.0.1:4321/screens/support#routing-rules). The shared `record-views.tsx` helper owns personal views for complete local collections. The `decision-rules.tsx` helper compares the draft against the applied rules and lists the matching rule for each record. Both helpers appear in **Code** when the example imports them.

Each app in [previews/screens](../previews/screens) has a default export and imports its layout from `./workspace`. Place supporting TSX files in a folder named after the app slug to include them in **Code**. Register the app in [screens.ts](src/screens.ts) and name each public package in the integration prompt so the guide links and both install commands stay in sync. Capture light and dark previews at 1440 × 900 with the site toolbar hidden in `public/screens`. Check the public imports and run `pnpm --filter @makerkit/ui-site test screens.spec.ts`.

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

For a self-hosted Node deployment, use a single process or sticky routing to keep demo sessions together. Booking expires idle sessions after ten minutes on the next request. At 256 active sessions new visitors can retry when capacity frees up. The lead routing and import stories simulate their workflows locally. Usage and plan, Stack automations, Inbox Human-in-the-loop and Support intake require local database fixtures and stay in the kit explorer. Never expose the development Inbox route on the public site.

## Build a customer support inbox

Open the [shared inbox](http://127.0.0.1:4321/examples/shared-inbox). The public examples use local state, simulated AI responses and test audio. No mail, AI, microphone or phone provider is connected. On Next.js Supabase v4, install Editor with Inbox. See the [Inbox guide](../components/inbox/README.md) and [Stack integration tests](../tools/inbox/stack.test.ts).

## Connect the sites

- MakerKit Next reads `GET /api/variants` when visitors open the directory or a component from the gallery. The response contains public component IDs, titles, variant names and slugs only. Preserve the endpoint’s cross-origin response header and five-minute cache lifetime. The same catalog drives Astro’s sidebar.
- Link to `/components/<id>` for an overview or `/examples/<slug>` for a named story, setup instructions and prompt.
- Use `/embed/<slug>?theme=dark` or `?theme=light` for the interactive story without site navigation. Embeds default to light even on a dark device or when the catalog has a saved dark theme. They request no indexing. A story may supply an optional `embed` component to keep the preview focused on a single task.
- Keep the public aliases in [catalog.ts](src/catalog.ts) stable. Next uses `shared-inbox`, `studio-booking`, `lead-routing` and `contact-import`. The frame announces `makerkit-ui:ready` with the slug and accepts `makerkit-ui:theme` from its parent.
- MakerKit Next uses `http://127.0.0.1:4321` in development and `https://ui.makerkit.dev` in production. Override `NEXT_PUBLIC_MAKERKIT_UI_ORIGIN` before building Next if the site is hosted elsewhere. Update Astro's site URL and trusted domains for a different production origin.

## Marketing site integration

The MakerKit marketing site reads `/api/screens` for UI demo names, categories, suggested tasks, completion messages, kit use cases, initial sections, featured components and the same starter kit prompt shown in **AI prompt**. Each slug has a light and dark PNG at `/screens/<slug>-<theme>.png`, an interactive frame at `/embed/screens/<slug>?theme=light` and a code link at `/screens/<slug>?setup=kit`. Append the catalog's `preview` hash to the frame URL.

The frame uses the existing theme and ready messages with a `screens/<slug>` identifier. Call `completeDemo()` after the suggested task succeeds. Each embed signals the first interaction, first successful task and any load failures without sending record contents. Resetting an app starts a new session. The three `highlights` in its catalog entry should be components from that app’s install list. Deploy the UI site before releasing a marketing page that uses a new embed. For local development, run this site on port 4321 and the marketing site on 3002.
