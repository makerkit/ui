'use client';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import {
  Choice,
  Check,
  Search,
  useLabels,
  useTransferLocale,
} from './controls';
import {
  exportOptions,
  exportScopeIndex,
  selectColumns,
  type ExportAdapter,
  type ExportRun,
  type ExportColumn,
} from './model';
import { useOperation } from './operation';
import { ExportProgress } from './progress';
import type { ImportRequest } from './wizard';

export interface Preset {
  label: string;
  ids: ReadonlyArray<string>;
}
const defaults = (columns: ReadonlyArray<ExportColumn>) =>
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
  columns: ReadonlyArray<ExportColumn>;
  value: ReadonlyArray<string>;
  onChange: (ids: Array<string>) => void;
  presets?: ReadonlyArray<Preset> | undefined;
}) {
  const t = useLabels(),
    [search, set] = useState('');

  const ids = selectColumns(columns, value);
  const [open, show] = useState(false);

  const update = (list: ReadonlyArray<string>) =>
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
          <p className="text-muted-foreground py-4">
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
                  <span className="text-muted-foreground text-xs">
                    {c.group}
                  </span>
                </Check>
                {i >= 0 && (
                  <div className="text-muted-foreground flex items-center gap-1 text-xs">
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
  trigger?: ComponentProps<typeof DialogTrigger>['render'];
  columns?: ReadonlyArray<ExportColumn>;
  title?: string;
  initialRun?: ExportRun;
  /** Restore an unresolved export request or cancellation in the same scope. */
  initialRequest?: ImportRequest;
  onPendingRequest?: (scope: string, requestId: string | null) => void;
  presets?: ReadonlyArray<Preset>;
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
  trigger,
  columns,
  title,
  initialRun,
  initialRequest,
  onPendingRequest,
  presets,
  pollMs = 2500,
  notice,
}: ExportDialogProps) {
  const locale = useTransferLocale();

  const t = useLabels(),
    [open, set] = useState(false);

  const [selected, select] = useState(adapter.scopes[0]),
    [format, setFormat] = useState(adapter.formats[0] ?? ''),
    [value, change] = useState(() => defaults(columns ?? []));

  const [draft, configure] = useState<Record<string, string>>({});
  const { options, valid } = exportOptions(adapter.options, draft);

  const op = useOperation<ExportRun>(adapter, initialRun, {
    active: (r) => ['queued', 'processing', 'requested'].includes(r.status),
    pollMs: open ? pollMs : 0,
    initialRequest:
      initialRequest?.scope === adapter.scope ? initialRequest.requestId : '',
    onPendingRequest: (id) => onPendingRequest?.(adapter.scope, id),
  });

  const { run, busy, error, unknown } = op;
  const scopeIndex = exportScopeIndex(adapter.scopes, selected);
  const scope = adapter.scopes[scopeIndex];
  const ids = selectColumns(columns ?? [], value);

  return (
    <Dialog open={open} onOpenChange={set}>
      <DialogTrigger
        render={
          trigger ?? <Button type="button">{title ?? t('Export')}</Button>
        }
      />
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
                    value={String(scopeIndex)}
                    onChange={(next) => select(adapter.scopes[Number(next)])}
                    options={adapter.scopes.map((s, i) => ({
                      id: String(i),
                      label:
                        s.label +
                        (s.count === undefined
                          ? ''
                          : ' · ' + s.count.toLocaleString(locale)),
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
                      configure((previous) => ({ ...previous, [o.id]: v }));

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
              {!!adapter.scopes.length && !scope && (
                <p role="alert">
                  {t('The selected records changed. Choose the records again.')}
                </p>
              )}
              {!valid && (
                <p role="alert">
                  {t('Review the file options and choose an available value.')}
                </p>
              )}
              <div className="text-muted-foreground text-xs">{notice}</div>
              <div className="bg-background sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t pt-3 pb-1">
                <span
                  role="status"
                  className="text-[13px] font-medium tabular-nums"
                >
                  {scope?.count !== undefined && (
                    <>
                      {scope.count.toLocaleString(locale)}{' '}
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
                    !valid ||
                    scope.count === 0 ||
                    !adapter.formats.includes(format) ||
                    (!!columns && !ids.length)
                  }
                  onClick={() => {
                    if (scope) {
                      op.submit((ctx) =>
                        adapter.request(
                          { scope, columns: ids, format, options },
                          ctx,
                        ),
                      );
                    }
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
            {!error &&
              t(
                'Outcome unknown. Check the original request before trying again.',
              )}{' '}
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
