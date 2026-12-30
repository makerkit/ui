'use client';
import { useState } from 'react';

import {
  DataTable,
  EditableCell,
  StatusCell,
  toBulkSelection,
  type BulkSelection,
  type ScopedSelection,
  type ColumnDef,
} from '@kit/data-table';
import { EntityPicker, entityOption } from '@kit/entity-picker';
import {
  FilterSearch,
  compileFilters,
  defineFilters,
  useFilters,
  emptyQuery,
  type SavedView,
} from '@kit/filters';
import {
  ExportDialog,
  formatImportValue,
  type Fields,
  toCsv,
  type PreviewRow,
  type Correction,
  type ExportRun,
  type ExportAdapter,
  type ExportScope,
  type Value,
} from '@kit/importer';
import { MoneyInput } from '@kit/money-input';
import {
  PropertyEditor,
  PropertyValue,
  PropertyChanges,
} from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Checkbox } from '@kit/ui/checkbox';

export function saveFile(name: string, text: string) {
  const link = document.createElement('a');

  const url = URL.createObjectURL(
    new Blob([text], {
      type: name.endsWith('.json')
        ? 'application/json'
        : 'text/csv;charset=utf-8',
    }),
  );

  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const companies = [
  { id: 'Acme, Inc.', label: 'Acme, Inc.' },
  { id: 'Sora', label: 'Sora Studio' },
];
export const owners = [
  { id: 'ava@studio.test', label: 'Ava Chen' },
  { id: 'eli@studio.test', label: 'Eli Bell' },
];
export function correct({ issue, value, change }: Correction) {
  if (issue.category === 'relation')
    return (
      <EntityPicker
        {...entityOption}
        label={issue.field}
        options={issue.field === 'company' ? companies : owners}
        value={value || null}
        onChange={(v) => change(v ?? '')}
        clearable
      />
    );

  if (issue.category === 'currency')
    return (
      <MoneyInput
        currency="USD"
        label={issue.field}
        value={
          /^\d+(\.\d{1,2})?$/.test(value)
            ? Number(
                value
                  .replace('.', '')
                  .padEnd(value.split('.')[0]!.length + 2, '0'),
              )
            : null
        }
        onValueChange={(n) => change(n === null ? '' : (n / 100).toFixed(2))}
      />
    );

  return (
    <EditableCell
      label={issue.field}
      value={value}
      commit={async (next) => change(next)}
      renderInput={(v, set) => (
        <PropertyEditor
          type="text"
          label={issue.field}
          value={v}
          onChange={set}
        />
      )}
    >
      <span className="font-medium underline underline-offset-4">
        Edit {issue.field}
      </span>{' '}
      · {value || 'Empty'}
    </EditableCell>
  );
}
export function changes(row: PreviewRow) {
  const items = row.match?.changes;
  if (!items?.length) return null;
  const ordered = items;

  const render = (entries: typeof ordered) => (
    <PropertyChanges
      fields={Object.fromEntries(
        entries.map((c) => [
          c.field,
          { label: c.field, type: 'text' as const },
        ]),
      )}
      before={Object.fromEntries(entries.map((c) => [c.field, c.current]))}
      after={Object.fromEntries(entries.map((c) => [c.field, c.incoming]))}
    />
  );

  const main = ordered.filter(
    (c) =>
      ['First name', 'Product name', 'Annual revenue', 'Price'].includes(
        c.field,
      ) || c.incoming === 'Clear value',
  );

  const rest = ordered.filter((c) => !main.includes(c));

  return (
    <div className="bg-muted/50 rounded-lg px-3 [&_dd]:text-sm [&_dl>div]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] [&_dl>div]:items-center [&_dl>div]:py-2">
      {main.length > 0 && render(main)}
      {rest.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 text-xs font-medium hover:underline">
            {rest.length} more {rest.length === 1 ? 'change' : 'changes'} ·{' '}
            {rest.map((c) => c.field).join(', ')}
          </summary>
          {render(rest)}
        </details>
      )}
    </div>
  );
}
export function advanced(
  rows: readonly PreviewRow[],
  fields: Fields,
  inventory: boolean,
) {
  const columns: ColumnDef<PreviewRow>[] = [
    { accessorKey: 'row', header: 'Row' },
    {
      accessorKey: 'action',
      header: 'Proposed',
      cell: (c) => (
        <StatusCell>
          <span
            className={
              c.row.original.action === 'rejected'
                ? 'text-destructive'
                : 'font-medium'
            }
          >
            {
              {
                create: 'Create',
                update: 'Update',
                skip: 'Skip',
                review: 'Needs a decision',
                unchanged: 'Unchanged',
                rejected: 'Excluded',
              }[c.row.original.action]
            }
          </span>
        </StatusCell>
      ),
    },
    { header: 'Name', accessorFn: (r) => r.values.name },
    {
      header: inventory ? 'SKU' : 'Email',
      accessorFn: (r) => r.values.email ?? r.values.sku,
    },
    {
      header: 'Details',
      accessorFn: (r) =>
        r.issues?.map((i) => i.message).join(', ') || r.match?.label || r.file,
    },
  ];

  return (
    <DataTable
      data={[...rows]}
      columns={columns}
      getRowId={(r) => r.id}
      pagination={false}
      renderExpandedRow={(r) => (
        <dl className="space-y-1 p-3">
          {Object.entries(r.values).map(([id, v]) => (
            <div key={id} className="flex flex-wrap gap-3 wrap-anywhere">
              <dt className="font-medium">{fields[id]?.label ?? id}</dt>
              <dd>
                {r.original?.[id]} →{' '}
                {fields[id] ? formatImportValue(fields[id], v) : '—'}
              </dd>
            </div>
          ))}
        </dl>
      )}
    />
  );
}
export type RecordRow = {
  id: string;
  name: string;
  email: string;
  amount: number;
  values?: Readonly<Record<string, Value>>;
};
export const contacts: RecordRow[] = [
  'Ada Lin',
  'Mia Bell',
  'Eva Grey',
  'Tim Ross',
  'Max Wood',
  'Ken West',
].map((name, i) => ({
  id: '00' + (i + 1),
  name,
  email:
    name.split(' ')[0]!.toLowerCase() +
    (i % 2 ? '@north.test' : '@studio.test'),
  amount: (i + 1) * 125000,
}));
const fields = defineFilters<RecordRow>([
  { id: 'name', type: 'text', label: 'Name' },
  { id: 'email', type: 'text', label: 'Email' },
]);

