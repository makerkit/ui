'use client';
import { useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  Table,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  TableHeader,
} from '@kit/ui/table';

import {
  Choice,
  Pager,
  Search,
  useLabels,
  useSlice,
  type Paging,
} from './controls';
import {
  availableFields,
  formatImportValue,
  type Fields,
  type PreviewRow,
  type Issue,
  type Draft,
  type Outcome,
  type Value,
} from './model';

export type Query = { search: string; action: Outcome | '' };
export function ImportPreview({
  rows,
  fields,
  kind,
  page,
  onQuery,
  renderValue,
  renderTable,
}: {
  rows: ReadonlyArray<PreviewRow>;
  fields: Fields;
  kind: 'Sample' | 'Checked preview' | 'Receipt';
  page?: Paging;
  onQuery?: (query: Query) => void;
  renderValue?: (id: string, v: Value, row: PreviewRow) => ReactNode;
  renderTable?: ((rows: ReadonlyArray<PreviewRow>) => ReactNode) | undefined;
}) {
  const t = useLabels();
  const [query, set] = useState<Query>({ search: '', action: '' });
  const columns = availableFields(fields);

  const visible = useSlice(
    onQuery
      ? rows
      : rows.filter(
          (r) =>
            (!query.action || r.action === query.action) &&
            [
              r.file,
              r.row,
              ...columns.map(([id]) => r.values[id]),
              r.match?.label,
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.search.toLowerCase()),
        ),
  );

  function change(next: Query) {
    visible.reset();
    set(next);
    onQuery?.(next);
  }

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="me-auto font-medium">
          {t(kind)} {kind === 'Sample' && t('· Only these rows were sampled')}
        </strong>
        <Search
          label={t('Search rows')}
          onChange={(search) => change({ ...query, search })}
        />
        <div>
          <Choice
            label={t('Outcome')}
            value={query.action}
            onChange={(action) =>
              change({ ...query, action: action as Query['action'] })
            }
            options={[
              '',
              'create',
              'update',
              'unchanged',
              'rejected',
              'skip',
              'review',
            ].map((id) => ({ id, label: t(id || 'All outcomes') }))}
          />
        </div>
      </div>
      {renderTable ? (
        renderTable(visible.items)
      ) : (
        <div className="[&_[data-slot=table-container]]:max-h-96">
          <Table>
            <TableHeader className="bg-muted sticky top-0 z-10">
              <TableRow>
                {[
                  t('Source'),
                  t('Outcome'),
                  ...columns.map(([, f]) => f.label),
                ].map((name, i) => (
                  <TableHead key={i}>{name}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.items.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="min-w-32">
                    <details className="max-w-56 wrap-anywhere whitespace-normal">
                      <summary className="cursor-pointer">
                        {r.file} · {r.row}
                      </summary>
                      {columns.map(([id, f]) => (
                        <div key={id}>
                          {f.label} · {r.original?.[id] ?? '—'} →{' '}
                          {formatImportValue(f, r.values[id] ?? null)}
                        </div>
                      ))}
                    </details>
                  </TableCell>
                  <TableCell className="max-w-64 min-w-48 wrap-anywhere whitespace-normal">
                    <strong className="font-medium">{t(r.action)}</strong>{' '}
                    {r.match?.label}
                    {r.issues?.map((i, j) => (
                      <p key={j} className="text-destructive text-xs">
                        {i.message}
                      </p>
                    ))}
                  </TableCell>
                  {columns.map(([id, f]) => {
                    const v = r.values[id] ?? null;

                    return (
                      <TableCell key={id} className="max-w-56 truncate">
                        {renderValue?.(id, v, r) ?? formatImportValue(f, v)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {!visible.items.length && <p>{t('No rows to show')}</p>}
      {visible.pager}
      {page && <Pager page={page} />}
    </section>
  );
}
export interface Correction {
  issue: Issue;
  row: PreviewRow;
  value: string;
  change: (value: string) => void;
}
export function ValidationReview({
  rows,
  value,
  onChange,
  renderEditor,
  fields,
}: {
  fields?: Fields | undefined;
  rows: ReadonlyArray<PreviewRow>;
  value: Draft['corrections'];
  onChange?: ((next: Draft['corrections']) => void) | undefined;
  renderEditor?: ((p: Correction) => ReactNode) | undefined;
}) {
  const t = useLabels();

  const [field, setField] = useState(''),
    [category, setCategory] = useState(''),
    [file, setFile] = useState(''),
    [position, setPosition] = useState(0);

  const issues = rows.flatMap(
    (row) => row.issues?.map((issue) => ({ issue, row })) ?? [],
  );

  const filtered = issues.filter(
    ({ issue: i, row: r }) =>
      (!field || field === i.field) &&
      (!category || category === i.category) &&
      (!file || file === r.file),
  );

  const records = [...new Set(filtered.map((x) => x.row))];
  const index = Math.min(position, records.length - 1);
  const item = records[index];

  if (!issues.length) {
    return null;
  }

  function filter({
    label,
    id,
    items,
    set,
  }: {
    label: string;
    id: string;
    items: Array<string>;
    set: (s: string) => void;
  }) {
    return (
      <div className="max-w-full min-w-0">
        <Choice
          label={t(label)}
          value={id}
          options={[...new Set(['', ...items])].map((s) => ({
            id: s,
            label: s || t(label),
          }))}
          onChange={(next) => {
            set(next);
            setPosition(0);
          }}
        />
      </div>
    );
  }

  function editor({ row, issue }: (typeof issues)[number]) {
    const same = issues.filter(
      (x) =>
        x.issue.field === issue.field &&
        x.issue.category === issue.category &&
        x.issue.value === issue.value &&
        x.row.file === row.file,
    );

    const draft = value[row.id]?.[issue.field] ?? issue.value ?? '';

    function apply(next: string, all = false) {
      const updates = { ...value };

      for (const x of all ? same : [{ row }]) {
        updates[x.row.id] = { ...updates[x.row.id], [issue.field]: next };
      }

      onChange?.(updates);
    }

    return (
      <div className="space-y-1.5 py-3" key={row.id + ':' + issue.field}>
        <p className="wrap-anywhere">
          <strong className="font-medium">
            {fields?.[issue.field]?.label ?? issue.field}
          </strong>{' '}
          · {issue.message}
        </p>
        {issue.value !== undefined && (
          <p className="text-muted-foreground text-xs wrap-anywhere">
            {t('Original')} ·{' '}
            {(row.original?.[issue.field] ?? issue.value) || t('Empty')}
          </p>
        )}
        {onChange &&
          issue.value !== undefined &&
          (!fields ||
            (Object.hasOwn(fields, issue.field) &&
              !fields[issue.field]?.restricted)) && (
            <div className="flex flex-wrap items-center gap-2">
              {renderEditor?.({
                issue,
                row,
                value: draft,
                change: (v) => apply(v),
              }) ?? (
                <Input
                  className="max-w-sm"
                  aria-label={t('Correct') + ' ' + issue.field}
                  value={draft}
                  onChange={(e) => apply(e.target.value)}
                />
              )}
              {same.length > 1 && (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => apply(draft, true)}
                >
                  {t('Apply to identical issues')} ({same.length})
                </Button>
              )}
            </div>
          )}
      </div>
    );
  }

  return (
    <section className="space-y-3">
      {issues.length > 1 && (
        <details>
          <summary className="text-muted-foreground cursor-pointer text-xs hover:underline">
            {t('Filter issues')} · {filtered.length} {t('of')} {issues.length}
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {new Set(rows.map((r) => r.file)).size > 1 &&
              filter({
                label: 'All files',
                id: file,
                items: issues.map((x) => x.row.file),
                set: setFile,
              })}
            {filter({
              label: 'All fields',
              id: field,
              items: issues.map((x) => x.issue.field),
              set: setField,
            })}
            {filter({
              label: 'All categories',
              id: category,
              items: issues.map((x) => x.issue.category),
              set: setCategory,
            })}
          </div>
        </details>
      )}
      {item ? (
        <article className="rounded-xl border px-4 pt-4">
          <h4 className="font-semibold wrap-anywhere">
            {item.label || item.file} · {t('Row')} {item.row}
          </h4>
          <div className="divide-y">
            {filtered.filter((x) => x.row === item).map(editor)}
          </div>
        </article>
      ) : (
        <p>{t('No matching issues. Clear a filter to see more.')}</p>
      )}
      {records.length > 1 && (
        <Pager
          page={{
            label: t('Record') + ' ' + (index + 1) + ' / ' + records.length,
            ...(index > 0 ? { previous: () => setPosition(index - 1) } : {}),
            ...(index < records.length - 1
              ? { next: () => setPosition(index + 1) }
              : {}),
          }}
        />
      )}
    </section>
  );
}
export function DuplicateResolver({
  rows,
  value,
  onChange,
  renderChanges,
}: {
  rows: ReadonlyArray<PreviewRow>;
  value: Draft['decisions'];
  onChange: (v: Draft['decisions']) => void;
  renderChanges?: ((r: PreviewRow) => ReactNode) | undefined;
}) {
  const t = useLabels();
  const matches = rows.filter((r) => r.match);
  const index = matches.findIndex((r) => r.action === 'review' && !value[r.id]);
  const page = useSlice(matches, 5, Math.max(0, Math.floor(index / 5) * 5));

  return (
    <div className="space-y-3">
      {page.items.map((row) => {
        const match = row.match!;
        const options = match.choices.filter((choice) => !choice.restricted);
        const selected = value[row.id] ?? '';
        const reason = row.label ? match.label : t('Needs a decision');

        const choose = (id: string) => {
          const next = { ...value };

          if (!id || selected === id) {
            delete next[row.id];
          } else {
            next[row.id] = id;
          }

          onChange(next);
        };

        return (
          <article
            data-decision={selected ? 'resolved' : 'pending'}
            key={row.id}
            className="min-w-0 space-y-3 rounded-xl border p-4 wrap-anywhere"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[15px] font-semibold">
                  {row.label || match.label}
                </h4>
                <span
                  className={
                    selected
                      ? 'text-xs font-medium text-emerald-700 dark:text-emerald-400'
                      : 'rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-900 dark:text-amber-300'
                  }
                >
                  {selected ? '✓ ' + t('Decision made') : reason}
                </span>
              </div>
              <p className="text-muted-foreground text-[13px]">
                {t('Row')} {row.row} · {match.identifier ?? row.file}
              </p>
            </div>
            {match.detail && <p>{match.detail}</p>}
            {renderChanges?.(row) ??
              match.changes?.map((c) => (
                <p className="text-sm wrap-anywhere" key={c.field}>
                  {c.field} · {t('Current')} {c.current} → {t('Incoming')}{' '}
                  {c.incoming}{' '}
                  {c.result !== undefined &&
                    ' · ' + t('Result') + ' ' + c.result}
                </p>
              ))}
            {options.length > 0 && (
              <div
                role="group"
                aria-label={t('Resolve row') + ' ' + row.row}
                className="flex flex-wrap gap-2"
              >
                {options.length <= 2 ? (
                  options.map((choice) => (
                    <Button
                      type="button"
                      key={choice.id}
                      variant="outline"
                      aria-pressed={selected === choice.id}
                      className="aria-pressed:border-primary aria-pressed:bg-accent h-auto min-h-10 flex-auto whitespace-normal sm:min-h-9 sm:flex-none"
                      onClick={() => choose(choice.id)}
                    >
                      {selected === choice.id && <span aria-hidden>✓</span>}
                      {choice.label}
                    </Button>
                  ))
                ) : (
                  <Choice
                    label={t('Resolve row') + ' ' + row.row}
                    value={selected}
                    options={[
                      { id: '', label: t('Choose an action') },
                      ...options,
                    ]}
                    onChange={choose}
                  />
                )}
              </div>
            )}
          </article>
        );
      })}
      {page.pager}
    </div>
  );
}
