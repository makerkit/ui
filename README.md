# MakerKit UI

![MakerKit UI — React components for SaaS](docs/artwork/ui-wide.svg)

**Editable React components for SaaS applications.** Give a sales team three views of the same deals, let customers book appointments, or route a form submission to the right reviewer.

The components inherit the theme and controls of your [MakerKit starter kit](https://makerkit.dev). Connect them to [MakerKit Stack](https://makerkit.dev/docs/stack) or your existing services. Your app owns the data, permissions and business rules.

[Components](#components) · [Starter kits](#build-with-makerkit-starter-kits) · [MakerKit Stack](#connect-makerkit-stack) · [Local explorer](#run-the-explorer) · [Astro website](site/README.md) · [Contributing](#contributing)

> **Preview** · We’re preparing MakerKit UI for an open-source release. The packages are private for now. Use the [local explorer](#run-the-explorer) to try them.

## Build with MakerKit starter kits

In the [sales pipeline](previews/calendar/crm.tsx), choose **My open deals** in the table, switch to the board to check each deal’s stage, then schedule a follow-up on the calendar. All three views share the same records and filters.

[![Sales pipeline in dark mode with a monthly calendar and a daily agenda for meetings, follow-ups and expected closes](docs/artwork/pipeline.png)](previews/calendar/crm.tsx)

[See the light theme](docs/calendar/pipeline.png) · [Inspect a deal](docs/entity-picker/inspector.png) · [View the sales dashboard](docs/metrics/sales.jpg)

Each registry item places editable React 19 source in your kit’s workspace, for example in `packages/calendar`. Components use public `@kit/ui` controls such as Button, Select and Dialog. You supply the records and decide how edits are saved.

<details>
<summary>Show deal closing dates with <code>@kit/calendar</code></summary>

Use `getEvent` to map your existing deal model to the calendar. The original deal stays available to event handlers.

```tsx
'use client';

import { Calendar } from '@kit/calendar';

type Deal = { id: string; company: string; closeDate: string };

export function ClosingDates({ deals }: { deals: Deal[] }) {
  return (
    <Calendar
      events={deals}
      getEvent={(deal) => ({
        kind: 'date',
        id: deal.id,
        title: deal.company,
        date: deal.closeDate, // YYYY-MM-DD
      })}
    />
  );
}
```

</details>

The full explorer runs in the **Next.js Supabase** kit. The [registry catalog](tools/component.mjs) lists kit versions and required UI exports for each package. Calendar targets Next.js, TanStack Start, Void Cloudflare and Internal Tools. Data Table currently targets the Next.js and Void kits. See [kit compatibility](docs/compatibility.md) for details.

## Connect MakerKit Stack

**What happens to a $7,500 enquiry?** In Workflow Builder, raise the qualification threshold from **$5,000** to **$9,000**. Watch the highlighted path switch from assigning a sales rep to notifying a reviewer.

[![Workflow Builder highlights the review branch for a $7,500 enquiry below the $9,000 threshold](docs/workflow-builder/editor.png)](docs/workflow-builder.md)

Try the rule in [Lead routing](http://localhost:3100/#/workflow-builder/stack%20forms%20routing) with sample data. Then open [Stack automations](http://localhost:3100/#/workflow-builder/stack%20automations) to publish it and submit a real Stack form against a local database.

In [North Studio](examples/workflow-builder/north.mts), Forms saves the submission and Workflows records the run in one transaction. After commit, a worker follows the published graph. Approve the enquiry to create a contact task, then inspect an earlier run to see the rule it used. Changing the threshold requires no worker deployment.

[Run the walkthrough](docs/workflow-builder.md#run-north-studio-against-stack) · [See the mobile editor](docs/workflow-builder/mobile.png) · [Explore Stack](https://makerkit.dev/docs/stack)

### More integrations

Stack runs on the server. The UI packages take data and callbacks, so you can adopt each Stack library independently or keep your existing services.

| UI guide                                           | Stack example                                                                                                                                                                           |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Inbox](docs/inbox-report.md)                      | [Conversations and Shared Inbox](tools/inbox/reference.ts) route a support request from Forms and check for human takeover before an automated reply.                                   |
| [Calendar & Scheduling](docs/calendar.md)          | [Booking](examples/calendar/server.mts) finds openings, reserves a practitioner and a room together, and recovers a reservation after a lost response.                                  |
| [Import & Export](docs/importer.md)                | [Files, Imports and Data Exports](examples/importer/stack.mts) verify an upload, resume a failed batch and export an authorized snapshot.                                               |
| [Notification Center](docs/notification-center.md) | [Forms and Notifications](examples/notification-center/stack.mts) send reviewers an inbox item without exposing private answers. Reviewers can turn off email and keep the inbox alert. |
| [Metrics & Reporting](docs/metrics.md)             | [Usage Metering, Entitlements and Limits](examples/metrics/stack.mts) show daily usage alongside the plan allowance and remaining capacity.                                             |

## Components

Open a guide for API details and code samples. The examples run in the [local explorer](#run-the-explorer).

| Component guide                                                 | Try in the explorer                                                                                                               |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [Data Table](components/data-table/README.md)                   | Sort and edit [deals](http://localhost:3100/#/data-table/deals) inline.                                                           |
| [Kanban](components/kanban/README.md)                           | Move [candidates](http://localhost:3100/#/kanban/recruiting) through hiring stages and require an offer before hiring.            |
| [Filters](components/filters/README.md)                         | Save and reuse conditions in a [customer directory](http://localhost:3100/#/filters/customers).                                   |
| [Entity Picker](components/entity-picker/README.md)             | Assign an owner and link contacts to an [account](http://localhost:3100/#/entity-picker/account).                                 |
| [Editable Properties](components/properties/README.md)          | Edit amounts and review changes to an [invoice](http://localhost:3100/#/properties/invoice%20review).                             |
| [Money Input](components/money-input/README.md)                 | Enter [localized amounts](http://localhost:3100/#/money-input/amounts) and submit exact minor units.                              |
| [Editor](components/editor/README.md)                           | Compose a [reply](http://localhost:3100/#/editor/deal%20activity) and mention a teammate.                                         |
| [Inbox](components/inbox/README.md)                             | Assign a [conversation](http://localhost:3100/#/inbox/complete%20shared%20inbox), add a private note and reply to the customer.   |
| [Activity Timeline](components/timeline/README.md)              | Read comments alongside field changes in [deal history](http://localhost:3100/#/timeline/deal%20history).                         |
| [Notification Center](components/notification-center/README.md) | Filter an [inbox](http://localhost:3100/#/notification-center/full%20notification%20inbox) by topic and mark a selection as read. |
| [Calendar](components/calendar/README.md)                       | Schedule follow-ups on the [CRM calendar](http://localhost:3100/#/calendar/crm%20calendar).                                       |
| [Import & Export](components/importer/README.md)                | Map CSV columns and fix rejected [contact records](http://localhost:3100/#/importer/crm%20contacts).                              |
| [Metrics](components/metrics/README.md)                         | Compare periods and inspect the deals behind a [sales chart](http://localhost:3100/#/metrics/sales%20overview).                   |
| [Workflow Builder](components/workflow-builder/README.md)       | Edit a [lead routing rule](http://localhost:3100/#/workflow-builder/stack%20forms%20routing) and simulate both branches.          |

## Run the explorer

Use Node.js 24.11+ in the 24.x line and pnpm 12.21.0. [Node.js 26](package.json) is also supported. The explorer requires access to the [pinned Next.js Supabase kit](tools/pins.json). It reuses `hosts/next-supabase`. For a first setup, place `next-supabase-saas-kit-turbo` beside this repository or set `KIT_SOURCES` to its parent directory.

```sh
pnpm install --frozen-lockfile
HOST_FOLDER=next-supabase pnpm dev --host next-supabase
```

Open [localhost:3100](http://localhost:3100/). Press **⌘K** or **Ctrl+K** to find a story. Each story has a shareable URL and an editable **AI prompt** with the packages and integration steps for that example. The prompts use static descriptions and stay local until you share them.

Try [Lead routing](http://localhost:3100/#/workflow-builder/stack%20forms%20routing), select **Qualify lead**, change **Threshold (USD)** to `9000` and choose **Test both routes**. You can run this simulation without a database.

### Run the Stack examples

The [Stack automations](http://localhost:3100/#/workflow-builder/stack%20automations), [Sales consultation](http://localhost:3100/#/calendar/sales%20consultation) and [Usage and plan](http://localhost:3100/#/metrics/usage%20and%20plan) stories use built Stack SDKs. Place the built Stack checkout at `../stack` or set `STACK_ROOT` to its absolute path before starting the explorer.

Stack automations needs a Stack checkout with the six Workflows packages. Run `pnpm build` in that checkout first. The default story uses Cloudflare Workflows locally through Miniflare. Choose **New local workspace** to use the Stack driver in a fresh demo tenant.

The [reply review](http://localhost:3100/inbox?view=review) and [support intake](http://localhost:3100/inbox?view=intake) stories use a disposable database with Stack sources in `../stack`. Use fictional data. See the [inbox guide](components/inbox/README.md) and [API](docs/api/inbox.md).

After preparing the host, run any of these checks from the repository root. The server checks use local test data, including in-memory PGlite databases, and require no production credentials.

```sh
node tools/workflow-stack.mjs --cloudflare
node tools/calendar-stack.mjs
node tools/importer-stack.mjs
node tools/notification-stack.mjs
node tools/metrics-stack.mjs
pnpm test:inbox-stack
```

## Contributing

Edit [component source](components) and [preview stories](previews) in this repository. The development server syncs changes into the host. To add a story, export an array of `{ name, render, prompt }` entries from `previews/<id>/stories.tsx`. Mention the exact `@kit/...` imports in the prompt so the explorer can group the required plugins in one CLI command. Restart the server after adding a new story file.

Run `pnpm build && pnpm api-report` to refresh the [API reference](docs/api), then `pnpm ready` to check the workspace.

[Host setup](docs/development.md) · [Component authoring](docs/component-authoring.md) · [Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Distribution](docs/distribution.md) · [Review](docs/review.md)
