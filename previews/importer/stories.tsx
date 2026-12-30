'use client';
import { PagedMapping } from './dictionary';
import Contacts, { ContactImport, Workspace } from './index';
import { Lab } from './lab';
import { Migration } from './migration';
import { PagedReview } from './paged';
import Roster from './roster';
import { Tools } from './tools';

function story(name: string, Page: () => React.ReactNode, prompt: string) {
  return {
    name,
    ...(Page === Contacts ? { embed: ContactImport } : {}),
    prompt: 'Use @kit/importer. ' + prompt,
    render: () => (
      <div className="text-foreground mx-auto w-full max-w-5xl min-w-0 space-y-5 p-3 sm:p-6">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wide">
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
    'Shift roster',
    Roster,
    'Accept tab-separated staff shifts in ImportWizard.renderFile. Validate dates and scoped staff IDs. Resolve existing shifts with versioned decision bases. Revalidate before one atomic import and download the confirmed roster with toCsv.',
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
    'Paged mapping',
    PagedMapping,
    'Use ImportDialog templates and renderMapping with ValueMapper for paged source values. Verify all destination IDs and completeness server-side. Restore the scoped initialRequest and reconcile the original key before starting a new import.',
  ),
  story(
    'Paged decisions',
    PagedReview,
    'Use ImportDialog with a custom trigger and renderReviewBody. Fetch scoped rows by preview token, recheck off-page decision bases server-side and require a fresh checked token before import.',
  ),
  story(
    'Playground',
    Lab,
    'Compose independent transfer components over application-owned operations and history.',
  ),
];
