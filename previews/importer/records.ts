import {
  defineImportFields,
  formatImportValue,
  readCsv,
  transformValue,
  toCsv,
  type Fields,
  type Draft,
  type Preview,
  type PreviewRow,
  type Run,
  type ImportAdapter,
  type Value,
  type Issue,
} from '@kit/importer/model';

import { companies, owners, type RecordRow } from './table';

const stages = [
  { id: 'new', label: 'New', aliases: ['New lead'] },
  { id: 'demo', label: 'Demo' },
  { id: 'won', label: 'Won', aliases: ['Closed won'] },
];

const money = { type: 'currency', currency: 'USD', digits: 2 } as const;
export const contactFields = defineImportFields({
  name: {
    type: 'text',
    label: 'First name',
    aliases: ['Given name'],
    required: true,
    transforms: ['trim'],
  },
  last: { type: 'text', label: 'Last name', aliases: ['Surname'] },
  email: {
    type: 'email',
    label: 'Email',
    required: true,
    transforms: ['trim', 'lower'],
  },
  phone: { type: 'phone', label: 'Phone' },
  company: {
    type: 'relation',
    label: 'Company',
    format: (v) => companies.find((c) => c.id === v)?.label ?? '—',
  },
  owner: {
    type: 'relation',
    label: 'Owner email',
    format: (v) => owners.find((c) => c.id === v)?.label ?? '—',
  },
  stage: {
    type: 'select',
    label: 'Pipeline stage',
    aliases: ['Lifecycle'],
    options: stages,
    required: true,
  },
  amount: { ...money, label: 'Annual revenue' },
  tags: { type: 'multiline', label: 'Tags' },
  created: { type: 'date', label: 'Created date' },
  external: { type: 'text', label: 'External ID', required: true },
});
export const productFields = defineImportFields({
  sku: { type: 'text', label: 'SKU', required: true },
  name: { type: 'text', label: 'Product name', required: true },
  category: { type: 'text', label: 'Category' },
  amount: { ...money, label: 'Price', required: true },
  stock: {
    type: 'integer',
    label: 'Stock',
    required: true,
    validate: (v) => (Number(v) < 0 ? 'Stock cannot be negative' : undefined),
  },
  supplier: { type: 'text', label: 'Supplier' },
  available: { type: 'boolean', label: 'Available', yes: ['Yes'], no: ['No'] },
});
export const exampleContacts = toCsv([
  [
    'Given name',
    'Surname',
    'Email',
    'Phone',
    'Company',
    'Owner email',
    'Lifecycle',
    'Annual revenue',
    'Tags',
    'Created date',
    'External ID',
    'Legacy note',
  ],
  [
    'Ada',
    'Lin',
    'ada@studio.test',
    '0201',
    'Sora',
    'ava@studio.test',
    'Closed won',
    '24000',
    'Partner',
    '2026-02-10',
    '001',
    'North',
  ],
  [
    'Jo',
    'Smith',
    'jo@studio.test',
    '0202',
    'Acme, Inc.',
    'ava@studio.test',
    'New lead',
    '12500.50',
    'New\nPriority',
    '2026-01-01',
    '002',
    'West',
  ],
  [
    'May',
    'Tan',
    'may@studio.test',
    '',
    'Unknown',
    'eli@studio.test',
    'Demo booked',
    '1200',
    '',
    '2026-03-01',
    '003',
    '',
  ],
  [
    'Max',
    'Roy',
    'not-an-email',
    '',
    'Sora',
    'unknown',
    'New lead',
    '10.125',
    '',
    '01/02/2027',
    '004',
    '',
  ],
  ['Sam', 'Blue', '', '', 'Sora', '', 'New lead', '0', '', '', '005', ''],
  [
    'Joseph',
    'Smith',
    'jo@studio.test',
    '',
    '',
    '',
    'New lead',
    '10',
    '',
    '',
    '006',
    '',
  ],
]);
export const exampleProducts = toCsv([
  [
    'SKU',
    'Product name',
    'Category',
    'Price',
    'Stock',
    'Supplier',
    'Available',
  ],
  ['0001', 'Merino scarf', 'Apparel', '49.95', '14', 'North', 'Yes'],
  ['0002', 'Linen throw', 'Home', '80.123', -3, 'West', 'No'],
  ['0003', 'Canvas bag', 'Accessories', '20.05', '24', 'North', 'Yes'],
]);
export function counts(rows: readonly PreviewRow[]) {
  const count = (action: PreviewRow['action']) =>
    rows.filter((row) => row.action === action).length;

  return {
    total: rows.length,
    created: count('create'),
    updated: count('update'),
    unchanged: count('unchanged'),
    rejected: count('rejected'),
    skipped: count('skip'),
    pending: count('review'),
  };
}

