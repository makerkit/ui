# Working in MakerKit UI

- Read the matching components/<id>/README.md, src/index.ts and model tests. Use @kit/data-table for business lists. Keep TanStack ColumnDef and stable getRowId. Use host Select, Dialog and Button through public exports. Use local row models only for complete data. Pass cursor or offset destinations for server pages.
- Scope all-matching selection to actor, tenant, permissions and filters. Send compact exclusions, reauthorize and resolve on the server. Test pending writes, stale edits, mobile layouts and measured pins. Keep query state and mutations in the app.
- Use @kit/filters for reusable conditions or saved views. Declare stable fields with defineFilters, keep one useFilters owner above Table and Board, and use @kit/filters/model for server validation. Compile complete local lists only. Apply authorized filters before counts and paging on the server. Check ownership and revision on writes. Preserve unavailable definitions for recovery.
- Use @kit/properties for PropertyList display, EditableProperty saves, controlled PropertyEditor inputs and changed-only PropertyForm writes. Use PropertyChanges for authorized review. Keep categorical IDs local and compose remote Entity Picker controls. Declare currency units and dateTime zones, key scope by record and access revision, pass the captured version and refetch uncertain writes.
- Use @kit/entity-picker for record IDs, AssigneePicker for eligible owners and RelatedEntities for links. Supply getId/getLabel, stable scoped loaders and a batch resolver. Preserve missing IDs. Pass name for forms, edit drafts in EditableCell.renderInput and keep card actions beside the drag handle. Reauthorize writes and review customer edits against their bases.
- Use host Textarea for plain text, @kit/editor Composer for messages, RichTextEditor for formatted fields and @kit/editor/render for display. Keep JSON canonical, key sessions by record and access scope, and validate documents and reauthorize every reference server-side. Use native Lexical extensions only for additional editor behavior.
- Use @kit/timeline ActivityTimeline for record history, ActivityFeed across records, Comment for a message and CommentThread for one level of replies. Preserve server order, stable IDs and redactions. Use typed renderers for app events, PropertyChanges for authorized snapshots and Composer for scoped drafts. Reconcile by request ID and refetch unknown writes.
- Use @kit/notification-center for recipient attention and topic preferences. Keep Timeline for record history and Composer for replies. Preserve existing notification services and distinguish dismissal from read receipts. Scope requests by tenant, recipient and access revision. Reauthorize destinations, merge changed channels under lock and refetch unknown writes.
- Use @kit/workflow-builder for automation graphs and resource transitions. Register versioned app steps with stable port IDs. Key drafts by access scope and revision. Validate against an authorized server catalog with @kit/workflow-builder/model, pin published snapshots, use the existing transition service and keep simulation free of side effects.
- Use @kit/inbox/conversation for a discussion, @kit/inbox for staff queues and @kit/inbox/chat for participant support. Use Timeline for activity history, Editor Composer for standalone input and Notification Center where available for recipient alerts. Bind managed writes to Shared Inbox. Keep suggestions outside history and return only authorized messages and files to each audience.
- Reuse Kanban for paged, ordered records under user-defined stages. Supply card components and stage rules from the app. Keep editable source in components, never edit hosts or artifacts to fix a test.
- Select a reference kit with `pnpm host --host next-supabase`. Use only public @kit/ui exports. One-way sync and the editor mapping are for development. Customers receive packages/<id> from a registry item. Until release, verify installation with `pnpm test:consumer`. Never run public install or publish flows on a customer's behalf.
- Strict ESM TypeScript, explicit state owners, no private aliases or copied primitives. Keep the client boundary. Server writes must recheck actor, scope, record version, neighbors and permissions transactionally. Pass the request ID through retries and reconcile by revision. Refetch uncertain writes.
- Use renderCard for app actions and beforeMove for input. Keep getId stable. Test ordinary, denied and pending moves, rollback over fresh props and keyboard + touch. Preserve customer files with three-way review. Never apply a missing base or deletion automatically.
- Read docs/review.md. Use the pinned tools. Refresh declarations with `pnpm build && pnpm api-report`, record visible changes in .changeset, then run `pnpm ready`. Release evidence requires `pnpm releasecheck`. Keep originals read-only and licensed files private.

# IMPORTANT — Development efficiency and disk usage

Minimize disk usage, repository copies, dependency installations
and unnecessary build artifacts throughout this task.

We have existing development hosts and installed dependencies.

Reuse them.

