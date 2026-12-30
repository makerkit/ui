'use client';
import { useState } from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';
import { Progress } from '@kit/ui/progress';

import { Choice, Pager, useLabels, useSlice, type Paging } from './controls';
import type { ExportRun, RunState } from './model';

const activeStates = [
  'queued',
  'requested',
  'processing',
  'preparing',
  'validating',
];
export interface Transfer {
  id: string;
  kind: 'import' | 'migration' | 'export';
  name: string;
  actor: string;
  started: string;
  finished?: string;
  processed?: number;
  total?: number;
  status: RunState | ExportRun['status'];
  download?: () => void;
  resume?: () => void;
}
export interface HistoryProps {
  items: ReadonlyArray<Transfer>;
  activeCount?: number;
  statuses?: ReadonlyArray<Transfer['status']>;
  onOpen: (item: Transfer) => void;
  page?: Paging;
  onFilter?: (kind: string, status: string) => void;
}
export function TransferHistory({
  items,
  onOpen,
  page,
  onFilter,
  statuses,
}: HistoryProps) {
  const [kind, setKind] = useState(''),
    [status, setStatus] = useState('');

  const t = useLabels();

  function priority(item: Transfer) {
    if (item.resume || item.status === 'failed' || item.status === 'stalled') {
      return 0;
    }

    return activeStates.includes(item.status) ? 1 : 2;
  }

  const rows = useSlice(
    onFilter || page
      ? items
      : items
          .filter(
            (r) =>
              (!kind || kind === r.kind) && (!status || status === r.status),
          )
          .sort((a, b) => priority(a) - priority(b)),
    page ? Math.max(1, items.length) : 8,
  );

  return (
    <div className="min-w-0 space-y-3 text-sm">
      {(!page || onFilter) && (
        <div className="grid grid-cols-2 gap-2">
          <Choice
            label={t('Transfer type')}
            value={kind}
            options={['', 'import', 'export', 'migration'].map((id) => ({
              id,
              label: t(id || 'All transfers'),
            }))}
            onChange={(s) => {
              rows.reset();
              setKind(s);
              onFilter?.(s, status);
            }}
          />
          <Choice
            label={t('Status')}
            value={status}
            options={[
              ...new Set([
                '',
                status,
                ...(statuses ??
                  (page || onFilter
                    ? [
                        'queued',
                        'preparing',
                        'validating',
                        'processing',
                        'requested',
                        'ready',
                        'completed',
                        'failed',
                        'stalled',
                        'cancelled',
                        'expired',
                        'unavailable',
                        'stopped',
                      ]
                    : items.map((r) => r.status))),
              ]),
            ].map((id) => ({
              id,
              label: t(id || 'All states'),
            }))}
            onChange={(s) => {
              rows.reset();
              setStatus(s);
              onFilter?.(kind, s);
            }}
          />
        </div>
      )}
      <div className="divide-y">
        {!rows.items.length && (
          <p role="status" className="text-muted-foreground py-6 text-center">
            {t(
              kind || status
                ? 'No matching transfers. Try another filter.'
                : 'No transfers yet.',
            )}
          </p>
        )}
        {rows.items.map((r) => (
          <div
            key={r.kind + r.id}
            className="flex flex-wrap items-center gap-2 py-3"
          >
            <div className="min-w-0 flex-1 basis-48 space-y-1 wrap-anywhere">
              <strong>{r.name}</strong> ·{' '}
              <span
                className={
                  priority(r) === 0
                    ? 'font-medium text-amber-900 dark:text-amber-300'
                    : 'text-muted-foreground'
                }
              >
                {t(r.status)}
              </span>
              <p className="text-muted-foreground text-xs">
                {t(r.kind)} · {r.actor} · {r.started}{' '}
                {r.finished && '→ ' + r.finished}
              </p>
              {r.processed !== undefined && (
                <span>
                  {r.processed} {r.total !== undefined && '/ ' + r.total}
                </span>
              )}
              {activeStates.includes(r.status) && (
                <Progress
                  aria-label={r.name}
                  value={
                    r.processed !== undefined && r.total
                      ? (r.processed / r.total) * 100
                      : null
                  }
                />
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={t('Open') + ' ' + r.name}
              onClick={() => onOpen(r)}
            >
              {t('Open')}
            </Button>
            {r.resume && (
              <Button
                type="button"
                size="sm"
                aria-label={t('Resume') + ' ' + r.name}
                onClick={r.resume}
              >
                {t('Resume')}
              </Button>
            )}
            {r.status === 'ready' && r.download && (
              <Button
                type="button"
                size="sm"
                aria-label={t('Download') + ' ' + r.name}
                onClick={r.download}
              >
                {t('Download')}
              </Button>
            )}
          </div>
        ))}
      </div>
      {rows.pager}
      {page && <Pager page={page} />}
    </div>
  );
}
export function TransferStatus(props: HistoryProps) {
  const t = useLabels();

  const active =
    props.activeCount ??
    (props.page || props.onFilter
      ? undefined
      : props.items.filter((r) => activeStates.includes(r.status)).length);

  return (
    <Popover>
      <PopoverTrigger
        render={<Button type="button" variant="outline" size="sm" />}
      >
        {t('Transfers')}{' '}
        {active !== undefined && (
          <>
            · {active} {t('active')}
          </>
        )}
      </PopoverTrigger>
      <PopoverContent className="max-h-[75dvh] w-96 max-w-[90vw] overflow-y-auto overscroll-contain">
        <TransferHistory {...props} />
      </PopoverContent>
    </Popover>
  );
}