export function reviewRows(
  fields: Fields,
  source: string[][],
  draft: Draft,
  records: RecordRow[],
  inventory: boolean,
  basisFor: (key: string) => string = () => crypto.randomUUID(),
) {
  const seen = new Map<
    string,
    { row: number; values: Record<string, Value> }
  >();

  return source.map((cells, i): PreviewRow => {
    const row = i + 2,
      id = String(row);

    const values: Record<string, Value> = {},
      original: Record<string, string> = {},
      issues: Issue[] = [];

    for (const [key, field] of Object.entries(fields)) {
      const raw = cells[draft.mapping.indexOf(key)] ?? '';
      original[key] = raw;
      const value = draft.corrections[id]?.[key] ?? raw;

      try {
        const result = transformValue(
          field,
          value,
          cells,
          {},
          draft.values[key],
        );

        values[key] = result;

        if (
          result &&
          field.type === 'relation' &&
          !(key === 'owner' ? owners : companies).some((o) => o.id === result)
        )
          throw Error('Choose an available ' + key);
      } catch (error) {
        issues.push({
          field: key,
          value,
          category: field.type,
          message: error instanceof Error ? error.message : 'Check this value',
        });
      }
    }

    const base = {
      file: draft.file.name,
      row,
      id,
      original,
      corrected: { ...original, ...draft.corrections[id] },
      issues,
      values,
      label: [values.name, values.last].filter(Boolean).join(' '),
    };

    const key = String(inventory ? values.sku : values.email);
    const external = String(inventory ? values.sku : values.external);

    const current = records.find((r) =>
      inventory ? r.id === key : r.email === key,
    );

    const repeated = seen.get('key:' + key) ?? seen.get('id:' + external);

    if (
      !issues.length &&
      !repeated &&
      records.some((r) => r.id === external && r !== current)
    ) {
      issues.push({
        field: 'external',
        category: 'conflict',
        message: 'This external ID belongs to another record.',
      });
    }

    if (issues.length) return { ...base, action: 'rejected' };

    const basis =
      repeated || current
        ? basisFor(JSON.stringify([id, values, repeated ?? current]))
        : '';

    const decision =
      draft.decisionBases?.[id] === basis ? draft.decisions[id] : undefined;

    if (repeated)
      return {
        ...base,
        action: decision === 'skip' ? 'skip' : 'review',
        match: {
          basis,
          label: 'Duplicate in file',
          identifier: key,
          detail:
            'Row ' +
            repeated.row +
            ' uses the same ' +
            (repeated.values.email === key ? 'email' : 'ID') +
            '. Only the first occurrence can be imported.',
          choices: [
            { id: 'skip', label: 'Skip repeated row', outcome: 'skip' },
          ],
        },
      };

    seen.set('key:' + key, { row, values });
    seen.set('id:' + external, { row, values });
    if (!current) return { ...base, action: 'create' };
    // Existing IDs are immutable. Compare exactly the authorized fields written below.
    const identity = inventory ? 'sku' : 'external';
    values[identity] = current.id;

    const before: Record<string, Value> = {
      ...current.values,
      name: current.name,
      amount: current.amount,
      [inventory ? 'supplier' : 'email']: current.email,
      [identity]: current.id,
    };

    const changes = Object.entries(fields).flatMap(([field, definition]) => {
      const prior = before[field] ?? null;
      const next = values[field] ?? null;

      if (
        definition.restricted ||
        JSON.stringify(prior) === JSON.stringify(next)
      )
        return [];

      return [
        {
          field: definition.label,
          current: formatImportValue(definition, prior),
          incoming:
            next === null ? 'Clear value' : formatImportValue(definition, next),
        },
      ];
    });

    const proposed = decision === 'update' ? 'update' : 'review';
    if (!changes.length) return { ...base, action: 'unchanged' };

    return {
      ...base,
      action: decision === 'keep' ? 'skip' : proposed,
      match: {
        basis,
        label: 'Existing record',
        identifier: key,
        choices: [
          { id: 'update', label: 'Update existing', outcome: 'update' },
          { id: 'keep', label: 'Keep existing', outcome: 'skip' },
        ],
        changes,
      },
    };
  });
}

