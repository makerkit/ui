# MakerKit UI

Private workspace for editable application components. [Kanban](components/kanban/README.md) is the first release candidate. Nothing here is published. The host supplies React, shadcn and the entire theme.

## Start a board

Use Node 24, the pnpm version in package.json and sibling kit checkouts as listed in [pins](tools/pins.json). Set KIT_SOURCES if those repositories live elsewhere.

```sh
pnpm install --frozen-lockfile
pnpm dev --host next-supabase
```

Open [the Next playground](http://localhost:3100/kanban). Edit [the board](components/kanban/src/kanban-board.tsx) or [the examples](previews/kanban/index.tsx). Stop the server and run `pnpm dev --host void-cloudflare` to [compare on Void](http://localhost:5173/kanban). Both use real kit layouts. For a types-only session use `pnpm host --host next-supabase` first.

| Work                       | Start here                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Learn the public API       | [Examples and integration](components/kanban/README.md) · [Generated declarations](docs/api/kanban.md)                                |
| Develop another component  | [Decisions](docs/architecture.md) · [Authoring](docs/component-authoring.md) · [Host setup](docs/development.md)                      |
| Review the pilot           | [Compatibility](docs/compatibility.md) · [Testing](docs/testing.md) · [Distribution](docs/distribution.md) · [Review](docs/review.md) |
| Inspect the implementation | [Release evidence](docs/report.md) · [Agent guide](AGENTS.md)                                                                         |

Run `pnpm ready` for local quality gates and `pnpm releasecheck` for the complete private integration suite. Neither command publishes.
