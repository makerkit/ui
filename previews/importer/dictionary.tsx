'use client';

import { useEffect, useState } from 'react';

import {
  ImportDialog,
  ValueMapper,
  approvable,
  checkMapping,
  defineImportFields,
  mappedValue,
  readCsv,
  type ImportAdapter,
  type ImportMapping,
  type ImportRequest,
  type ImportSource,
  type Preview,
  type Run,
} from '@kit/importer';
import { Button } from '@kit/ui/button';

const options = [
  { id: 'paper', label: 'Paper' },
  { id: 'ink', label: 'Ink' },
  { id: 'archive', label: 'Archived', restricted: true },
];

const fields = defineImportFields({
  product: { label: 'Product', type: 'text', required: true },
  category: { label: 'Category', type: 'select', required: true, options },
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The demo keeps one staged file per workspace. A service would bind each
// immutable plan to its authorized upload, mapping and dictionary revision.
export function supplier(scope: string, started: () => void) {
  const receipts = new Map<string, Run>();
  let sources: string[] = [];
  let plan: Preview | undefined;

  const rows = async (file: File) =>
    (await readCsv(file, { rows: 100, bytes: 10000 })).rows;

  const adapter: ImportAdapter = {
    scope,
    requestId: () => crypto.randomUUID(),
    async sample(file) {
      const csv = await readCsv(file, { rows: 100, bytes: 10000 });
      return { columns: csv.headers.map((header) => ({ header })) };
    },
    async distinct({ file, mapping }, { signal }) {
      const data = await rows(file);
      signal.throwIfAborted();

      sources = [
        ...new Set(data.map((row) => row[mapping.indexOf('category')] ?? '')),
      ];

      return [
        {
          field: 'category',
          label: 'Category',
          options,
          values: sources.slice(0, 1).map((source) => ({ source })),
        },
      ];
    },
    async preview({ file, mapping, values }, { signal, requestId }) {
      const data = await rows(file);
      signal.throwIfAborted();

      if (!checkMapping(mapping, fields).valid || mapping.length !== 2)
        throw Error('Invalid mapping');

      const checked = data.flatMap((row, index) => {
        const key = row[mapping.indexOf('category')] ?? '';
        const id = mappedValue(values.category, key);
        const category = options.find((o) => !o.restricted && o.id === id);
        if (!category) return [];

        return [
          {
            id: String(index),
            row: index + 2,
            file: file.name,
            action: 'create' as const,
            values: {
              product: row[mapping.indexOf('product')] ?? '',
              category: category.id,
            },
          },
        ];
      });

      const pending = data.length - checked.length;

      plan = {
        token: requestId,
        mode: 'atomic',
        rows: checked,
        notes: pending ? ['Map all categories across every page.'] : [],
        counts: {
          total: data.length,
          created: checked.length,
          updated: 0,
          unchanged: 0,
          rejected: 0,
          pending,
        },
      };

      return plan;
    },
    async start(token, { requestId }) {
      started();

      if (!plan || plan.token !== token || !approvable(plan))
        return {
          ok: false,
          reason: 'stale-preview',
          message: 'Check every category before importing.',
        };

      receipts.set(requestId, {
        id: requestId,
        status: 'completed',
        receipt: plan,
      });

      plan = undefined;
      await pause(750);
      throw Error('Simulated lost response');
    },
    async lookup(id) {
      const run = receipts.get(id);
      if (!run) throw Error('Receipt unavailable');
      return run;
    },
  };

  return {
    adapter,
    async page(query: string, index: number) {
      const matches = sources.filter((source) =>
        source.toLowerCase().includes(query.toLowerCase()),
      );

      await pause(query.length === 1 ? 350 : 25);

      return {
        values: matches.slice(index, index + 1).map((source) => ({ source })),
        total: matches.length,
      };
    },
  };
}

function Dictionary({
  mapping,
  service,
}: {
  mapping: ImportMapping;
  service: ReturnType<typeof supplier>;
}) {
  const [query, search] = useState('');
  const [index, move] = useState(0);
  const [result, show] = useState<Awaited<ReturnType<typeof service.page>>>();
  const group = mapping.groups[0]!;

  useEffect(() => {
    let current = true;
    show(undefined);

    void service.page(query, index).then((page) => {
      if (current) show(page);
    });

    return () => {
      current = false;
    };
  }, [service, query, index]);

  const total = result?.total ?? 0;
  const label = total ? index + 1 + ' of ' + total : 'No matches';

  return (
    <div className="grid gap-2">
      <strong>Supplier categories</strong>
      <ValueMapper
        values={result?.values ?? []}
        options={group.options}
        value={mapping.draft.values[group.field] ?? {}}
        onChange={(values) => mapping.setValues(group.field, values)}
        onSearch={(value) => {
          search(value);
          move(0);
        }}
        renderOption={(option) =>
          option.id ? option.label + ' · ' + option.id : option.label
        }
        page={{
          label: result ? label : 'Loading categories…',
          ...(index > 0 && { previous: () => move(index - 1) }),
          ...(index + 1 < total && { next: () => move(index + 1) }),
        }}
      />
    </div>
  );
}

function SupplierFiles({ source }: { source: ImportSource }) {
  const [loading, load] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      disabled={source.busy || loading}
      onClick={async () => {
        load(true);
        await pause(1200);

        source.choose(
          new File(['Group,Item\nInk,Blue refill'], 'delivery.csv', {
            type: 'text/csv',
          }),
        );

        load(false);
      }}
    >
      {loading ? 'Fetching latest delivery…' : 'Use latest delivery'}
    </Button>
  );
}

export function PagedMapping() {
  const [south, switchTeam] = useState(false);
  const [starts, count] = useState(0);
  const [generation, remount] = useState(0);
  const [requests, store] = useState<Record<string, ImportRequest>>({});

  const [services] = useState(() => {
    const started = () => count((n) => n + 1);

    return {
      north: supplier('north/supplier', started),
      south: supplier('south/supplier', started),
    };
  });

  const service = south ? services.south : services.north;
  const request = requests[service.adapter.scope];

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">
        Map both categories, then confirm. This demo drops the response so you
        can recover the original request.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <ImportDialog
          key={generation}
          title="Import supplier products"
          fields={fields}
          adapter={service.adapter}
          renderFile={(source, dropzone) => (
            <div className="space-y-3">
              {dropzone}
              <SupplierFiles source={source} />
            </div>
          )}
          renderColumns={(
            { columns, busy, setMapping, fields, check },
            controls,
          ) => {
            const mapped = columns.map(({ header }) => {
              if (header === 'Group' && fields.category) return 'category';
              if (header === 'Item' && fields.product) return 'product';
              return '';
            });

            if (mapped.includes('')) return undefined;

            return (
              <div className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || check.valid}
                  onClick={() => setMapping(mapped)}
                >
                  Apply supplier aliases
                </Button>
                {controls}
              </div>
            );
          }}
          templates={[
            { label: 'Supplier template', mapping: ['product', 'category'] },
            { label: 'Reverse columns', mapping: ['category', 'product'] },
          ]}
          sampleFile={() =>
            new File(['Item,Group\nA4,Sheets\nXL,Cartridges'], 'products.csv', {
              type: 'text/csv',
            })
          }
          renderMapping={(mapping) => (
            <Dictionary service={service} mapping={mapping} />
          )}
          {...(request && { initialRequest: request })}
          onPendingRequest={(scope, requestId) =>
            store((current) => {
              const next = { ...current };

              if (requestId) next[scope] = { scope, requestId };
              else delete next[scope];

              return next;
            })
          }
        />
        <Button variant="outline" onClick={() => remount((n) => n + 1)}>
          Remount import
        </Button>
        <Button variant="outline" onClick={() => switchTeam(!south)}>
          Switch to {south ? 'North' : 'South'}
        </Button>
        <span className="text-sm">Start requests · {starts}</span>
      </div>
    </div>
  );
}
