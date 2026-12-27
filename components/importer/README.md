# Import, migrate and export data

Use this editable React 19 package for reviewed data transfers. Start with **ImportDialog** for an existing fixed file contract. Choose **ImportWizard** when people need to map their own headers, fix records or decide which matches to update. Use **MigrationWizard** for a server-directed sequence of files. Use **ExportDialog** for scoped downloads.

## Installation

The private `importer` registry item installs into `packages/importer`. Add `"@kit/importer": "workspace:*"` to the consuming app. After registry release the intended CLI command is `npx @makerkit/cli plugins add importer`. Check availability before use. The host supplies React 19, React DOM, Tailwind scanning workspace source and public Button, Checkbox, Dialog, Input, Popover, Progress, Select and Table exports from `@kit/ui`. The package imports no database, storage, table engine or framework. Keep interactive callers inside a client boundary.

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
2. Omit `sample` for fixed mappings. Otherwise return ordered columns with representative strings and optional suggestions. A server reader can return a private reference to a verified upload. Exact mappings skip the column step unless `requireMapping` is set. A sample never authorizes execution.
3. A mapping is a positional array. An empty string still needs a decision. Null deliberately ignores a column. Match aliases without guessing between conflicting candidates. Supply reviewed templates to ColumnMapper and bind saved templates to the ordered headers and definition revision. Send only authorized definitions. Validate array length, allowed fields, conflicts and required fields server-side.
4. Return distinct sets and authoritative occurrence counts from `distinct`, or omit it. ValueMapper accepts repeated destinations and optional ignored values. For a large dictionary use its standalone `page` and `onSearch` props and store decisions in the application. Omit counts for samples.
5. In `preview`, validate the complete file, corrections and decisions. Return an opaque token for those exact inputs, totals and a bounded set of authorized rows. Use `blocked` or a nonzero pending count for unresolved work outside the page. Provide a stable row ID across files. Rechecking an edit must create a fresh immutable stage when required. A known refusal returns a safe message. Never reflect storage errors or private diagnostics.
6. Choose mode `atomic` for a single transaction, `partial` for independently acceptable rows, or `batches` for independently committed groups. Supply optional acknowledgement text. Only the explicit start action may approve the token. Recheck file ownership, actor, policy, target and parent versions inside the write transaction. Validate against current business rules even when preview succeeded.
7. Return a complete receipt for an immediate import or a run ID and status. Save run IDs in the application using `onRunChange` or the adapter. Restore with `initialRun`. Closing a dialog can discard local state. Reopen from your server before retrying.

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

Use `renderTable` to render DataTable over the bounded rows. For server pagination compose ImportPreview with `page` and `onQuery` and keep filters and cursors in your app. Use `renderReview` for a separate paged review, or control the entire sequence with standalone components. Use `renderLayout` to wrap a step and `onStepChange` for navigation context.

## Recovery and receipts

Return a known refusal as `{ ok: false, message }` only when no write occurred. A thrown submit indicates uncertainty and disables further submissions. Supply `lookup` to resolve the original request. Return null only after proving no write happened. Otherwise return the operation, or throw to remain uncertain. Never retry an unknown outcome with a fresh ID. Persist request identity outside React if the user can leave during submission.

Use `status` for reads, `pollMs={0}` to turn off polling, and `subscribe` to invalidate reads from a query cache, SSE or another tab. Do not trust an event payload as authority. Use `command` only with explicit run capabilities. Requesting a stop leaves committed work intact. Use `onView` and `onDownload` for authorized record navigation and rejected rows. Receipts use full counters including skipped and pending rows. Supply `reconciled` only from the actual backend check.

For multiple files pass ordered MigrationStep entries with stable IDs and dependencies. The application supplies each preview, the combined run, staged names and any blocking reasons. Compose ColumnMapper in `renderStep` when mappings vary. Invalidate dependent previews on changes. Validate all tokens together on confirmation. The backend owns locks, ordering, child jobs, checkpoints and the final audit.

