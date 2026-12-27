# MakerKit UI

Private workspace for editable application components. [Kanban](components/kanban/README.md), [Advanced Data Table](components/data-table/README.md), [Filters and saved views](components/filters/README.md), [Entity Picker](components/entity-picker/README.md), [Money Input](components/money-input/README.md), [Editable Properties](components/properties/README.md), [Editor](components/editor/README.md) and [Activity Timeline](components/timeline/README.md) are private candidates. Nothing here is published. The host supplies React, shadcn and the entire theme.

## Browse components

Use Node 24, the pnpm version in package.json and sibling kit checkouts as listed in [pins](tools/pins.json). Set KIT_SOURCES if those repositories live elsewhere.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the [component explorer](http://localhost:3100/). The default host is Next Supabase. Search with ⌘K or Ctrl+K and share the URL of any story, such as [Recruiting](http://localhost:3100/#/kanban/recruiting). The gallery follows the selected host and optional `--component` filter. Run `pnpm test:browser explorer.spec.ts` against the running development server.

Open **AI prompt** in a story header to adapt the instructions and copy them into a coding assistant. Prompts use static example descriptions and stay local. They include no live records or credentials.

Each preview can export an array of `{ name, render, prompt }` entries from `previews/<id>/stories.tsx`. Write the optional `prompt` for someone working in their own app. Name each required package using its exact `@kit/...` import. The explorer includes one MakerKit CLI command with all required plugin IDs. Describe the intended workflow and any persistence requirements. Without that file the explorer shows the default preview as a single story. Restart the dev server after adding a new story file.

## Workflow Builder

Edit [CRM lead qualification](http://localhost:3100/#/workflow-builder/crm%20lead%20qualification), try [Kanban transitions](http://localhost:3100/#/workflow-builder/kanban%20transitions) or inspect [run history](http://localhost:3100/#/workflow-builder/run%20history). Start with the [package guide](components/workflow-builder/README.md) and follow the [Stack integration walkthrough](docs/workflow-builder.md).

## Calendar and scheduling

Try the [CRM calendar](http://localhost:3100/#/calendar/crm%20calendar), compare personal events with [sales openings](http://localhost:3100/#/calendar/sales%20consultation) or [preview unsaved hours](http://localhost:3100/#/calendar/availability%20settings). The [package guide](components/calendar/README.md) covers record calendars, scheduling controls and booking adapters. See [what changed in scheduling](docs/calendar.md#stack-booking-integration) for the Stack APIs behind seat counts, staff calendars and lost-response recovery.

## Notification Center

Open the [notification bell](http://localhost:3100/#/notification-center/notification%20bell) or [topic preferences](http://localhost:3100/#/notification-center/notification%20preferences). See the [component guide](components/notification-center/README.md) and [workflows and Stack integration](docs/notification-center.md).

## Activity Timeline

Open [Deal history](http://localhost:3100/#/timeline/deal%20history) to comment, mention a teammate, review historical changes and edit a deal across the inspector and pipeline. The explorer also includes Issue discussion, Support ticket, Team activity, Internal Tools and a failure playground. Use `pnpm dev --host next-supabase --component timeline` to try just the read-only package. See the [customer guide](components/timeline/README.md), [design](docs/timeline-design.md), [API](docs/api/timeline.md) and [verification](docs/timeline-report.md).

## Rich text and composition

Use [Editor](components/editor/README.md) for structured fields, comments and messages. Start the full development host with `pnpm dev --host next-supabase` and visit [the editor examples](http://localhost:3100/#/editor/deal%20activity). The component explorer includes deal activity, issue editing, support, article source review, a local prompt composer and a playground. Open [Launch notes](http://localhost:3100/#/editor/launch%20notes) to see the minimal integration. The story header opens the same example in a separate tab. See [design](docs/editor-design.md), [optional integrations](docs/editor-forms.md) and [verification](docs/editor-report.md).

## Editable Properties

Try [invoice amounts](http://localhost:3146/#/properties/invoice%20review) in the shared explorer. The Properties adapter uses Money Input and defaults to major units. Open the [pipeline inspector](http://localhost:3100/#/properties/pipeline%20inspector), [task sidebar](http://localhost:3100/#/properties/task%20sidebar), [invoice review](http://localhost:3100/#/properties/invoice%20review) or [editing scenarios](http://localhost:3100/#/properties/editing%20scenarios). Each story runs inside the explorer with its own shareable URL, prompt and remount action. To test the independent invoice installation use `pnpm dev --host next-supabase --component properties`.

See the [customer guide](components/properties/README.md), [design](docs/properties-design.md), [integrations](docs/properties-integrations.md), [form adapters](docs/properties-forms.md), [generated API](docs/api/properties.md) and [verification report](docs/properties-report.md).

## Money Input

Open [Amounts](http://localhost:3146/#/money-input/amounts) to try currency search, localized entry and exact minor-unit submission. In the [shared Deals table](http://localhost:3146/#/entity-picker/deals), edit Value to try fixed USD entry. The pipeline accepts whole dollars only. The [component guide](components/money-input/README.md) and [API](docs/api/money-input.md) cover standalone use. Run `pnpm dev --host next-supabase --component money-input` for the isolated preview and `pnpm test:consumer --money-only` for a clean Next Supabase install.

## Entity Picker

In the shared explorer, open [Account](http://localhost:3146/#/entity-picker/account) or [Deals](http://localhost:3146/#/entity-picker/deals). The Data Table, Filters and Entity Picker Deals links open the same pipeline. Click a company or owner to search immediately and save without resizing the row. Choose an owner, retry the second page and submit the form to inspect its IDs. In Deals, open a row with its arrow, change the owner and switch to Board. Projects supports direct assignment. Scenarios exercises limits and scope changes. Run `pnpm dev --host next-supabase --component entity-picker` for the independent example.

See the [customer guide](components/entity-picker/README.md), [form adapters](docs/entity-picker-forms.md), [design](docs/entity-picker-design.md), [API](docs/api/entity-picker.md) and [verification report](docs/entity-picker-report.md).

## Filters and saved views

Open [Filters](http://localhost:3100/filters). In Deals, choose **Search and filter**, **Add filter**, then **Over $40k**. Save a view, switch to Board, move Northstar to Won and return to Table. Reload to check the view and moved deal. Customers uses server pagination, Projects uses Kanban alone, and Minimal uses an ordinary list. Scenarios contains large collections and failure cases. Use `pnpm dev --host next-supabase --component filters` for a standalone playground.

Read the [customer guide](components/filters/README.md), [design and reference audit](docs/filters-design.md), [declarations](docs/api/filters.md) and [verification with screenshots](docs/filters-report.md).

## Advanced Data Table

Open [Deals](http://localhost:3100/data-table) or [the explorer story](http://localhost:3100/#/data-table/deals). Switch between Table and Board to edit shared CRM fixtures. Transactions simulates cursor navigation. Customers simulates 100,000 accounts with page-sized responses. Run `pnpm dev --host next-supabase --component data-table` for the independent minimal example. See the [design](docs/data-table-design.md), [API](docs/api/data-table.md) and [verification report](docs/data-table-report.md).

## Standalone previews

Open [the Next playground](http://localhost:3100/kanban). Edit [the board](components/kanban/src/kanban-board.tsx) or [the examples](previews/kanban/index.tsx). Stop the server and run `pnpm dev --host void-cloudflare` to [compare on Void](http://localhost:5173/kanban). Both use real kit layouts. For a types-only session use `pnpm host --host next-supabase` first.

For TanStack Start, run `pnpm dev --host tanstack-supabase --component kanban` and open [the board](http://localhost:5173/kanban). You can also use `tanstack-drizzle` or `tanstack-prisma`. See [the host setup](docs/development.md) for generated routes and Prisma requirements.

| Work                       | Start here                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Learn the public API       | [Examples and integration](components/kanban/README.md) · [Generated declarations](docs/api/kanban.md)                                |
| Develop another component  | [Decisions](docs/architecture.md) · [Authoring](docs/component-authoring.md) · [Host setup](docs/development.md)                      |
| Review the pilot           | [Compatibility](docs/compatibility.md) · [Testing](docs/testing.md) · [Distribution](docs/distribution.md) · [Review](docs/review.md) |
| Inspect the implementation | [Release evidence](docs/report.md) · [Agent guide](AGENTS.md)                                                                         |

Run `pnpm ready` for local quality gates and `pnpm releasecheck` for the complete private integration suite. Neither command publishes.