// A small, local application adapter. No uploaded bytes survive a reload.
export function localCrm(inventory: boolean, scope: string) {
  const fields: Fields = inventory ? productFields : contactFields;

  let records: RecordRow[] = inventory
    ? [{ id: '0001', name: 'Wool scarf', email: 'North', amount: 3995 }]
    : [{ id: '001', name: 'Ada L.', email: 'ada@studio.test', amount: 5000 }];

  let revision = 0;
  let checked: { preview: Preview; revision: number } | undefined;
  const jobs = new Map<string, Run>();
  let source: File | undefined;
  let rows: string[][] = [];
  const bases = new Map<string, string>();

  function basisFor(key: string) {
    const id = bases.get(key) ?? crypto.randomUUID();
    bases.set(key, id);
    return id;
  }

  const adapter: ImportAdapter = {
    scope,
    maxBytes: 500000,
    maxRows: 500,
    requestId: () => crypto.randomUUID(),
    async sample(file, { signal }) {
      const parsed = await readCsv(file, {
        rows: 500,
        columns: 100,
        bytes: 500000,
      });

      signal.throwIfAborted();
      bases.clear();
      rows = parsed.rows;
      source = file;

      return {
        columns: parsed.headers.map((header, i) => ({
          header,
          samples: rows.slice(0, 3).map((r) => r[i] ?? ''),
        })),
      };
    },
    async distinct(draft) {
      const index = draft.mapping.indexOf('stage');
      if (index < 0) return [];
      const tally = new Map<string, number>();

      for (const row of rows) {
        const value = row[index];
        if (value) tally.set(value, (tally.get(value) ?? 0) + 1);
      }

      return tally.size
        ? [
            {
              field: 'stage',
              label: 'Pipeline stage',
              values: [...tally].map(([value, count]) => ({
                source: value,
                count,
              })),
              options: stages,
            },
          ]
        : [];
    },
    async preview(draft, { requestId: token }) {
      if (source !== draft.file) throw Error('Source changed');

      const page = reviewRows(
        fields,
        rows,
        draft,
        records,
        inventory,
        basisFor,
      );

      const ignored = draft.mapping.filter((id) => id === null).length;

      const preview: Preview = {
        mode: 'partial',
        token,
        rows: page,
        counts: counts(page),
        notes: [
          'Matched by ' +
            (inventory ? 'SKU' : 'email') +
            (ignored
              ? ' · ' +
                ignored +
                (ignored === 1 ? ' column ignored' : ' columns ignored')
              : ''),
        ],
        ...(page.some((r) => r.action === 'update')
          ? { acknowledgement: 'I reviewed the changes to existing records.' }
          : {}),
      };

      checked = { preview, revision };
      return preview;
    },
    async start(token, { requestId: id }) {
      const existing = jobs.get(id);
      if (existing) return { ok: true, value: existing };

      if (
        !checked ||
        checked.preview.token !== token ||
        checked.revision !== revision
      )
        return {
          ok: false,
          message:
            'A target changed. Check the latest changes before confirming.',
          reason: 'stale-preview',
        };

      const { preview } = checked;
      const updated = [...records];

      for (const row of preview.rows) {
        if (row.action !== 'update' && row.action !== 'create') continue;
        const v = row.values;

        const item = {
          id: String(v.sku ?? v.external),
          name: String(v.name),
          email: String(v.email ?? v.supplier ?? ''),
          amount: Number(v.amount ?? 0),
          values: v,
        };

        const index = updated.findIndex((r) =>
          inventory ? r.id === item.id : r.email === item.email,
        );

        if (index < 0) updated.push(item);
        else updated[index] = { ...item, id: updated[index]!.id };
      }

      records = updated;
      revision++;
      checked = undefined;

      const result: Run = {
        id,
        status: 'completed',
        files: [source!.name],
        receipt: { ...preview, reconciled: true },
        finished: new Date().toLocaleString(),
      };

      jobs.set(id, result);
      return { ok: true, value: result };
    },
  };

  return {
    adapter,
    fields,
    records: () => records,
    change() {
      revision++;

      records = records.map((r, i) =>
        i ? r : { ...r, name: 'Edited by another teammate' },
      );
    },
  };
}