const studio: SavedView<null> = {
  id: 'studio',
  revision: '1',
  name: 'Studio contacts',
  visibility: 'personal',
  definition: {
    version: 1,
    includeSearch: true,
    query: { ...emptyQuery(), search: '@studio.test' },
  },
  actions: [],
};

const search = (r: RecordRow, q: string) =>
  (r.name + ' ' + r.email).toLowerCase().includes(q.toLowerCase());
export function Records({
  data = contacts,
  inventory = false,
  access = 'team-a',
}: {
  data?: RecordRow[];
  inventory?: boolean;
  access?: string;
}) {
  const filters = useFilters({ fields });

  const [selection, set] = useState<ScopedSelection | null>(null),
    [limited, limit] = useState(false),
    [expired, expire] = useState(false);

  const [jobs] = useState(
    () =>
      new Map<
        string,
        { run: ExportRun; ready: number; csv: string; name: string }
      >(),
  );

  const query = JSON.stringify(filters.query);
  const scope = JSON.stringify([access, query]);

  const matching = data.filter(
    compileFilters(fields, filters.query, { now: new Date(), search }),
  );

  const saved = data.filter(
    compileFilters(fields, studio.definition.query, {
      now: new Date(),
      search,
    }),
  );

  const bulk: BulkSelection =
    selection?.scope === scope
      ? toBulkSelection(selection.state)
      : { mode: 'ids', ids: [] };

  const selected = matching.filter((r) =>
    bulk.mode === 'matching'
      ? !bulk.except.includes(r.id)
      : bulk.ids.includes(r.id),
  );

  const [offset, page] = useState(0);
  const start = offset >= matching.length ? 0 : offset;
  const visible = matching.slice(start, start + 4);

  const defs = [
    { id: 'id', label: inventory ? 'SKU' : 'External ID' },
    { id: 'name', label: 'Name' },
    { id: 'email', label: inventory ? 'Supplier' : 'Email' },
    {
      id: 'amount',
      label: inventory ? 'Price' : 'Annual revenue',
      group: 'Finance',
    },
  ];

  const columns: ColumnDef<RecordRow>[] = defs.map((c) => ({
    header: c.label,
    accessorKey: c.id,
    ...(c.id === 'amount'
      ? {
          cell: ({ row }) => (
            <PropertyValue
              type="currency"
              currency="USD"
              units="minor"
              value={row.original.amount}
            />
          ),
        }
      : {}),
  }));

  const scopes: ExportScope[] = [
    ...(selected.length
      ? [
          bulk.mode === 'matching'
            ? {
                ...bulk,
                query,
                label: 'All matching except exclusions',
                count: selected.length,
              }
            : { ...bulk, label: 'Selected records', count: selected.length },
        ]
      : []),
    {
      mode: 'matching',
      query,
      except: [],
      label: 'All matching',
      count: matching.length,
    },
    {
      mode: 'page',
      ids: visible.map((r) => r.id),
      label: 'Current page',
      count: visible.length,
    },
    ...(!inventory
      ? [
          {
            mode: 'view' as const,
            id: studio.id,
            revision: studio.revision,
            label: studio.name,
            count: saved.length,
          },
        ]
      : []),
    { mode: 'all', label: 'All authorized', count: data.length },
  ];

  function status(id: string): ExportRun {
    const job = jobs.get(id);
    if (!job) return { id, status: 'unavailable' };
    if (job.run.status === 'cancelled') return job.run;
    if (expired) return { id, status: 'expired' };

    if (Date.now() >= job.ready)
      return {
        ...job.run,
        status: 'ready',
        bytes: new Blob([job.csv]).size,
        rows: job.run.total!,
      };

    return job.run;
  }

  const adapter: ExportAdapter = {
    scope: JSON.stringify([scope, bulk, start]),
    scopes,
    formats: ['csv'],
    requestId: () => crypto.randomUUID(),
    options: [
      {
        id: 'name',
        label: 'File name',
        initial: inventory ? 'products' : 'contacts',
      },
      {
        id: 'header',
        label: 'Header',
        choices: ['Include', 'Omit'],
        initial: 'Include',
      },
    ],
    async request({ scope: s, columns: ids, options }, { requestId: id }) {
      if (limited)
        return {
          ok: false,
          message: 'Daily allowance reached. Resets at 00:00 UTC.',
        };

      function resolveScope() {
        if (s.mode === 'all') return data;
        if (s.mode === 'view') return saved;

        if (s.mode === 'matching')
          return matching.filter((r) => !s.except.includes(r.id));

        return matching.filter((r) => s.ids.includes(r.id));
      }

      const snapshot = resolveScope();

      const values = snapshot.map((r) =>
        ids.map((key) => {
          if (key === 'amount') return r.amount / 100;
          if (key === 'email') return r.email;
          return key === 'name' ? r.name : r.id;
        }),
      );

      const csv = toCsv(
        options.header === 'Omit'
          ? values
          : [
              ids.map((key) => defs.find((d) => d.id === key)!.label),
              ...values,
            ],
      );

      const run: ExportRun = { id, status: 'queued', total: snapshot.length };

      jobs.set(id, {
        run,
        ready: Date.now() + 1800,
        csv,
        name: options.name + '.csv',
      });

      return { ok: true, value: run };
    },
    status: async (id) => status(id),
    async cancel(id) {
      const job = jobs.get(id)!;
      job.run = { id, status: 'cancelled' };
      return { ok: true, value: job.run };
    },
    download(id) {
      if (status(id).status !== 'ready') throw Error('Unavailable');
      const job = jobs.get(id)!;
      saveFile(job.name, job.csv);
    },
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSearch filters={filters} />
        {!inventory && (
          <Button
            variant="outline"
            onClick={() => filters.apply(studio.definition.query)}
          >
            {studio.name}
          </Button>
        )}
        <ExportDialog
          adapter={adapter}
          pollMs={350}
          columns={defs}
          presets={[
            { label: 'Visible columns', ids: defs.map((c) => c.id) },
            { label: 'Finance', ids: ['name', 'amount'] },
          ]}
          notice={<span>Background CSV · snapshot taken when requested</span>}
        />
      </div>
      <DataTable
        data={visible}
        columns={columns}
        getRowId={(r) => r.id}
        controls={false}
        pagination={{
          mode: 'offset',
          total: matching.length,
          summary: matching.length + ' records',
          ...(start ? { previous: () => page(start - 4) } : {}),
          ...(matching.length > start + 4
            ? { next: () => page(start + 4) }
            : {}),
        }}
        selection={{
          scope,
          matching: true,
          eligibleTotal: matching.length,
          value: selection,
          onChange: set,
          label: (r) => r.name,
        }}
      />
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-2">
          <Checkbox checked={limited} onCheckedChange={(v) => limit(!!v)} />
          Simulate quota refusal
        </label>
        <label className="flex items-center gap-2">
          <Checkbox checked={expired} onCheckedChange={(v) => expire(!!v)} />
          Simulate expiry
        </label>
      </div>
    </div>
  );
}
