import { EntityMultiPicker, EntityPicker } from '@kit/entity-picker';
const source = {
  options: [{ code: 'a', cost: 3 }],
  getId: (r: { code: string }) => r.code,
  getLabel: (r: { cost: number }) => String(r.cost),
  label: 'Cost',
};
export const examples = [
  <EntityPicker
    {...source}
    required
    onChange={(id) => id.toUpperCase()}
    renderOption={(r) => r.cost}
  />,
  <EntityPicker {...source} onChange={(id) => id?.trim()} />,
  <EntityMultiPicker
    {...source}
    onChange={(ids) => ids.map((s) => s.trim())}
  />,
  // @ts-expect-error Remote options are exclusive with local options
  <EntityPicker
    {...source}
    loadOptions={async () => ({ options: [] })}
    onChange={() => {}}
  />,
  // @ts-expect-error Required fields cannot clear
  <EntityPicker {...source} required clearable onChange={() => {}} />,
  // @ts-expect-error IDs must be strings
  <EntityMultiPicker {...source} value={[1]} onChange={() => {}} />,
];

type Part = { sku: string; description: string };

const skuSource = {
  getId: (item: Part) => item.sku,
  getLabel: (item: Part) => item.description,
  loadOptions: async () => ({
    options: [{ sku: 'A100', description: 'Cable' }],
    nextCursor: '2',
  }),
  label: 'Part',
};
export const asyncExamples = [
  <EntityPicker
    {...skuSource}
    scopeKey="stock:1"
    onChange={(id) => id?.toLowerCase()}
    renderValue={(item) => item.sku}
  />,
  // @ts-expect-error remote requests require a scope
  <EntityPicker {...skuSource} onChange={() => {}} />,
  <EntityPicker
    {...source}
    required
    value={null}
    onChange={(id) => id.toUpperCase()}
  />,
  // @ts-expect-error a scalar handler cannot receive an array
  <EntityMultiPicker {...source} onChange={(id: string) => id.trim()} />,
];

export const remoteMatcher = (
  // @ts-expect-error matching is owned by the remote service when using loaders
  <EntityPicker
    {...skuSource}
    scopeKey="stock:1"
    matches={() => true}
    onChange={() => {}}
  />
);
