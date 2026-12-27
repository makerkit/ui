'use client';
import { useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { Choice, Check, Search, useLabels } from './controls';
import {
  selectColumns,
  type ExportAdapter,
  type ExportRun,
  type ExportColumn,
} from './model';
import { useOperation } from './operation';
import { ExportProgress } from './progress';

export interface Preset {
  label: string;
  ids: readonly string[];
}
const defaults = (columns: readonly ExportColumn[]) =>
  selectColumns(
    columns,
    columns.filter((c) => c.selected !== false).map((c) => c.id),
  );
export function ColumnSelector({
  columns,
  value,
  onChange,
  presets = [],
}: {
  columns: readonly ExportColumn[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  presets?: readonly Preset[] | undefined;
}) {
  const t = useLabels(),
    [search, set] = useState('');
  const ids = selectColumns(columns, value);
  const [open, show] = useState(false);
  const update = (list: readonly string[]) =>
    onChange(selectColumns(columns, list));
  function move(i: number, delta: number) {
    const next = [...ids];
    next.splice(i, 1);
    next.splice(i + delta, 0, ids[i]!);
    update(next);
  }
  const ordered = [
    ...ids.map((id) => columns.find((c) => c.id === id)!),
    ...columns.filter((c) => !ids.includes(c.id)),
  ];
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 [&_input]:min-w-0 [&_input]:flex-1">
        <Search
          label={t('Find columns')}
          onChange={(s) => set(s.toLowerCase())}
        />
        <Popover open={open} onOpenChange={show}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="ms-auto"
              />
            }
          >
            {t('Column presets')}
          </PopoverTrigger>
          <PopoverContent className="grid w-52 gap-1 p-2">
            {[
              { label: t('Select all columns'), ids: columns.map((c) => c.id) },
              { label: t('Clear optional columns'), ids: [] },
              { label: t('Reset'), ids: defaults(columns) },
              ...presets,
            ].map((p) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                key={p.label}
                onClick={() => {
                  update(p.ids);
                  show(false);
                }}
              >
                {p.label}
              </Button>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      <p className="sr-only" role="status">
        {t('Export order')} ·{' '}
        {ordered
          .slice(0, ids.length)
          .map((c) => c.label)
          .join(', ')}
      </p>
      <div className="max-h-64 divide-y overflow-y-auto overscroll-contain border-y">
        {!ordered.some((c) =>
          (c.label + ' ' + (c.group ?? '')).toLowerCase().includes(search),
        ) && (
          <p className="py-4 text-muted-foreground">
            {t('No matching columns')}
          </p>
        )}
        {ordered
          .filter((c) =>
            (c.label + ' ' + (c.group ?? '')).toLowerCase().includes(search),
          )
          .map((c) => {
            const i = ids.indexOf(c.id);
            return (
              <div
                key={c.id}
                className="flex min-h-10 items-center justify-between gap-1 px-1"
              >
                <Check
                  checked={i >= 0}
                  disabled={!!(c.required || c.disabled)}
                  onChange={(v) =>
                    update(v ? [...ids, c.id] : ids.filter((id) => id !== c.id))
                  }
                >
                  {c.label} {c.required ? ' *' : ''}
                  <span className="text-xs text-muted-foreground">
                    {c.group}
                  </span>
                </Check>
                {i >= 0 && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    {i + 1}
                    {[-1, 1].map((delta) => (
                      <Button
                        type="button"
                        size="icon-sm"
                        className="max-sm:size-10"
                        variant="ghost"
                        key={delta}
                        disabled={i + delta < 0 || i + delta >= ids.length}
                        aria-label={
                          c.label + ' ' + t(delta === 1 ? 'down' : 'up')
                        }
                        onClick={() => move(i, delta)}
                      >
                        {delta === 1 ? '↓' : '↑'}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
export interface ExportDialogProps {
  adapter: ExportAdapter;
  columns?: readonly ExportColumn[];
  title?: string;
  initialRun?: ExportRun;
  presets?: readonly Preset[];
  pollMs?: number;
  notice?: ReactNode;
}
export function ExportDialog(props: ExportDialogProps) {
  return (
    <ExportSession
      key={JSON.stringify([props.adapter.scope, props.initialRun?.id])}
      {...props}
    />
  );
}
function ExportSession({
  adapter,
  columns,
  title,
  initialRun,
  presets,
  pollMs = 2500,
  notice,
}: ExportDialogProps) {
  const t = useLabels(),
    [open, set] = useState(false);
  const [scopeIndex, select] = useState('0'),
    [format, setFormat] = useState(adapter.formats[0] ?? ''),
    [value, change] = useState(() => defaults(columns ?? []));
  const [options, configure] = useState<Record<string, string>>(() =>
    Object.fromEntries(adapter.options?.map((o) => [o.id, o.initial]) ?? []),
  );
  const op = useOperation<ExportRun>(
    adapter,
    initialRun,
    (r) => ['queued', 'processing', 'requested'].includes(r.status),
    open ? pollMs : 0,
  );
  const { run, busy, error, unknown } = op;
  const scope = adapter.scopes[Number(scopeIndex)];
  const ids = selectColumns(columns ?? [], value);
  return (
    <Dialog open={open} onOpenChange={set}>
      <Button type="button" onClick={() => set(true)}>
        {title ?? t('Export')}
      </Button>
      <DialogContent className="max-h-[90dvh] overflow-auto overscroll-contain sm:max-w-xl">
        <DialogTitle>{title ?? t('Export records')}</DialogTitle>
        <DialogDescription>
          {t('Only records and columns you can access will be included.')}
        </DialogDescription>
        <fieldset
          disabled={busy || !!unknown}
          className="min-w-0 space-y-4 text-sm"
        >
          {run ? (
            <>
              <ExportProgress
                run={run}
                onRetry={() => op.reset()}
                onCancel={
                  adapter.cancel
                    ? () => op.submit((ctx) => adapter.cancel!(run.id, ctx))
                    : undefined
                }
                onDownload={
                  adapter.download
                    ? () =>
                        void op.perform(
                          async () => adapter.download!(run.id),
                          () => {},
                        )
                    : undefined
                }
              />
              {adapter.status && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => op.refresh()}
                >
                  {t('Refresh status')}
                </Button>
              )}
            </>
          ) : (
            <>
              <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                <div className="min-w-0 space-y-1">
                  {t('Records')}
                  <Choice
                    label={t('Records')}
                    value={scopeIndex}
                    onChange={select}
                    options={adapter.scopes.map((s, i) => ({
                      id: String(i),
                      label:
                        s.label +
                        (s.count === undefined
                          ? ''
                          : ' · ' + s.count.toLocaleString()),
                    }))}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  {t('Format')}
                  <Choice
                    label={t('Format')}
                    value={format}
                    onChange={setFormat}
                    options={adapter.formats.map((id) => ({
                      id,
                      label: id.toUpperCase(),
                    }))}
                  />
                </div>
              </div>
              {columns && (
                <ColumnSelector
                  columns={columns}
                  value={ids}
                  onChange={change}
                  presets={presets}
                />
              )}
              {!!adapter.options?.length && (
                <details className="space-y-3">
                  <summary className="cursor-pointer py-1 font-medium">
                    {t('File options')}
                  </summary>
                  {adapter.options.map((o) => {
                    const update = (v: string) =>
                      configure({ ...options, [o.id]: v });
                    return (
                      <div key={o.id}>
                        {o.label}
                        {o.choices ? (
                          <Choice
                            label={o.label}
                            value={options[o.id] ?? ''}
                            onChange={update}
                            options={o.choices.map((id) => ({ id, label: id }))}
                          />
                        ) : (
                          <Input
                            aria-label={o.label}
                            value={options[o.id] ?? ''}
                            onChange={(e) => update(e.target.value)}
                          />
                        )}
                      </div>
                    );
                  })}
                </details>
              )}
              <div className="text-xs text-muted-foreground">{notice}</div>
              <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t bg-background pt-3 pb-1">
                <span
                  role="status"
                  className="text-[13px] font-medium tabular-nums"
                >
                  {scope?.count !== undefined && (
                    <>
                      {scope.count.toLocaleString()}{' '}
                      {t(scope.count === 1 ? 'record' : 'records')} ·{' '}
                    </>
                  )}
                  {scope?.mode === 'matching' && scope.except.length > 0 && (
                    <>
                      {scope.except.length} {t('excluded')} ·{' '}
                    </>
                  )}
                  {columns && (
                    <>
                      {ids.length} {t(ids.length === 1 ? 'column' : 'columns')}{' '}
                      ·{' '}
                    </>
                  )}
                  {format.toUpperCase()}
                </span>
                <Button
                  type="button"
                  disabled={
                    !scope ||
                    scope.count === 0 ||
                    !adapter.formats.includes(format) ||
                    (!!columns && !ids.length)
                  }
                  onClick={() => {
                    if (scope)
                      op.submit((ctx) =>
                        adapter.request(
                          { scope, columns: ids, format, options },
                          ctx,
                        ),
                      );
                  }}
                >
                  {t('Create export')}
                </Button>
              </div>
            </>
          )}
        </fieldset>
        {busy && (
          <p role="status">
            {t(run ? 'Updating export…' : 'Requesting export…')}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {unknown && (
          <p className="wrap-anywhere">
            {unknown}{' '}
            {adapter.lookup && (
              <Button type="button" disabled={busy} onClick={op.recover}>
                {t('Check request')}
              </Button>
            )}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
