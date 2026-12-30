import { useEffect, useState } from 'react';

import {
  DataTable,
  type BulkSelection,
  type ScopedSelection,
} from '@kit/data-table';
import { SavedViews, Picker, serializeFilters } from '@kit/filters';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { accountColumns } from '../data-table-preview/operations';
import { accountFields, directoryLimits, type Result } from './directory';
import { builtIn, condition, options, useCollection } from './minimal';
const team = {
  ...builtIn('Enterprise customers', condition('plan', 'eq', 'Scale')),
  visibility: 'team' as const,
};

const views = [
  builtIn('All customers'),
  team,
  builtIn(
    'Trials ending soon',
    condition('status', 'eq', 'Trial'),
    condition('expires', 'during', 'next7Days'),
  ),
  builtIn('Inactive customers', condition('last', 'before', '2026-12-15')),
  builtIn('High-value accounts', condition('revenue', 'gt', '200'), {
    match: 'any',
    rules: [condition('seats', 'gt', '20'), condition('plan', 'eq', 'Scale')],
  }),
  builtIn('Unassigned accounts', condition('owner', 'isNull')),
];
export function Customers() {
  const state = useCollection(
    'directory',
    accountFields,
    views,
    undefined,
    directoryLimits,
  );

  const { query, filters, scope } = state;
  const [page, go] = useState({ key: '', index: 0 });
  const [size, resize] = useState(25);
  const [data, set] = useState<Result & { key: string }>();
  const [error, fail] = useState('');
  const [attempt, retry] = useState(0);
  const [selection, select] = useState<ScopedSelection>();
  const [bulk, confirm] = useState<BulkSelection>();
  const [result, notify] = useState('');
  const [pending, saving] = useState(false);
  const key = serializeFilters(query, accountFields, directoryLimits);
  const index = page.key === key ? page.index : 0;

  const url =
    '/api/filter-demo?' +
    new URLSearchParams({
      query: key,
      page: String(index),
      size: String(size),
    });

  const current = data?.key === url ? data : undefined;

  useEffect(() => {
    if (!state.ready || state.issue) return;
    const controller = new AbortController();
    fail('');

    void fetch(url, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const response: Result = await r.json();
        if (!controller.signal.aborted) set({ ...response, key: url });
      })
      .catch(() => {
        if (!controller.signal.aborted) fail('Customer service unavailable');
      });

    return () => controller.abort();
  }, [url, attempt, state.ready, state.issue]);

  useEffect(() => {
    select(undefined);
    confirm(undefined);
    notify('');
  }, [scope]);

  async function exportCount(payload: BulkSelection) {
    saving(true);

    try {
      const params = new URLSearchParams({ mode: payload.mode });

      for (const id of payload.mode === 'ids' ? payload.ids : payload.except)
        params.append('id', id);

      const response = await fetch(url + '&' + params);
      if (!response.ok) throw Error();
      const summary: Result = await response.json();

      notify(
        summary.affected.toLocaleString('en-US') +
          ' eligible accounts in export preview',
      );

      select(undefined);
      confirm(undefined);
    } catch {
      notify('Export unavailable. Retry.');
    } finally {
      saving(false);
    }
  }

  const last = Math.max(0, Math.ceil((current?.total ?? 0) / size) - 1);

  return (
    <section className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        <Picker
          label="Save simulation"
          value={state.scenario}
          items={options(['Normal', 'Failed save', 'Revision conflict'])}
          change={(v) => state.simulate(v as typeof state.scenario)}
        />
      </div>

      {state.issue ? (
        <>
          {state.navigation}
          <p role="alert">{state.issue}</p>
        </>
      ) : (
        <>
          {result && <p role="status">{result}</p>}
          <DataTable
            data={current?.rows ?? []}
            columns={accountColumns}
            caption="Customer accounts"
            getRowId={(r) => r.id}
            loading={!current && !error}
            error={error || null}
            retry={() => retry((n) => n + 1)}
            toolbar={
              <>
                <SavedViews
                  {...state.viewProps}
                  filters={filters}
                  placeholder="Search customers…"
                />
                <span role="status" className="text-muted-foreground text-sm">
                  {current
                    ? current.total.toLocaleString('en-US') + ' accounts'
                    : 'Loading…'}
                </span>
              </>
            }
            sorting={query.sort}
            onSortingChange={(sort) => state.setQuery({ ...query, sort })}
            pagination={{
              mode: 'offset',
              page: { pageIndex: index, pageSize: size },
              total: current?.total ?? 0,
              onSizeChange: (n) => {
                resize(n);
                go({ key, index: 0 });
              },
              ...(index
                ? {
                    previous: () => go({ key, index: index - 1 }),
                    first: () => go({ key, index: 0 }),
                  }
                : {}),
              ...(index < last
                ? {
                    next: () => go({ key, index: index + 1 }),
                    last: () => go({ key, index: last }),
                  }
                : {}),
            }}
            selection={{
              scope,
              matching: true,
              eligibleTotal: current?.eligible ?? 0,
              canSelect: (r) => r.status !== 'Protected',
              pending: pending || !current,
              value: selection ?? null,
              onChange: select,
              renderActions: (payload) => (
                <Button size="sm" onClick={() => confirm(payload)}>
                  Preview export
                </Button>
              ),
            }}
          />
          <Dialog
            open={!!bulk}
            onOpenChange={(open) => {
              if (!open && !pending) confirm(undefined);
            }}
          >
            <DialogContent>
              <DialogTitle>Confirm export preview</DialogTitle>
              <p>Recheck matching accounts and exclude protected records.</p>
              <Button
                disabled={pending}
                onClick={() => bulk && void exportCount(bulk)}
              >
                Confirm
              </Button>
            </DialogContent>
          </Dialog>
        </>
      )}
    </section>
  );
}
