import {
  ImportWizard,
  ExportDialog,
  ColumnMapper,
  defineImportFields,
  type ImportValues,
  type ImportAdapter,
  type ExportAdapter,
} from '@kit/importer';
const contact = defineImportFields({
  name: { label: 'Name', type: 'text', required: true },
  status: {
    label: 'Stage',
    type: 'select',
    options: [{ id: 'new', label: 'New' }],
  },
  code: {
    label: 'Code',
    type: 'custom',
    parse: (s: string) => Number(s),
    required: true,
  },
  internal: { label: 'Hidden', type: 'text', restricted: true },
});

type Assert<T extends true> = T;
type Row = ImportValues<typeof contact>;
export type Inference = [
  Assert<Row['name'] extends string ? true : false>,
  Assert<Row['status'] extends 'new' | null ? true : false>,
  Assert<Row['code'] extends number ? true : false>,
  Assert<'internal' extends keyof Row ? false : true>,
];
export const importer = (adapter: ImportAdapter) => (
  <ImportWizard fields={contact} adapter={adapter} />
);
export const exporter = (adapter: ExportAdapter) => (
  <ExportDialog adapter={adapter} />
);
export const customized = (adapter: ImportAdapter) => (
  <ImportWizard
    fields={contact}
    adapter={adapter}
    renderReviewBody={({ busy, dirty, recheck }, panels) => (
      <section>
        {panels}
        <button disabled={busy || !dirty} onClick={recheck}>
          Check
        </button>
      </section>
    )}
  />
);
export const customExporter = (adapter: ExportAdapter) => (
  <ExportDialog
    adapter={adapter}
    trigger={(props) => <button {...props}>Save CSV</button>}
  />
);
export const inventory = (
  <ColumnMapper
    columns={[{ header: 'SKU' }]}
    fields={{ sku: { type: 'text', label: 'SKU' } }}
    value={['sku']}
    onChange={() => {}}
  />
);
