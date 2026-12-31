# MakerKit UI changelog

## 1.0.0-alpha.0

**v1 Alpha** is the first public preview of MakerKit UI. Component APIs and installation steps may change before the stable release.

This preview includes 24 editable React component families under the MIT license. [Install a component](https://ui.makerkit.dev/docs) with shadcn Base UI or the MakerKit CLI, or copy the source into your app. Your app supplies the records, permissions and save handlers.

### What you can build

- **Agent workspaces.** Use [AI Agentic](https://ui.makerkit.dev/docs/agentic) to edit a plan and approve a patch in the [coding agent](https://ui.makerkit.dev/examples/agentic-coding-agent). The same collection powers [Deep Research](https://ui.makerkit.dev/examples/agentic-deep-research) for comparing cited reports, [Agent Operations](https://ui.makerkit.dev/examples/agentic-agent-operations) for managing concurrent jobs and a [trip planner](https://ui.makerkit.dev/examples/agentic-trip-planner) with undo.
  - **Queue follow-ups.** Edit or reorder [queued requests](https://ui.makerkit.dev/examples/agentic-request-queue) while the agent works. In the coding agent, collapse the list to save space or use **Hold queue** to pause upcoming requests without interrupting the current run.
  - **Answer questions.** Type `/ask` in the coding agent to try a [structured question](https://ui.makerkit.dev/examples/agentic-structured-question). Pick an option, choose **Enter custom text** or **Skip** an optional question. Switching between choices and text preserves both drafts.
  - **Spot hidden content.** `ScrollShadow` adds a subtle shadow only at edges with more content to scroll into view. The transcript, queue and session list use it by default.
  - **Reconnect a stream.** The [HTTP example](https://github.com/makerkit/ui/tree/main/examples/agentic-stream) shows how to resume after a disconnect and recover a missing approval receipt.
- **Sales pipelines.** Share [Filters](https://ui.makerkit.dev/docs/filters) and saved views across [Data Table](https://ui.makerkit.dev/docs/data-table), [Kanban](https://ui.makerkit.dev/docs/kanban) and [Calendar](https://ui.makerkit.dev/docs/calendar). Assign an owner with [Entity Picker](https://ui.makerkit.dev/docs/entity-picker) and edit deal values with [Properties](https://ui.makerkit.dev/docs/properties) and [Money Input](https://ui.makerkit.dev/docs/money-input).
- **Intake and approvals.** Collect answers in [Forms](https://ui.makerkit.dev/docs/forms) and compare revisions in [Form Review](https://ui.makerkit.dev/docs/form-review). Test routing rules in [Logic Engine](https://ui.makerkit.dev/docs/logic-engine), connect steps in [Workflow Builder](https://ui.makerkit.dev/docs/workflow-builder) and review proposed changes in [Approvals](https://ui.makerkit.dev/docs/approvals).
- **Customer support.** Triage conversations in [Inbox](https://ui.makerkit.dev/docs/inbox), compose replies with [Editor](https://ui.makerkit.dev/docs/editor), show record history with [Timeline](https://ui.makerkit.dev/docs/timeline) and surface requests in [Notification Center](https://ui.makerkit.dev/docs/notification-center).
- **Client workspaces.** Find records with [Global Search](https://ui.makerkit.dev/docs/global-search), draft proposals in [Document Builder](https://ui.makerkit.dev/docs/document-builder), organize revisions in [File Manager](https://ui.makerkit.dev/docs/file-manager) and manage connected apps in [Integration Center](https://ui.makerkit.dev/docs/integration-center).
- **Reporting.** Check incoming records in [Import & Export](https://ui.makerkit.dev/docs/importer), explore trends with [Metrics](https://ui.makerkit.dev/docs/metrics) and arrange widgets in [Custom Dashboard](https://ui.makerkit.dev/docs/custom-dashboard).

The [explorer](https://ui.makerkit.dev/examples) includes working examples and editable integration prompts. Each guide pairs a live preview with the React code that renders it.

### Upgrading from earlier builds

Both installation methods add editable source to your project. Save your local changes before updating, then compare the incoming files with your installed version and merge any customizations. Check the component guide for current imports and dependencies, then run your app’s type checks and tests.
