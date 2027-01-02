# MakerKit UI

> **v1 Alpha** · Component APIs and installation steps may change before the stable release. See the [upgrade notes](CHANGELOG.md#upgrading-from-earlier-builds) before updating.

![MakerKit UI — React components for SaaS](docs/artwork/ui-wide.svg)

**Editable React components for SaaS applications.** Give a sales team three views of the same deals, let customers book appointments, or route a form submission to the right reviewer.

Use the [MakerKit CLI in a starter kit](#build-with-makerkit-starter-kits) or [shadcn/ui in a standalone React app](#install-with-shadcnui). Both install editable source. Connect it to [MakerKit Stack](https://makerkit.dev/docs/stack) or your existing services. Your app owns the data, permissions and business rules.

[Changelog](CHANGELOG.md) · [MIT license](LICENSE) · [Component gallery](#components) · [Application screens](https://ui.makerkit.dev/screens) · [Install with shadcn/ui](#install-with-shadcnui) · [MakerKit starter kits](#build-with-makerkit-starter-kits) · [MakerKit Stack](#connect-makerkit-stack) · [Local explorer](#run-the-explorer) · [Contributing](#contributing)

## Install with shadcn/ui

Use React 19, TypeScript, Tailwind CSS 4 and **shadcn/ui with Base UI**. The tested configuration uses the Nova style and the default `@/components` alias. You don’t need a MakerKit account for this setup. In a [MakerKit starter kit](#build-with-makerkit-starter-kits), use the MakerKit CLI instead.

### 1. Register MakerKit

If you already have `components.json`, skip initialization. For an existing Vite app with Tailwind and `@/*` mapped to `src/*`, initialize shadcn/ui once.

```sh
npx shadcn@4.24.1 init --template vite --base base --preset nova --no-monorepo
```

Run this once in the folder containing `components.json` to add the MakerKit registry.

```sh
npx shadcn@4.24.1 registry add "@makerkit=https://ui.makerkit.dev/r/{name}.json"
```

### 2. Add a component

Start with a searchable company field. Replace `@makerkit/entity-picker` with any [gallery ID](#components) to install another component.

```sh
npx shadcn@4.24.1 add @makerkit/entity-picker
```

The CLI copies editable source into `src/components/entity-picker` and installs its dependencies. Review any proposed changes to shared controls. You can add several items in one command. For example, Logic Engine pulls in Filters automatically.

```sh
npx shadcn@4.24.1 add @makerkit/logic-engine @makerkit/approvals
```

### 3. Render the field

Save this as `company-field.tsx`, render `<CompanyField />` on a page and try searching for **Acme**. Select the company and clear the field to check both changes.

```tsx
'use client';

import { EntityPicker, entityOption } from '@/components/entity-picker';
import { useState } from 'react';

const companies = [
  { id: 'acme', label: 'Acme Studio' },
  { id: 'north', label: 'North Studio' },
];

export function CompanyField() {
  const [company, setCompany] = useState<string | null>(null);

  return (
    <EntityPicker
      {...entityOption}
      label="Company"
      options={companies}
      value={company}
      onChange={setCompany}
      clearable
    />
  );
}
```

The package guides use the original source aliases. With the MakerKit CLI, use `@kit/ui/plugins/entity-picker` for `@kit/entity-picker`. For shadcn/ui, change `@kit/entity-picker` to `@/components/entity-picker` and keep any subpaths, such as `@/components/editor/render`. Your app supplies the data and handles permissions and writes.

[Install the complete catalog](examples/shadcn/README.md#install-the-complete-catalog) · [Test the registry locally](examples/shadcn/README.md) · [Manual installation](https://ui.makerkit.dev/docs#manual-installation)

## Components

Choose a screenshot to try the live example or a component name to open its guide. The code below each image is the registry ID for `shadcn add`.

[Records and scheduling](#records-and-scheduling) · [Forms and decisions](#forms-and-decisions) · [Communication and content](#communication-and-content) · [Workspace and reporting](#workspace-and-reporting) · [AI Agentic](#ai-agentic)

### Records and scheduling

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="components/data-table/README.md"><strong>Advanced Data Table</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/data-table-deals">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/data-table-deals-dark.webp">
          <img src="docs/gallery/data-table-deals-light.webp" alt="Sales deals with owners, stages and expected close dates" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/data-table</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/kanban/README.md"><strong>Kanban</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/kanban-pipeline">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/kanban-pipeline-dark.webp">
          <img src="docs/gallery/kanban-pipeline-light.webp" alt="Sales pipeline with deal cards grouped by stage" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/kanban</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/calendar/README.md"><strong>Calendar &amp; Scheduling</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/sales-pipeline">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/sales-pipeline-dark.webp">
          <img src="docs/gallery/sales-pipeline-light.webp" alt="Monthly closing calendar with a daily agenda" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/calendar</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/filters/README.md"><strong>Filters and saved views</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/filters-customers">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/filters-customers-dark.webp">
          <img src="docs/gallery/filters-customers-light.webp" alt="Customer directory with the filter field menu open" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/filters</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/entity-picker/README.md"><strong>Entity Picker</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/entity-picker-account">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/entity-picker-account-dark.webp">
          <img src="docs/gallery/entity-picker-account-light.webp" alt="Account form with a searchable contact picker" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/entity-picker</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/properties/README.md"><strong>Editable Properties</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/properties-invoice-review">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/properties-invoice-review-dark.webp">
          <img src="docs/gallery/properties-invoice-review-light.webp" alt="Editable invoice fields and a summary of the amount due" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/properties</code>
    </td>
  </tr>
</table>

### Forms and decisions

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="components/forms/README.md"><strong>Forms</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/forms-north-studio-leads">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/forms-north-studio-leads-dark.webp">
          <img src="docs/gallery/forms-north-studio-leads-light.webp" alt="First step of a client project enquiry" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/forms</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/form-review/README.md"><strong>Submission management</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/form-review-submission-management">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/form-review-submission-management-dark.webp">
          <img src="docs/gallery/form-review-submission-management-light.webp" alt="Submission queue with a response and its revision history" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/form-review</code>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <a href="components/logic-engine/README.md"><strong>Logic Engine</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/logic-engine-lead-routing">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/logic-engine-lead-routing-dark.webp">
          <img src="docs/gallery/logic-engine-lead-routing-light.webp" alt="Two overlapping lead routing rules and their test result" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/logic-engine</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/workflow-builder/README.md"><strong>Workflow Builder</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/workflow-builder-purchase-approval">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/workflow-builder-purchase-approval-dark.webp">
          <img src="docs/gallery/workflow-builder-purchase-approval-light.webp" alt="Purchase approval workflow with two decision branches" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/workflow-builder</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/approvals/README.md"><strong>Approvals</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/approvals-refund-requests">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/approvals-refund-requests-dark.webp">
          <img src="docs/gallery/approvals-refund-requests-light.webp" alt="Refund request with a proposed change and review actions" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/approvals</code>
    </td>
  </tr>
</table>

### Communication and content

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="components/inbox/README.md"><strong>Inbox</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/shared-inbox">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/shared-inbox-dark.webp">
          <img src="docs/gallery/shared-inbox-light.webp" alt="Support queue with a selected conversation and customer details" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/inbox</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/notification-center/README.md"><strong>Notification Center</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/notification-center-approval-requests">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/notification-center-approval-requests-dark.webp">
          <img src="docs/gallery/notification-center-approval-requests-light.webp" alt="Purchase request notifications with approve and reject actions" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/notification-center</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/timeline/README.md"><strong>Activity Timeline</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/timeline-deal-history">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/timeline-deal-history-dark.webp">
          <img src="docs/gallery/timeline-deal-history-light.webp" alt="Deal history with comments and changes to the deal stage" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/timeline</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/editor/README.md"><strong>Editor</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/editor-deal-activity">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/editor-deal-activity-dark.webp">
          <img src="docs/gallery/editor-deal-activity-light.webp" alt="Deal comment with the mention picker open" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/editor</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/document-builder/README.md"><strong>Document Builder</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/document-builder-client-proposal">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/document-builder-client-proposal-dark.webp">
          <img src="docs/gallery/document-builder-client-proposal-light.webp" alt="Client proposal with editable sections and merge fields" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/document-builder</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/file-manager/README.md"><strong>File Manager</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/file-manager-project-files">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/file-manager-project-files-dark.webp">
          <img src="docs/gallery/file-manager-project-files-light.webp" alt="Project folders and uploaded files with sizes and modification dates" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/file-manager</code>
    </td>
  </tr>
</table>

### Workspace and reporting

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="components/custom-dashboard/README.md"><strong>Custom Dashboard</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/custom-dashboard-sales-workspace">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/custom-dashboard-sales-workspace-dark.webp">
          <img src="docs/gallery/custom-dashboard-sales-workspace-light.webp" alt="Sales workspace with movable charts, metrics and a deal list" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/custom-dashboard</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/metrics/README.md"><strong>Metrics &amp; Reporting</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/metrics-sales-overview">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/metrics-sales-overview-dark.webp">
          <img src="docs/gallery/metrics-sales-overview-light.webp" alt="Sales metrics with a revenue chart and pipeline breakdown" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/metrics</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/global-search/README.md"><strong>Global Search</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/global-search-workspace-search">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/global-search-workspace-search-dark.webp">
          <img src="docs/gallery/global-search-workspace-search-light.webp" alt="Workspace search results for Northstar" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/global-search</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/integration-center/README.md"><strong>Integration Center</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/integration-center-workspace-apps">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/integration-center-workspace-apps-dark.webp">
          <img src="docs/gallery/integration-center-workspace-apps-light.webp" alt="Connected apps with sync status and connection controls" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/integration-center</code>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="components/importer/README.md"><strong>Import &amp; Export</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/importer-crm-migration">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/importer-crm-migration-dark.webp">
          <img src="docs/gallery/importer-crm-migration-light.webp" alt="CRM import preview with duplicate records and validation issues" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/importer</code>
    </td>
    <td width="50%" valign="top">
      <a href="components/money-input/README.md"><strong>Money Input</strong></a><br>
      <a href="https://ui.makerkit.dev/examples/money-input-amounts">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/money-input-amounts-dark.webp">
          <img src="docs/gallery/money-input-amounts-light.webp" alt="Invoice amount with a searchable currency picker and minor units" width="100%">
        </picture>
      </a><br>
      <code>@makerkit/money-input</code>
    </td>
  </tr>
</table>

### AI Agentic

<a href="https://ui.makerkit.dev/examples/agentic-coding-agent">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/gallery/agentic-coding-agent-dark.webp">
    <img src="docs/gallery/agentic-coding-agent-light.webp" alt="Coding session with project history, a proposed cart fix, subagent activity and a docked composer" width="100%">
  </picture>
</a>

| [Deep research](https://ui.makerkit.dev/examples/agentic-deep-research)                                                                                                                                                                                 | [Agent operations](https://ui.makerkit.dev/examples/agentic-agent-operations)                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/gallery/agentic-deep-research-dark.webp"><img src="docs/gallery/agentic-deep-research-light.webp" alt="Friday delivery report with margin estimates and source citations"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/gallery/agentic-agent-operations-dark.webp"><img src="docs/gallery/agentic-agent-operations-light.webp" alt="Background fulfillment tasks and a pending warehouse transfer"></picture> |

[`@makerkit/agentic`](components/agentic/README.md) · [Trip planner](https://ui.makerkit.dev/examples/agentic-trip-planner) · [Run the HTTP streaming example](examples/agentic-stream/README.md) · [Sessions](https://ui.makerkit.dev/examples/agentic-session-navigation) · [Composer](https://ui.makerkit.dev/examples/agentic-prompt-composer) · [Tool activity](https://ui.makerkit.dev/examples/agentic-tool-activity) · [Edit review](https://ui.makerkit.dev/examples/agentic-newsletter-edits)

[Browse all examples](https://ui.makerkit.dev/examples) · [Installation guides](https://ui.makerkit.dev/docs) · [Run the Astro website](site/README.md)

<details>
<summary>Try all 25 component families in the local explorer</summary>

[Start the explorer](#run-the-explorer) before opening these links.

| Component guide                                                 | Try in the explorer                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Forms](components/forms/README.md)                             | Render a [conversational survey](http://localhost:3100/#/forms/conversational%20survey) with recall and conditional questions.                                                                                                                                                         |
| [Form Studio](components/form-studio/README.md)                 | [Build a form](http://localhost:3100/form-studio), edit routes in Logic and test a publication.                                                                                                                                                                                        |
| [Submission management](components/form-review/README.md)       | [Review submissions](http://localhost:3100/form-review), compare corrections and inspect [response analytics](http://localhost:3100/#/form-review/response%20analytics).                                                                                                               |
| [Data Table](components/data-table/README.md)                   | Sort and edit [deals](http://localhost:3100/#/data-table/deals) inline.                                                                                                                                                                                                                |
| [Kanban](components/kanban/README.md)                           | Move [candidates](http://localhost:3100/#/kanban/recruiting) through hiring stages and require an offer before hiring.                                                                                                                                                                 |
| [Filters](components/filters/README.md)                         | Save and reuse conditions in a [customer directory](http://localhost:3100/#/filters/customers).                                                                                                                                                                                        |
| [Entity Picker](components/entity-picker/README.md)             | Assign an owner and link contacts to an [account](http://localhost:3100/#/entity-picker/account).                                                                                                                                                                                      |
| [Editable Properties](components/properties/README.md)          | Edit amounts and review changes to an [invoice](http://localhost:3100/#/properties/invoice%20review).                                                                                                                                                                                  |
| [Money Input](components/money-input/README.md)                 | Enter [localized amounts](http://localhost:3100/#/money-input/amounts) and submit exact minor units.                                                                                                                                                                                   |
| [Editor](components/editor/README.md)                           | Compose a [reply](http://localhost:3100/#/editor/deal%20activity) and mention a teammate.                                                                                                                                                                                              |
| [Inbox](components/inbox/README.md)                             | Assign a [conversation](http://localhost:3100/#/inbox/complete%20shared%20inbox), add a private note and reply to the customer.                                                                                                                                                        |
| [Activity Timeline](components/timeline/README.md)              | Read comments alongside field changes in [deal history](http://localhost:3100/#/timeline/deal%20history).                                                                                                                                                                              |
| [Notification Center](components/notification-center/README.md) | Filter an [inbox](http://localhost:3100/#/notification-center/full%20notification%20inbox) by topic and mark a selection as read.                                                                                                                                                      |
| [Calendar](components/calendar/README.md)                       | Schedule follow-ups on the [CRM calendar](http://localhost:3100/#/calendar/crm%20calendar).                                                                                                                                                                                            |
| [Import & Export](components/importer/README.md)                | Map CSV columns and fix rejected [contact records](http://localhost:3100/#/importer/crm%20contacts).                                                                                                                                                                                   |
| [File Manager](components/file-manager/README.md)               | Browse [project files](http://localhost:3100/#/file-manager/project%20files), review revisions and manage sharing.                                                                                                                                                                     |
| [Logic Engine](components/logic-engine/README.md)               | [Lead routing](http://localhost:3100/#/logic-engine/lead%20routing) · Order rules and test which outcome wins.                                                                                                                                                                         |
| [Integration Center](components/integration-center/README.md)   | [Workspace apps](http://localhost:3100/#/integration-center/workspace%20apps) · Connect workspace apps, check access and repair expired connections.                                                                                                                                   |
| [Document Builder](components/document-builder/README.md)       | [Client proposal](http://localhost:3100/#/document-builder/client%20proposal) · Compose reusable documents with ordered blocks and merge fields.                                                                                                                                       |
| [Global Search](components/global-search/README.md)             | Use [workspace search](http://localhost:3100/#/global-search/workspace%20search) to find records across sources and run actions with the keyboard.                                                                                                                                     |
| [AI Agentic](components/agentic/README.md)                      | Inspect a failing test with a [coding agent](http://localhost:3100/#/agentic/coding%20agent), compare reports in [deep research](http://localhost:3100/#/agentic/deep%20research) or manage concurrent jobs in [agent operations](http://localhost:3100/#/agentic/agent%20operations). |
| [Approvals](components/approvals/README.md)                     | Compare a [refund request](http://localhost:3100/#/approvals/refund%20requests) with the current record and explain a decision.                                                                                                                                                        |
| [Custom Dashboard](components/custom-dashboard/README.md)       | Arrange and configure widgets in a [sales workspace](http://localhost:3100/#/custom-dashboard/sales%20workspace).                                                                                                                                                                      |
| [Metrics](components/metrics/README.md)                         | Compare periods and inspect the deals behind a [sales chart](http://localhost:3100/#/metrics/sales%20overview).                                                                                                                                                                        |
| [Workflow Builder](components/workflow-builder/README.md)       | Edit a [lead routing rule](http://localhost:3100/#/workflow-builder/stack%20forms%20routing) and simulate both branches.                                                                                                                                                               |

</details>

See the [Forms walkthrough](docs/forms.md) for the local Stack setup and end-to-end test commands.

## Build with MakerKit starter kits

Use the MakerKit CLI from the kit root, even if the kit has a `components.json`. It reuses the kit’s `@kit/ui` controls. Running `shadcn add @makerkit/…` in a kit can prompt you to overwrite those controls and leave unresolved `@/components/…` imports.

Skip `plugins init` if you’ve already set it up. Check `plugins list` for the components available to your kit before adding them.

```sh
npx @makerkit/cli plugins init
npx @makerkit/cli plugins list
npx @makerkit/cli plugins add entity-picker
```

For the [company field](#3-render-the-field), import from `@kit/ui/plugins/entity-picker`. The kit provides the shared controls and theme.

In the [sales pipeline](previews/calendar/crm.tsx), choose **My open deals** in the table, switch to the board to check each deal’s stage, then schedule a follow-up on the calendar. All three views share the same records and filters.

[![Sales pipeline in dark mode with a monthly calendar and a daily agenda for meetings, follow-ups and expected closes](docs/artwork/pipeline.png)](previews/calendar/crm.tsx)

[See the light theme](docs/calendar/pipeline.png) · [Inspect a deal](docs/entity-picker/inspector.png) · [View the sales dashboard](docs/metrics/sales.jpg)

The CLI adds editable source under `packages/ui/src/plugins/<id>` and registers exports and runtime dependencies in `packages/ui/package.json`. Existing standalone installs keep their imports. Components use public `@kit/ui` controls such as Button, Select and Dialog. You supply the records and decide how edits are saved.

<details>
<summary>Show deal closing dates with <code>@kit/ui/plugins/calendar</code></summary>

Use `getEvent` to map your existing deal model to the calendar. The original deal stays available to event handlers.

```tsx
'use client';

import { Calendar } from '@kit/ui/plugins/calendar';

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

The full explorer runs in the **Next.js Supabase** kit. The [registry catalog](tools/component.mjs) lists kit versions and required UI exports for each package. Every component targets the same eight web kits. See [kit compatibility](docs/compatibility.md) for details.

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
| [Inbox](components/inbox/README.md)                | [Conversations and Shared Inbox](tools/inbox/reference.ts) route a support request from Forms and check for human takeover before an automated reply.                                   |
| [Calendar & Scheduling](docs/calendar.md)          | [Booking](examples/calendar/server.mts) finds openings, reserves a practitioner and a room together, and recovers a reservation after a lost response.                                  |
| [Import & Export](docs/importer.md)                | [Files, Imports and Data Exports](examples/importer/stack.mts) verify an upload, resume a failed batch and export an authorized snapshot.                                               |
| [Notification Center](docs/notification-center.md) | [Forms and Notifications](examples/notification-center/stack.mts) send reviewers an inbox item without exposing private answers. Reviewers can turn off email and keep the inbox alert. |
| [Metrics & Reporting](docs/metrics.md)             | [Usage Metering, Entitlements and Limits](examples/metrics/stack.mts) show daily usage alongside the plan allowance and remaining capacity.                                             |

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

### Local Void integration tests

From this repository, run `pnpm install:void /path/to/disposable-kit inbox custom-dashboard` to write the selected workspaces and their dependencies. Use `--all` instead of component names to include every private test fixture, including Form Studio. This uses the local registry builder and accepts either Void kit at any path. It does not exercise the public CLI or publish anything.

The command updates the web manifest, Tailwind sources and Vite configuration. It stops on an existing package or dependency. In the kit, run `pnpm install --no-frozen-lockfile` once and wait for it to finish. Import the components in your test page, then run `pnpm exec tsc -p apps/web --noEmit` and `pnpm exec vp test run apps/web/tests/guards`. Start with a fresh disposable copy for the next installation.

## License

MakerKit UI is available under the [MIT license](LICENSE). Keep the copyright and permission notice with copies of the source. MakerKit starter kits and third-party dependencies have their own licenses.

## Contributing

See the [extensibility standard and package guide](docs/component-authoring.md#extensibility-standard) to choose between a Base UI trigger, a content renderer and an app-defined rule. Each example keeps a working default caller.

Edit [component source](components) and [preview stories](previews) in this repository. The development server syncs changes into the host. To add a story, export an array of `{ name, render, prompt }` entries from `previews/<id>/stories.tsx`. Mention the exact `@kit/...` imports in the prompt so the explorer can group the required plugins in one CLI command. Restart the server after adding a new story file.

Run `pnpm build && pnpm api-report` to refresh the [API reference](docs/api), then `pnpm ready` to check the workspace.

Run `pnpm lint:void -f unix` to check every component’s source against the strict rules shared by both Void kits. CI runs this check on pull requests and pushes to `main` using the site’s public UI controls. The trusted `pnpm releasecheck` also runs it with the licensed host. To work on one component, run `pnpm exec vp lint --config tools/lint/void.vite.config.ts --deny-warnings components/inbox/src`.

[Host setup](docs/development.md) · [Component authoring](docs/component-authoring.md) · [Customer examples](docs/customer-customization.md) · [Testing](docs/testing.md)
