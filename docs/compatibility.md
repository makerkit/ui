# Kit compatibility

> **v1 Alpha** · These are target kit versions. Test each component in your app before deploying.

Each MakerKit UI package targets the web kits below. The [registry catalog](../tools/component.mjs) lists the kit versions, required UI exports and optimized dependencies for each package. A matching major version tells the CLI which source to request. Older revisions within that major version can still be missing required controls.

| Starter kit                                          | Target major version |
| ---------------------------------------------------- | -------------------- |
| Next.js Supabase                                     | 4                    |
| Next.js Drizzle, Next.js Prisma                      | 2                    |
| Void Cloudflare SaaS, Void Internal Tools            | 1                    |
| TanStack Supabase, TanStack Drizzle, TanStack Prisma | 1                    |

## Check your workspace

- Use the [MakerKit CLI](../README.md#build-with-makerkit-starter-kits) in a kit. New installs live in `packages/ui/src/plugins/<id>` and export `@kit/ui/plugins/<id>`. Keep existing `packages/<id>` installs and their imports in place. If a component reports an invalid hook call, check for duplicate copies of React 19 or React DOM.
- Check the public `@kit/ui` exports required by your component. The kit supplies the theme, focus management and portals. For example, [Kanban](../components/kanban/README.md) uses Button, Dialog and Select. Its move dialog needs `initialFocus`, `finalFocus` and `showCloseButton` on DialogContent and `alignItemWithTrigger` on SelectContent.
- In TanStack Start, make sure `apps/web/src/styles.css` scans the installed workspace packages for utility classes.
- In both Void kits, check the Vite optimizer for the client and `void_worker`. For example, the CLI adds `@kit/ui > @dnd-kit/core` for Kanban. Restart the development server after changing the optimizer configuration.

## Component dependencies

[Inbox](../components/inbox/README.md) requires [Editor](../components/editor/README.md). Editor uses Lexical 0.54.0. If you add extensions, keep the Lexical packages on the same version. See [optional Editor integrations](editor-forms.md) to connect your kit’s attachment control.

Use [Filters](../components/filters/README.md) in a client component for interactive conditions. For a new CLI install, import `@kit/ui/plugins/filters/model` on the server to validate conditions without loading the UI.
