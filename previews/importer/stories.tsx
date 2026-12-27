'use client';
import Contacts, { ContactImport, Workspace } from './index';
import { Lab } from './lab';
import { Migration } from './migration';
import { Tools } from './tools';

function story(name: string, Page: () => React.ReactNode, prompt: string) {
  return {
    name,
    ...(Page === Contacts ? { embed: ContactImport } : {}),
    prompt: 'Use @kit/importer. ' + prompt,
    render: () => (
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5 p-3 text-foreground sm:p-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground">
            Import &amp; Export
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{name}</h2>
        </div>
        <Page />
      </div>
    ),
  };
}
const table =
  'Compose @kit/data-table with @kit/filters and preserve selection scope and exclusions.';
const review =
  'Use @kit/properties, @kit/entity-picker and @kit/money-input for corrections. Revalidate every edit. ';
export default [
  story(
    'CRM contacts',
    Contacts,
    'Use ImportWizard with external IDs, email matching and reviewed duplicates. ' +
      review +
      table,
  ),
  story(
    'CRM migration',
    Migration,
    'Use MigrationWizard with ordered files, server checkpoints and reconciliation.',
  ),
  story(
    'Inventory',
    () => <Workspace inventory />,
    'Match products by SKU, preserving zeros and monetary precision. ' +
      review +
      table,
  ),
  story(
    'Export center',
    () => <Workspace center />,
    'Use ExportDialog with authorized snapshots and streamed downloads. ' +
      table,
  ),
  story(
    'Internal Tools',
    Tools,
    'Adapt the optional modules to ImportDialog and ExportDialog. Keep fixed mappings, atomic defaults and usage checks.',
  ),
  story(
    'Playground',
    Lab,
    'Compose independent transfer components over application-owned operations and history.',
  ),
];
