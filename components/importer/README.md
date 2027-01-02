# Import, migrate and export data

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** React and `@kit/ui` for mapping columns, reviewing rows and tracking progress. Importer includes its own CSV parser and mapping logic.

Use this editable React 19 package for reviewed data transfers. Start with **ImportDialog** for an existing fixed file contract. Choose **ImportWizard** when people need to map their own headers, fix records or decide which matches to update. Use **MigrationWizard** for a server-directed sequence of files. Use **ExportDialog** for scoped downloads.

Try the full-page [growth dashboard example](https://ui.makerkit.dev/screens/analytics). Choose a date range, open Export and select the columns to download as CSV.

## Installation

Run `npx @makerkit/cli plugins add importer` at the kit root to install the source in `packages/ui/src/plugins/importer`. The host supplies React 19, React DOM, Tailwind scanning workspace source and public Button, Checkbox, Dialog, Input, Popover, Progress, Select and Table exports from `@kit/ui`. The package imports no database, storage, table engine or framework. Keep interactive callers inside a client boundary.

## Quick start

This complete fixed-column CSV example uses a local list. Save as a client component, choose a file whose first line is `Email` and check it. One invalid value blocks the entire import. Refreshing the page clears the list. Use application endpoints for durable work.

```tsx
'use client';

import { useMemo, useState } from 'react';

import {
  ImportDialog,
  defineImportFields,
  readCsv,
  transformValue,
  type ImportAdapter,
  type Preview,
  type PreviewRow,
} from '@kit/importer';

const fields = defineImportFields({
  email: { label: 'Email', type: 'email', required: true },
});

export default function Leads() {
  const [emails, setEmails] = useState<string[]>([]);
  const adapter = useMemo<ImportAdapter>(() => {
    let staged: Preview | undefined;
    return {
      scope: 'local-leads-v1',
      requestId: () => crypto.randomUUID(),
      maxBytes: 100000,
      async preview({ file }, { requestId, signal }) {
        const csv = await readCsv(file, { rows: 100, bytes: 100000 });
        signal.throwIfAborted();
        if (csv.headers.length !== 1 || csv.headers[0] !== 'Email') {
          throw Error('Expected Email');
        }
        const rows = csv.rows.map(([email = ''], i): PreviewRow => {
          const base = {
            id: String(i),
            file: file.name,
            row: i + 2,
            values: { email },
          };
          try {
            transformValue(fields.email, email);
            return { ...base, action: 'create' };
          } catch {
            return {
              ...base,
              action: 'rejected',
              issues: [
                {
                  field: 'email',
                  category: 'email',
                  message: 'Fix the email in the file.',
                },
              ],
            };
          }
        });
        const rejected = rows.filter((r) => r.action === 'rejected').length;
        staged = {
          token: requestId,
          mode: 'atomic',
          rows,
          counts: {
            total: rows.length,
            created: rows.length - rejected,
            rejected,
            updated: 0,
            unchanged: 0,
            pending: 0,
          },
        };
        return staged;
      },
      async start(token, { requestId }) {
        const plan = staged;
        if (!plan || token !== plan.token || plan.counts.rejected) {
          return { ok: false, message: 'Check your file again.' };
        }
        staged = undefined;
        const additions = plan.rows.map((r) => String(r.values.email));
        setEmails((current) => [...current, ...additions]);
        return {
          ok: true,
          value: { id: requestId, status: 'completed', receipt: plan },
        };
      },
    };
  }, []);
  return (
    <>
      <ImportDialog
        title="Import leads"
        fields={fields}
        adapter={adapter}
        readOnlyReview
      />
      <p>{emails.length} leads</p>
    </>
  );
}
```

## From a file to a reviewed import

A server or local adapter determines what each step can do. This client component adds flexible mappings, progress and exports to an application that supplies the adapters.

```tsx
'use client';
import {
  ImportWizard,
  ExportDialog,
  defineImportFields,
  type ImportAdapter,
  type ExportAdapter,
  type Run,
} from '@kit/importer';

const contacts = defineImportFields({
  external: { type: 'text', label: 'External ID', required: true },
  email: {
    type: 'email',
    label: 'Email',
    aliases: ['Work email'],
    transforms: ['trim', 'lower'],
    required: true,
  },
  stage: {
    type: 'select',
    label: 'Stage',
    options: [{ id: 'new', label: 'New', aliases: ['New lead'] }],
  },
  revenue: { type: 'currency', currency: 'USD', digits: 2, label: 'Revenue' },
  company: { type: 'relation', label: 'Company' },
});

export function Transfers(props: {
  incoming: ImportAdapter;
  outgoing: ExportAdapter;
  refresh: (run: Run) => void;
}) {
  return (
    <>
      <ImportWizard
        fields={contacts}
        adapter={props.incoming}
        onComplete={props.refresh}
      />
      <ExportDialog
        adapter={props.outgoing}
        columns={[
          { id: 'external', label: 'External ID', required: true },
          { id: 'email', label: 'Email' },
        ]}
      />
    </>
  );
}
```

1. Give the adapter a stable scope containing user, tenant, permissions and definition revisions. Change it to clear drafts and abort pending reads. Keep the same adapter resources throughout that scope. Give each new intent a unique request ID. Store the intent in the app before sending any write.
2. Omit `sample` for fixed mappings. Otherwise return ordered columns with representative strings and optional suggestions. A server reader can return a private reference to a verified upload. Exact mappings skip the column step unless `requireMapping` is set or you supply templates. A sample never authorizes execution.
3. A mapping is a positional array. An empty string still needs a decision. Null deliberately ignores a column. Match aliases without guessing between conflicting candidates. Supply reviewed templates to ColumnMapper and bind saved templates to the ordered headers and definition revision. Send only authorized definitions. Validate array length, allowed fields, conflicts and required fields server-side.
4. Return distinct sets and authoritative occurrence counts from `distinct`, or omit it. ValueMapper accepts repeated destinations and optional ignored values. For a large source dictionary use `renderMapping` to page and search inside the wizard. Omit counts for samples.
5. In `preview`, validate the complete file, corrections and decisions. Return an opaque token for those exact inputs, totals and a bounded set of authorized rows. Use `blocked` or a nonzero pending count for unresolved work outside the page. Provide a stable row ID across files. Rechecking an edit must create a fresh immutable stage when required. A known refusal returns a safe message. Never reflect storage errors or private diagnostics.
6. Choose mode `atomic` for a single transaction, `partial` for independently acceptable rows, or `batches` for independently committed groups. Supply optional acknowledgement text. Only the explicit start action may approve the token. Recheck file ownership, actor, policy, target and parent versions inside the write transaction. Validate against current business rules even when preview succeeded.
7. Return a complete receipt for an immediate import or a run ID and status. Save run IDs in the application using `onRunChange` or the adapter. Restore with `initialRun`. Dismissing ImportDialog discards an unsubmitted draft. Reopening the same mounted dialog keeps submitted work, pending lookups and receipts.

In **Shift roster**, `ImportWizard.renderFile` converts a small tab-separated spreadsheet into a CSV `File` with `toCsv` and calls `source.choose(file)`. The fixed columns keep staff IDs as text. The adapter checks dates, one shift per person per day and staff access. A changed shift needs an explicit decision bound to the previous shift, revision and incoming value. Use `onComplete` to offer the committed roster for download. For real schedules, authorize staff and recheck the revision under lock before applying the token.

## Templates and paged mapping

Choose an application source with `renderFile(source, dropzone)` on ImportWizard or ImportDialog. For example, an authenticated document picker can return a browser File and call `source.choose(file)`. Pass `undefined` to remove the file. The source exposes the selected file, `busy`, accepted extensions and MIME types in `accept`, `maxBytes` and the advisory `maxRows`. The wizard applies the same `importFileProblem(file, adapter)` checks as FileDropzone, keeps the previous file on rejection and asks before discarding a mapped file. Reading and approving remain separate actions. Revalidate the content on the server.

Use `renderColumns(columns, controls)` to add a supplier-specific mapping or replace ColumnMapper. It receives ordered `columns`, permitted `fields`, current `mapping`, `suggestions`, `busy`, the result of `checkMapping` in `check` and a `setMapping(mapping)` command. Send one entry per source position, including repeated headers. Use an empty string for an unresolved destination or null to ignore it. The wizard refuses unknown or restricted new targets and mismatched lengths. Continue still requires all required fields and no duplicated targets. Set `requireMapping` to show this step even for an exact mapping.

Both renderers can include their second argument to wrap the built-in control. Return `undefined` to keep it or `null` to omit it. Style `data-slot="import-file"` and `data-slot="import-columns"`. Keep async actions bound to the source or mapping supplied when they started. Late actions expire after a file, step, scope or draft change. In **Paged mapping**, try **Use latest delivery**, then **Read columns** and **Apply supplier aliases**. Choosing a local file while the delivery loads preserves that newer selection.

Pass `templates={[{ label: 'Supplier', mapping: ['product', 'category'] }]}` to either ImportWizard or ImportDialog. The built-in column mapper exposes them under Mapping options. The application selects templates for the ordered headers and current scope. Templates with a different column count are disabled. Changing a column mapping clears value choices and prompts before dropping corrections or decisions.

The **Paged mapping** example uses `renderMapping(mapping, controls)` for the Values step. Include `controls` to wrap the default mappers, return `undefined` to keep them or `null` to omit them. The wizard retains navigation, draft invalidation, confirmation and submission. A custom component can compose ValueMapper with application-owned paging and search.

```tsx
renderMapping={(mapping) => {
  const group = mapping.groups[0];
  if (!group || mapping.groups.length !== 1) return undefined;
  return (
    <ValueMapper
      values={page.values}
      options={group.options}
      value={mapping.draft.values[group.field] ?? {}}
      onChange={(values) => mapping.setValues(group.field, values)}
      page={page.navigation}
      onSearch={search}
      renderOption={(option) => option.label}
    />
  );
}}
```

Return a bounded source page and the permitted destination choices per field from `distinct`. Scope each subsequent read by upload, column mapping and access revision. Cancel or ignore late search responses. `setValues(field, values)` replaces that field's source map, including off-page choices. Preserve existing keys on edit. A blank ID means unresolved. Null requires `allowIgnore`. Unknown and restricted destinations are rejected. Use `busy` to disable custom actions. `ready` covers only the values supplied by `distinct`. `recheck()` requests a fresh preview when those values are mapped. It cannot approve an import. Validate every source and destination across **all** pages on the server and return a blocked or pending preview until complete.

## Review and approval

File, Match, Review and Confirm are the visible phases. Match groups Columns and Values. Fixed contracts can omit Match. The existing onStepChange events still distinguish the two mapping screens and report Progress and Results. Supply destination for the workspace and collection, adapter.maxRows for the advisory row limit, and sampleFile for an optional one-click example. FileDropzone accepts compact and label for a sequence of files. A rejected replacement preserves the selected file.

The Decisions panel opens on unresolved matches. Provide a safe row label, match.identifier and match.detail for context. Supply all authorized differences in match.changes, including clears. Use a distinct label and ID for each permitted choice. The optional choice outcome drives estimatedCounts while editing. Estimates cannot approve a write. The Corrections panel groups issues by row. The checked table and downloads represent the most recent server check. Partial imports may exclude invalid rows. An atomic run requires a clean report. An empty write set leaves confirmation disabled.

For each match return an opaque match.basis tied to the authorized source, permissions, matched target, version, dependency identities, and proposed changes. The wizard returns these as draft.decisionBases alongside draft.decisions. When checking a new draft, independently resolve each target. Only apply a decision if its basis still matches and the choice is still allowed. Otherwise return a review row with a fresh basis. Keep this validation on the server. Adapters without bases must expect decisions to be reset on correction. Always bind approval to the checked token. Changing mappings or starting over prompts before discarding work.

Return a known refusal with reason `'stale-preview'` when an optimistic version check fails without a write. The wizard clears approval and offers Check latest changes. A thrown submission still requires lookup of the original request. Do not classify a timeout as a known refusal.

Use formatImportValue in custom table cells and comparisons. Explicit field format overrides take precedence. The default resolves allowed categorical labels and displays currency from integer minor units using the declared digits. Keep source text and typed values separate. Supply onDownload for original rejected rows and optionally onDownloadCorrections for rejected rows with edits. Provide authorized, corrected source values in row.corrected to enable this option. The application must reauthorize download contents.

## Input and correction rules

The pure entry `@kit/importer/model` works in loaders. Use `ImportValues<typeof contacts>` for destination types. Text preserves leading zeros. Keep long identifiers as strings. Use explicit trim, case conversion, defaults or a registered `{ use: 'fullName' }` transformation. Its trusted callback receives the text and original row. Never evaluate expressions from a file. A custom parser and validation callback can enforce domain types. Reuse the same approved definitions and transform IDs at validation and commit.

Empty values use a declared default or null. An empty required field fails. Dates default to ISO calendar days. Declare DMY or MDY for slash dates and require an explicit offset on instants. Numbers accept one declared decimal separator and no grouping. Percentages remain percentage points. Currency produces safe integer minor units using the declared digit count and rejects excess precision. Declare boolean spellings and multi-select separators. Relations remain keys until the server resolves them.

Supply `renderEditor` to compose EditableCell and PropertyEditor, MoneyInput or a scoped EntityPicker. A correction changes a draft only. Bulk correction affects identical issues in the supplied file and page. For immutable source-only systems use `readOnlyReview`, download authorized rejects, correct the source and start again. Omit issue values to suppress inline correction. Show only allowed match choices. The app resolves selected records, rejected parents, ambiguous matches, owners and archived targets. Compare only authorized snapshots with PropertyChanges in `renderChanges`. Never infer a merge.

Use `renderTable` to render DataTable over the bounded rows. For server pagination compose ImportPreview with `page` and `onQuery` and keep filters and cursors in your app. Use `renderLayout` to wrap a step and `onStepChange` for navigation context.

### Custom review and dialog triggers

`renderReview(preview, draft)` still adds content. `renderReviewBody(review, panels)` replaces the review panels while the wizard owns totals, approval, pending work and recovery. Include `panels` to wrap the defaults, return `undefined` to keep them or `null` to hide them. `className` extends the wizard root. Target `data-slot="import-wizard"` and `data-slot="import-review-body"` for styling.

```tsx
'use client';
import { ImportDialog, type ImportAdapter } from '@kit/importer';
import { Button } from '@kit/ui/button';

export function DirectoryImport({ adapter }: { adapter: ImportAdapter }) {
  return (
    <ImportDialog
      title="Review contacts"
      trigger={
        <Button type="button" variant="outline">
          Update directory
        </Button>
      }
      fields={{ name: { label: 'Name', type: 'text' } }}
      adapter={adapter}
      renderReviewBody={(review, panels) => (
        <section>
          {panels}
          <Button type="button" disabled={review.busy} onClick={review.recheck}>
            Check current matches
          </Button>
        </section>
      )}
    />
  );
}
```

Both ImportDialog and ExportDialog accept the host DialogTrigger's Base UI `render` value as `trigger`. Pass one focusable element or a function that forwards all props, including the ref, to a single accessible button. The dialog handles keyboard activation and restores focus on close.

For a replacement like **Paged decisions** in the explorer, fetch only authorized rows for `review.preview.token`. Key page state by the token and ignore late responses. Read choices from `review.draft`. Call `review.decide(row, choiceId)` or pass `null` to clear. `review.correct?.(row, field, value)` accepts visible editable issues and is omitted with `readOnlyReview`. Disable inputs while `busy`. Changes set `dirty` and block approval until `recheck()` succeeds. Issue a new token for changed inputs.

Callbacks from an earlier review or mapping session expire when the draft, preview or available controls change. Take field definitions and choices from the latest authorized response. The built-in correction editor skips missing and restricted fields when you pass `fields`. A paged renderer can supply rows outside the sample, but it cannot replace the visible row’s decision basis, choices or editable issues.

The server must check decisions across the full file. Return `preview.checkedDecisions` with an `{ id, choice, basis }` entry for each accepted off-page decision. `reconcileDecisions` keeps only exact submitted choices with matching nonempty bases for absent rows. Visible rows take precedence, including newly restricted choices. Omit acknowledgements to retain the default behavior of dropping absent decisions. Return authoritative pending counts, reauthorize the plan on start and reject stale tokens before writing.

## Recovery and receipts

Return a known refusal as `{ ok: false, message }` only when no write occurred. A thrown submit indicates uncertainty and disables further submissions. Supply `lookup` to resolve the original request. Return null only after proving no write happened. Otherwise return the operation, or throw to remain uncertain. Never retry an unknown outcome with a fresh ID. Persist request identity outside React if the user can leave during submission.

For navigation, `onPendingRequest(scope, requestId)` receives each start, stop or resume key before dispatch. Store it synchronously under the authenticated import scope. The wizard passes `null` when the operation or its lookup reaches a known outcome. A lost response, dismissed dialog or unmount leaves the pending key intact. On remount pass `initialRequest={{ scope, requestId }}` alongside any known `initialRun`. Only a matching adapter scope restores the key. Check request calls `adapter.lookup` with that exact ID. Always reauthorize the receipt. The Paged mapping example keeps keys in memory for navigation within the story. An application that supports page reloads needs durable storage.

Use `status` for reads, `pollMs={0}` to turn off polling, and `subscribe` to invalidate reads from a query cache, SSE or another tab. Do not trust an event payload as authority. Use `command` only with explicit run capabilities. Requesting a stop leaves committed work intact. Use `onView` and `onDownload` for authorized record navigation and rejected rows. Receipts use full counters including skipped and pending rows. Supply `reconciled` only from the actual backend check.

For multiple files pass ordered MigrationStep entries with stable IDs and dependencies. The application supplies each preview, the combined run, staged names and any blocking reasons. Compose ColumnMapper in `renderStep` when mappings vary. Invalidate dependent previews on changes. Validate all tokens together on confirmation. The backend owns locks, ordering, child jobs, checkpoints and the final audit.

## Export the active list

ExportDialog accepts the same `onPendingRequest(scope, requestId)` and `initialRequest={{ scope, requestId }}` handoff for export requests and cancellations. Keep separate keys for each operation owner. Store the ID synchronously before sending and clear it on `null`. After navigation use `lookup` to check the original ID. The **Playground** ExportDialog example simulates a lost response, a workspace switch and a return to the original request.

If options refresh while the dialog is mounted, selection follows the original records, view revision or matching query and exclusions. The dialog asks for a new choice if the selection disappears. It omits withdrawn file options and blocks unavailable values until corrected. `exportScopeIndex` and `exportOptions` expose these rules for custom controls.

Own Filters above the table. Use one scoped selection and convert with `toBulkSelection`. Map explicit IDs to `ids`, the active page to `page`, and all matching to `matching` with the serialized query and compact exclusions. A saved view carries its ID and revision. Only offer `all` for the whole authorized collection. Change adapter scope with selection, filters, permissions and tenant. Never use page length as the matching count.

Supply only authorized export columns. Disabled columns are visible but unavailable. Required columns cannot be removed. Use presets for visible columns and named layouts. Omit columns for fixed server definitions. Supply only supported formats and options. Named options can represent headers, labels, time zones, raw or formatted values, filenames and relationship representation. The app validates each option. Capture the ordered field list and an authorized snapshot transactionally before scheduling a background request. Enforce limits in that transaction.

Return ready for an immediate download or queued for a worker. Only the Download button calls `download`. Stream private responses and recheck access. Never prefetch a usage-charging download URL. Treat unavailable as generic unless the server explicitly identifies expiry or cancellation. Request another export under a fresh identity.

## Transfer history

With a complete local list, TransferHistory puts items needing attention and active jobs first. For server pages, order and filter in the application. Pass page with onFilter and a stable statuses list for supported filters. Include activeCount in TransferStatus when the current page cannot determine the number of active jobs. Without that value a remote list omits the count. Use authorized IDs for open, resume and download callbacks.

## Privacy, performance and accessibility

FileDropzone selects files. The app separately uploads, verifies, stages and executes. File names, MIME types and client size checks are advisory. By default readCsv caps UTF-8 input at 2 MB, 10,000 data rows, 256 columns and 32,768 characters per cell. It rejects malformed quotes, extra cells and invalid encodings, skips blank lines and leaves short rows short. Source numbers refer to logical CSV records, not physical lines. Internal Tools and Stack may reject duplicate headers or short records. Use a bounded server reader or worker for larger files. JSON and spreadsheets require explicit adapter support. No XLSX parser is included.

Use toCsv for small exports. Formula-like text receives a protective apostrophe, including leading whitespace and controls. Pass genuine numbers as numbers. For Stack use the SDK's spreadsheet-safe policy. Do not log file data, include private values in URLs, persist drafts in browser storage or leave object URLs allocated. Authorize every read as well as writes. Treat all browser inputs as untrusted.

Keep visible labels, keyboard file selection, focus on step changes and live error messages. `TransferLabels.Provider` accepts a translation function. Use `<TransferLocale.Provider value="fr-FR">` for file sizes, review and receipt counts and export totals. Supply translated field names, messages and renderers from the app. Test long text, zoom, themes and assistive technology with your actual wrappers.

## Public API

| Export                                                                                                      | Purpose                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ImportWizard, ImportDialog                                                                                  | Shared guided flow and dialog presentation                              |
| ImportSource, ImportColumns, ImportMapping, ImportReview, importFileProblem                                 | Scoped wizard controls and advisory file checks                         |
| FileDropzone, ColumnMapper, ValueMapper                                                                     | Controlled input and mapping decisions                                  |
| ImportPreview, ValidationReview, DuplicateResolver                                                          | Sample, preview or receipt rows, corrections and authorized comparisons |
| ImportProgress, ImportResults, Totals                                                                       | Run status and reconciliation                                           |
| MigrationWizard, migrationReady                                                                             | Ordered file steps and local eligibility                                |
| ExportDialog, ColumnSelector, ExportProgress                                                                | Capability-driven configuration, ordering and delivery                  |
| TransferHistory, TransferStatus                                                                             | Application-supplied operations, filters, pages and actions             |
| TransferLabels, TransferLocale, useLabels                                                                   | Optional copy overrides                                                 |
| defineImportFields, availableFields, matchOption, suggestColumns, checkMapping, mappedValue, transformValue | Pure definition, matching and conversion utilities                      |
| readCsv, parseCsv, toCsv, approvable, reconciles, estimatedCounts, formatImportValue, selectColumns         | Bounded files, eligibility, count checks and column order               |

The client entry re-exports the pure model. Use the model entry for server-side utilities. The application owns the transport interfaces ImportAdapter and ExportAdapter. The host kit supplies UI primitives, theme and framework boundaries.