This instruction overrides any conflicting testing, verification
or compatibility requirements elsewhere in this prompt or in
the repository's general development guidance.

## 1. Single development host

Use ONE representative development host:

hosts/next-supabase

This host already exists and matches the pinned revision.

Reuse the existing checkout throughout development, testing,
previews and browser verification.

Do not create additional host directories.

Do not create:

- Additional kit clones
- Git worktrees
- Timestamped host copies
- Per-component host copies
- Per-test host copies
- Temporary consumer repositories
- Separate upgrade verification repositories
- Duplicate dependency trees
- Additional copies of the CLI
- Additional copies of the codemods
- Additional copies of Stack

Do not copy node_modules, .next, dist or build caches between
directories.

Inspect the existing tooling before running commands that may
create additional checkouts.

Prefer the existing shared component explorer.

Use:

HOST_FOLDER=next-supabase pnpm dev --host next-supabase

Do not use --component if it results in creating a separate
host directory.

Reuse the same running development server whenever possible.

Do not repeatedly reinstall dependencies or restart the entire
development environment after every small change.

## 2. Cross-kit compatibility

Design the components to work across the supported MakerKit kits.

However, only execute the component inside the existing
Next.js Supabase development host.

For other kits, perform static inspection where useful:

- Read their existing package manifests.
- Inspect public @kit/ui exports.
- Compare relevant component APIs.
- Identify incompatible assumptions.

Do not clone, install, build or start other kits.

Do not execute the complete compatibility matrix.

Document any unverified compatibility assumptions.

We can perform broader compatibility testing separately when
preparing a coordinated release.

## 3. Verification

Prioritize:

- Focused unit tests
- TypeScript checks
- Component model tests
- Focused browser tests
- Accessibility checks
- Visual inspection
- Real Stack integration tests
- One representative host integration

Use the existing workspace and existing dependencies.

Run the appropriate lightweight verification commands, including:

pnpm build
pnpm api-report
pnpm ready

Run focused Playwright tests for the importer using the already
running development host.

Do not run:

pnpm test:consumer
pnpm test:compatibility
pnpm releasecheck

Do not invoke tools/matrix.mjs or other verification scripts
that create additional repositories or disposable host copies.

Do not run unrelated browser suites, unrelated upgrade tests or
production builds for every component.

Do not perform repeated full production builds during development.

One final production build of the representative host is
sufficient if needed.

## 4. Stack integration testing

Reuse the existing Stack checkout:

/Users/giancarlo/Code/stack

Use the existing built SDKs, installed packages or supported
workspace development mechanisms.

Use the existing PGlite-backed Stack testing implementations
for import and export integration tests.

Reuse a disposable database between related tests with appropriate
state isolation.

Do not create a separate application repository merely to
demonstrate the Stack integration.

Keep the reference integration and fixtures within the existing
MakerKit UI workspace.

## 5. Registry verification

Implement the registry metadata and package integration properly.

Verify:

- Generated registry files
- Manifest correctness
- Public exports
- Required host UI exports
- Dependency declarations
- Package contents
- Generated API declarations
- Integration with the existing development host

Do not create separate consumer checkouts for registry installation
or upgrade rehearsals.

Leave clean-consumer installation, release-matrix verification
and upgrade rehearsals to a separate release verification task.

Clearly distinguish implemented registry support from verified
production installation.

## 6. Disk usage and artifacts

Keep generated artifacts small.

Avoid unnecessary:

- Screenshots
- Videos
- Playwright traces
- Large synthetic CSV files
- Cached build directories
- Generated database copies
- Duplicate test fixtures
- Temporary package archives

Generate large performance datasets programmatically in memory
or through bounded generators.

Reuse existing artifacts where appropriate.

Keep only representative screenshots of the main workflows.

Clean up temporary files created specifically during this task
once they are no longer needed.

Do not delete existing user files, other agents' work, existing
host directories or shared dependency caches.

## 7. Completion criteria

The task is complete when:

- The component family is implemented.
- The public APIs are documented.
- The existing explorer contains working interactive previews.
- Unit and TypeScript tests pass.
- Focused browser tests pass on the existing development host.
- The real Stack reference integrations have been exercised.
- Registry artifacts generate correctly.
- The rendered result has been visually reviewed.
- No unnecessary repository copies have been created.

Report broader compatibility and clean-install verification as
deferred.

Do not treat the intentionally excluded release matrix as an
implementation blocker.

Prioritize meaningful verification, efficient development and
minimal local disk usage.
