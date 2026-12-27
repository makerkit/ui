# Importer design

## What the existing applications teach us

Internal Tools declares optional modules. Its CRM scenario matches unique external keys within the team, resolves links before writing, checks active owners by email and enforces workflow transitions. Historical status placement is a special create path. Keep those checks in record-import, import-resolve, import-rows and import-write. The shared CSV reader and writer are a useful bounded baseline. Adapt them for positional duplicate headers and strict text limits. Preserve fixed-map refusals in the existing routes.

| Source                                                               | Customer experience                                                                                                                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ImportDialog, formats, mapping and report                            | FileDropzone, ColumnMapper, ValueMapper and ValidationReview replace a single flat report. Fixed configuration can bypass mapping entirely.                |
| Keys, links, unchanged and totals services                           | ImportPreview and DuplicateResolver show only authorized choices, corrections and differences.                                                             |
| Import runs, job and audit                                           | Confirmation separates file atomicity from partial acceptance. ImportProgress distinguishes queued, stalled and failed. ImportResults uses the actual run. |
| Migration config, chunk schema, ledger, preview, advance and receipt | MigrationWizard displays the ordered steps and existing checkpoints. Keep the current tables, attempt history, job and acting user checks.                 |
| ExportLink, record export and usage audit                            | ExportDialog offers only supported scopes and formats. Preserve list search parameters. Only a user action may trigger the charged GET.                    |

## Contract

Ship editable React components from @kit/importer and pure types, positional mapping, conversions, CSV and receipt helpers from @kit/importer/model. Use host controls for the compact path. A caller can compose Data Table, Properties, Money Input and Entity Picker in review, and own Filters above a results table. Editor's attachment tray depends on message draft semantics. Keep file input independent. Use existing operation summaries instead of manufacturing timeline events.

File → optional columns → optional distinct values → checked preview → confirmation → run → receipt. Draft corrections and match choices require a fresh preview. Bind approval to a server token and stable request ID. A status read never starts a job. On an uncertain write, look up the existing request before doing anything else. Key client state by actor, tenant, permission and definition revision.

Export configuration → authorized snapshot request → queued → ready or failed. Keep cancellation confirmation and unavailable responses distinct. The host may instead download directly. Transfer history is an application query.

## Processing

Stack Imports owns staged UTF-8 CSV, acyclic dependencies, preview, transactional batches, addresses and reconciliation. Files verification precedes staging. The application owns snapshot and domain tables, reauthorization, scheduling, quota, mapping compilation, corrections and optional notifications. Data Exports owns bounded parts and download authorization hooks. Keep SDK examples outside registry files. No new queue, database schema for Internal Tools, or generic merge engine.

Only small files use whole-file decoding. Limit bytes, cells, columns and rows. Use server or worker sampling and server-paged receipts for larger inputs. Never count from a sample. JSON is adapter-specific. XLSX requires an external reader. Browser examples simulate the server and never prove worker throughput.
