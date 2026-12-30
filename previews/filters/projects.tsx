import { useMemo, useState } from 'react';

import { compileFilters, defineFilters, SavedViews } from '@kit/filters';
import { KanbanBoard } from '@kit/kanban';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { Issue } from '../kanban-preview/cards';
import {
  fixtures,
  persist,
  pick,
  titles,
  type RecordItem,
} from '../kanban-preview/fixtures';
import { condition, clock, builtIn, options, useCollection } from './minimal';
import { ownerAt, people } from './people';
const lanes = titles.Delivery;

const fields = defineFilters<RecordItem>([
  {
    id: 'owner',
    label: 'Assignee',
    type: 'user',
    ...people,
    get: (r) => (r.owner === 'Unassigned' ? null : r.owner),
    frequent: true,
  },
  {
    id: 'stage',
    label: 'Status',
    type: 'status',
    options: options(lanes),
    frequent: true,
  },
  {
    id: 'priority',
    label: 'Priority',
    type: 'select',
    options: options(['High', 'Low', 'Medium']),
    get: (r) => pick(['High', 'Low', 'Medium'], r.n),
  },
  {
    id: 'project',
    label: 'Project',
    type: 'select',
    options: options(['Platform', 'UX', 'Billing', 'API']),
    get: (r) => pick(['Platform', 'UX', 'Billing', 'API'], r.n),
  },
  {
    id: 'labels',
    label: 'Labels',
    type: 'tags',
    options: options(['Blocked', 'Research', 'Design', 'QA']),
    get: (r) => [r.n % 2 ? 'Research' : 'QA', r.n % 3 ? 'Design' : 'Blocked'],
  },
  {
    id: 'due',
    type: 'date',
    label: 'Due date',
    get: (r) => '2027-06-' + (10 + (r.n % 18)),
  },
  {
    id: 'created',
    type: 'date',
    label: 'Created date',
    get: (r) => '2027-05-' + (10 + (r.n % 18)),
  },
  {
    id: 'complete',
    type: 'boolean',
    label: 'Completed',
    get: (r) => r.stage === 'Done',
  },
]);

const views = [
  builtIn('All tasks'),
  builtIn('My tasks', condition('owner', 'eq', 'Ada Lin')),
  builtIn(
    'Overdue',
    condition('complete', 'false'),
    condition('due', 'before', '2027-06-15'),
  ),
  builtIn('Due this week', condition('due', 'during', 'thisWeek')),
  builtIn('Unassigned', condition('owner', 'isNull')),
  builtIn('High priority', condition('priority', 'eq', 'High')),
  builtIn('Blocked', condition('labels', 'any', 'Blocked'), {
    match: 'any',
    rules: [
      condition('stage', 'eq', 'Backlog'),
      condition('stage', 'eq', 'In Review'),
    ],
  }),
];
export function Projects({
  actions,
}: {
  actions?: (
    row: RecordItem,
    patch: (value: Partial<RecordItem>) => void,
  ) => React.ReactNode;
} = {}) {
  const state = useCollection('delivery', fields, views);

  const [rows, set] = useState(() =>
    fixtures('Delivery', 'Default', lanes).map((r) => ({
      ...r,
      owner: ownerAt(r.n),
    })),
  );

  const [detail, show] = useState<RecordItem>();
  const [message, notify] = useState('');
  const [reject, deny] = useState(false);
  const [busy, pending] = useState(false);

  const [pages, more] = useState<{
    scope: string;
    counts: Record<string, number>;
  }>({
    scope: '',
    counts: {},
  });

  const counts = state.scope === pages.scope ? pages.counts : {};

  const matches = useMemo(
    () =>
      compileFilters(fields, state.query, {
        ...clock,
        now: new Date('2027-06-15T12:00Z'),
        search: (r, t) => r.title.toLowerCase().includes(t.toLowerCase()),
      }),
    [state.query],
  );

  const visible = rows.filter(matches);

  return (
    <section className="flex h-[82dvh] min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Project delivery
        </h1>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            disabled={busy}
            checked={reject}
            onChange={(e) => deny(e.target.checked)}
          />
          Reject next move
        </label>
      </div>
      <div inert={busy}>
        <SavedViews
          {...state.viewProps}
          filters={state.filters}
          placeholder="Search tasks…"
        />
      </div>
      {state.issue ? (
        <p role="alert">{state.issue}</p>
      ) : (
        <>
          <p role="status" className="text-muted-foreground text-xs">
            {visible.length} tasks · {message || 'June 15, 2027'}
          </p>
          <KanbanBoard
            columns={lanes.map((id) => {
              const items = visible.filter((row) => row.stage === id);
              const take = counts[id] ?? 3;

              return {
                id,
                title: id,
                items: items.slice(0, take),
                total: items.length,
                ...(items.length > take
                  ? {
                      loadMore: () =>
                        more({
                          scope: state.scope,
                          counts: { ...counts, [id]: take + 3 },
                        }),
                    }
                  : {}),
              };
            })}
            getId={(r) => r.id}
            getLabel={(r) => r.title}
            renderCard={(row) => (
              <>
                <Issue showOwner={!actions} row={row} open={() => show(row)} />
                {actions?.(row, (patch) =>
                  set((current) =>
                    current.map((item) =>
                      item === row ? { ...item, ...patch } : item,
                    ),
                  ),
                )}
              </>
            )}
            canMove={(_, to, from) => to !== from || !state.query.sort.length}
            beforeMove={async (move) =>
              move.to !== 'Done' || window.confirm('Mark this task complete?')
            }
            onMove={async (move, row) => {
              pending(true);
              await new Promise((resolve) => setTimeout(resolve, 350));
              pending(false);

              if (reject) {
                deny(false);
                notify('Move declined. Try again.');
                return 'rejected';
              }

              if (
                ![move.beforeId, move.afterId].every(
                  (id) =>
                    id === null ||
                    rows.some((r) => r.id === id && r.stage === move.to),
                )
              )
                return 'rejected';

              set((current) => persist(current, move));

              notify(
                matches({ ...row, stage: move.to })
                  ? 'Task moved'
                  : 'Moved. Task no longer matches this view.',
              );

              return 'accepted';
            }}
          />
        </>
      )}
      <Dialog
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) show(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>{detail?.title}</DialogTitle>
          {detail?.stage} · {detail?.owner}
        </DialogContent>
      </Dialog>
    </section>
  );
}