## Export the active list

Own Filters above the table. Use one scoped selection and convert with `toBulkSelection`. Map explicit IDs to `ids`, the active page to `page`, and all matching to `matching` with the serialized query and compact exclusions. A saved view carries its ID and revision. Only offer `all` for the whole authorized collection. Change adapter scope with selection, filters, permissions and tenant. Never use page length as the matching count.

Supply only authorized export columns. Disabled columns are visible but unavailable. Required columns cannot be removed. Use presets for visible columns and named layouts. Omit columns for fixed server definitions. Supply only supported formats and options. Named options can represent headers, labels, time zones, raw or formatted values, filenames and relationship representation. The app validates each option. Capture the ordered field list and an authorized snapshot transactionally before scheduling a background request. Enforce limits in that transaction.

Return ready for an immediate download or queued for a worker. Only the Download button calls `download`. Stream private responses and recheck access. Never prefetch a usage-charging download URL. Treat unavailable as generic unless the server explicitly identifies expiry or cancellation. Request another export under a fresh identity.

## Transfer history

With a complete local list, TransferHistory puts items needing attention and active jobs first. For server pages, order and filter in the application. Pass page with onFilter and a stable statuses list for supported filters. Include activeCount in TransferStatus when the current page cannot determine the number of active jobs. Without that value a remote list omits the count. Use authorized IDs for open, resume and download callbacks.

## Privacy, performance and accessibility

FileDropzone selects files. The app separately uploads, verifies, stages and executes. File names, MIME types and client size checks are advisory. By default readCsv caps UTF-8 input at 2 MB, 10,000 data rows, 256 columns and 32,768 characters per cell. It rejects malformed quotes, extra cells and invalid encodings, skips blank lines and leaves short rows short. Source numbers refer to logical CSV records, not physical lines. Internal Tools and Stack may reject duplicate headers or short records. Use a bounded server reader or worker for larger files. JSON and spreadsheets require explicit adapter support. No XLSX parser is included.

Use toCsv for small exports. Formula-like text receives a protective apostrophe, including leading whitespace and controls. Pass genuine numbers as numbers. For Stack use the SDK's spreadsheet-safe policy. Do not log file data, include private values in URLs, persist drafts in browser storage or leave object URLs allocated. Authorize every read as well as writes. Treat all browser inputs as untrusted.

Keep visible labels, keyboard file selection, focus on step changes and live error messages. TransferLabels.Provider accepts a translation function. Supply translated field names, messages and renderers from the app. Test long text, zoom, themes and assistive technology with your actual wrappers.

## Public API

| Export                                                                                                      | Purpose                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ImportWizard, ImportDialog                                                                                  | Shared guided flow and dialog presentation                              |
| FileDropzone, ColumnMapper, ValueMapper                                                                     | Controlled input and mapping decisions                                  |
| ImportPreview, ValidationReview, DuplicateResolver                                                          | Sample, preview or receipt rows, corrections and authorized comparisons |
| ImportProgress, ImportResults, Totals                                                                       | Run status and reconciliation                                           |
| MigrationWizard, migrationReady                                                                             | Ordered file steps and local eligibility                                |
| ExportDialog, ColumnSelector, ExportProgress                                                                | Capability-driven configuration, ordering and delivery                  |
| TransferHistory, TransferStatus                                                                             | Application-supplied operations, filters, pages and actions             |
| TransferLabels, useLabels                                                                                   | Optional copy overrides                                                 |
| defineImportFields, availableFields, matchOption, suggestColumns, checkMapping, mappedValue, transformValue | Pure definition, matching and conversion utilities                      |
| readCsv, parseCsv, toCsv, approvable, reconciles, estimatedCounts, formatImportValue, selectColumns         | Bounded files, eligibility, count checks and column order               |

The client entry re-exports the pure model. Use the model entry for server-side utilities. The application owns the transport interfaces ImportAdapter and ExportAdapter. The host kit supplies UI primitives, theme and framework boundaries.
