'use client';
import { Check, History, FileText } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import {
  DataTable,
  type DataTableProps,
  type ColumnDef,
} from '@kit/data-table';
import {
  FilterBuilder,
  ActiveFilters,
  FilterSearch,
  type Filters,
} from '@kit/filters';

import {
  entries,
  compareEntries,
  type HistoricalResponse,
  type Display,
} from './history';
export type { HistoricalResponse } from './history';
import { PropertyList, Property, PropertyChanges } from '@kit/properties';
import { ActivityTimeline, type Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';

const english = (label: string) => label;
type Labels = { translate?: (label: string) => string };

export type ResponseRow = {
  id: string;
  respondent: string;
  revision: string;
  received: string;
  status: string;
  review: string;
};
export function SubmissionList<T extends ResponseRow>({
  data,
  filters,
  open,
  extra = [],
  renderRespondent,
  activeId,
  details,
  actions,
  ...table
}: Omit<DataTableProps<T>, 'columns' | 'getRowId' | 'toolbar'> & {
  filters: Filters;
  open: (r: T) => void;
  extra?: Array<ColumnDef<T>>;
  details?: Array<ColumnDef<T>>;
  activeId?: string;
  renderRespondent?: (response: T) => ReactNode;
  actions?: ReactNode;
}) {
  const t = table.translate ?? english;

  const columns = useMemo<Array<ColumnDef<T>>>(
    () => [
      {
        accessorKey: 'respondent',
        header: t('Respondent'),
        size: 210,
        meta: { makerkit: { mobilePriority: 0 } },
        enableHiding: false,
        cell: ({ row }) => (
          <button
            type="button"
            className="flex items-center gap-3 text-start font-medium hover:text-indigo-700 dark:hover:text-indigo-300"
            aria-current={activeId === row.original.id ? 'true' : undefined}
            onClick={() => open(row.original)}
          >
            {renderRespondent?.(row.original) ?? row.original.respondent}
          </button>
        ),
      },
      ...(details ??
        ([
          { accessorKey: 'received', header: t('Received') },
          { accessorKey: 'status', header: t('Status') },
          { accessorKey: 'revision', header: t('Revision') },
          { accessorKey: 'review', header: t('Review') },
        ] as Array<ColumnDef<T>>)),
      ...extra,
    ],
    [extra, open, activeId, renderRespondent, details, t],
  );

  return (
    <DataTable
      {...table}
      onRowClick={table.onRowClick ?? open}
      data={data}
      caption={table.caption ?? t('Submissions')}
      columns={columns}
      getRowId={(r) => r.id}
      toolbar={
        <div className="flex flex-wrap gap-2">
          <FilterSearch filters={filters} />
          <FilterBuilder filters={filters} />
          <ActiveFilters filters={filters} />
          {actions}
        </div>
      }
    />
  );
}
export function SubmissionViewer({
  response: r,
  display,
  translate: t = english,
}: Labels & {
  response: HistoricalResponse;
  display?: Display;
}) {
  if (r.deleted) {
    return <p>{t('Deleted submission')}</p>;
  }

  return (
    <section aria-label={t('Response')} className="grid gap-3">
      <PropertyList
        density="compact"
        layout="horizontal"
        labelWidth="41%"
        className="[&_dd]:font-medium [&_dl]:text-[13px]"
      >
        {entries(r, display, t).map((e) => (
          <Property key={e.key} label={e.label}>
            {e.text}
          </Property>
        ))}
      </PropertyList>
      <p className="text-muted-foreground text-xs">
        {r.received} · {r.id} · {r.revision} {r.outcome}
      </p>
    </section>
  );
}
export function SubmissionCompare({
  before,
  after,
  display,
  translate: t = english,
}: Labels & {
  before: HistoricalResponse;
  after: HistoricalResponse;
  display?: Display;
}) {
  const pair = compareEntries(before, after, { display, translate: t });

  if (!pair) {
    return <p>{t('Comparison unavailable')}</p>;
  }

  const [a, b] = pair;
  const all = new Map([...a, ...b]);
  const fields: Record<string, { type: 'text'; label: string }> = {};

  const previous: Record<string, string> = {},
    next: Record<string, string> = {};

  for (const [key, row] of all) {
    const x = a.get(key);
    const y = b.get(key);

    if (x?.masked || y?.masked) {
      continue;
    }

    fields[key] = { type: 'text', label: row.label };
    previous[key] = x?.text ?? t('Not present');
    next[key] = y?.text ?? t('Not present');
  }

  return (
    <PropertyChanges
      translate={t}
      fields={fields}
      before={previous}
      after={next}
    />
  );
}
export type Decision = {
  id: string;
  revision: string;
  version: number;
  action: string;
  requestId: string;
};
export type ReviewAction = {
  value: string;
  label: string;
  intent?: 'approve' | 'reject' | 'changes';
};
type ReviewProps = Labels & {
  response: HistoricalResponse;
  version: number;
  actions: ReadonlyArray<string | ReviewAction>;
  onRefresh?: (unconfirmed: Decision) => void;
  decide: (input: Decision) => Promise<void>;
  history: Array<Activity>;
  heading?: ReactNode;
  comparison?: ReactNode;
  children?: ReactNode;
  display?: Display;
};
export function SubmissionReview(props: ReviewProps) {
  return (
    <DecisionPanel
      {...props}
      key={JSON.stringify([
        props.response.id,
        props.response.revision,
        props.version,
      ])}
    />
  );
}
function DecisionPanel({
  response,
  version,
  actions,
  decide,
  history,
  heading,
  comparison,
  children,
  display,
  translate: t = english,
  onRefresh,
}: ReviewProps) {
  const [view, show] = useState('Answers');
  const [pending, set] = useState<Decision>();
  const [failed, fail] = useState<Decision>();

  const options = actions.map((action) =>
    typeof action === 'string'
      ? {
          value: action,
          label: t(action),
          intent: action === 'Approve' ? 'approve' : undefined,
        }
      : action,
  );

  const permits = (input: Decision) =>
    input.version === version &&
    options.some(({ value }) => value === input.action);

  async function submit(input: Decision) {
    if (pending || !permits(input)) {
      return;
    }

    set(input);

    try {
      await decide(input);
      fail(undefined);
    } catch {
      fail(input);
    } finally {
      set(undefined);
    }
  }

  if (response.deleted) {
    return <p>{t('Deleted submission')}</p>;
  }

  return (
    <article className="bg-card grid min-w-0 gap-4 p-5">
      {heading}
      <div className="flex gap-4 border-b">
        {['Answers', 'Activity', ...(comparison ? ['Changes'] : [])].map(
          (name) => (
            <button
              type="button"
              key={name}
              aria-pressed={name === view}
              onClick={() => show(name)}
              className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 border-b-2 border-transparent py-2 text-[13px] font-medium aria-pressed:border-indigo-600 aria-pressed:text-indigo-700 dark:aria-pressed:text-indigo-300"
            >
              {name === 'Answers' && <FileText size={14} />}
              {name === 'Activity' && <History size={14} />}
              {t(name)}
            </button>
          ),
        )}
      </div>
      {view === 'Answers' && (
        <SubmissionViewer
          translate={t}
          response={response}
          {...(display && { display })}
        />
      )}
      {view === 'Activity' &&
        (history.length ? (
          <ActivityTimeline translate={t} items={history} />
        ) : (
          <p className="text-muted-foreground text-sm">
            {t('No activity yet')}
          </p>
        ))}
      {view === 'Changes' && comparison}
      <div className="grid min-w-0 gap-3 border-t pt-4 empty:hidden">
        {children}
        <div className="flex flex-wrap gap-1.5 empty:hidden">
          {options.map(({ value: action, label, intent }) => (
            <Button
              type="button"
              key={action}
              size="sm"
              className={
                intent === 'approve'
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'flex-auto'
              }
              disabled={!!pending || !!failed}
              variant={intent === 'approve' ? 'default' : 'outline'}
              onClick={() =>
                void submit({
                  id: response.id,
                  revision: response.revision,
                  version,
                  action,
                  requestId: crypto.randomUUID(),
                })
              }
            >
              {intent === 'approve' && <Check />}
              {pending?.action === action ? t('Saving…') : label}
            </Button>
          ))}
        </div>
        {failed && (
          <div role="alert">
            {t('Decision unconfirmed. Refresh review state.')}{' '}
            {onRefresh && (
              <Button
                type="button"
                disabled={!!pending}
                onClick={() => onRefresh(failed)}
              >
                {t('Refresh review')}
              </Button>
            )}
            {permits(failed) && (
              <Button
                type="button"
                disabled={!!pending}
                onClick={() => void submit(failed)}
              >
                {t('Retry same decision')}
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
