import { Layers, ArrowUpRight, Columns3, Table2 } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  createContext,
  useContext,
  useMemo,
  useState,
  useCallback,
} from 'react';

import type { DataTableProps } from '@kit/data-table';
import { TableSelect } from '@kit/data-table';
import {
  DataTable,
  EditableCell,
  PersonCell,
  StatusCell,
  ProgressCell,
  type ColumnDef,
} from '@kit/data-table';
import { KanbanBoard } from '@kit/kanban';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import {
  fixtures,
  titles,
  owners,
  persist,
  pick,
  type RecordItem,
} from '../kanban-preview/fixtures';
export const field =
  'h-8 max-w-full rounded-md border bg-background px-2.5 text-xs';
const stages = titles.Pipeline;

const colors = [
  'bg-slate-400',
  'bg-sky-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-rose-500',
];

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const deal = (n: number) =>
  pick(
    [
      'Platform renewal',
      'Growth plan',
      'Team rollout',
      'Enterprise license',
      'Annual upgrade',
      'New market launch',
      'Pilot program',
    ],
    n,
  );
export const customers = fixtures('Pipeline', 'Default', stages);
export interface PipelineExtensions {
  owner: (row: RecordItem) => ReactNode;
  company: (row: RecordItem) => ReactNode;
  participants: (row: RecordItem) => ReactNode;
  card: (row: RecordItem) => ReactNode;
  inspector: (row: RecordItem) => ReactNode;
  bulk: (ids: string[], clear: () => void) => ReactNode;
}
export interface PipelineControls {
  extensions?: PipelineExtensions | undefined;
  toolbar: ReactNode;
  navigation: ReactNode;
  switcher: ReactNode;
  hideTools: boolean;
  matches: (row: RecordItem) => boolean;
  scope: string;
  board: boolean;
  table?: Pick<
    DataTableProps<RecordItem>,
    'preferences' | 'sorting' | 'onSortingChange'
  >;
  rows?: RecordItem[];
  changeRows?: React.Dispatch<React.SetStateAction<RecordItem[]>>;
  grouped?: boolean;
  onGroup?: (group: boolean) => void;
}
// The combined explorer supplies the adapter when Money Input is installed.
export const DealAmountContext = createContext<
  ((draft: string, change: (draft: string) => void) => ReactNode) | null
>(null);
export function Pipeline({ controls }: { controls?: PipelineControls } = {}) {
  const extensions = controls?.extensions;
  const amountEditor = useContext(DealAmountContext);
  const [localRows, setLocalRows] = useState<RecordItem[]>(customers);
  const rows = controls?.rows ?? localRows;
  const setRows = controls?.changeRows ?? setLocalRows;
  const [localBoard, setBoard] = useState(false);
  const board = controls?.board ?? localBoard;
  const [localGroup, setLocalGroup] = useState(false);
  const group = controls?.grouped ?? localGroup;
  const setGroup = controls?.onGroup ?? setLocalGroup;
  const [detail, show] = useState<string>();
  const [search, find] = useState('');
  const [stage, filter] = useState('');
  const [owner, assign] = useState('');
  const [large, setLarge] = useState(false);
  const [page, go] = useState({ key: '', pageIndex: 0, pageSize: 25 });

  const [lanes, pageLane] = useState<{
    scope: string;
    pages: Record<string, number>;
  }>({
    scope: '',
    pages: {},
  });

  const active = rows.find((r) => r.id === detail);

  const visible = controls
    ? rows.filter(controls.matches)
    : rows.filter(
        (r) =>
          (!stage || r.stage === stage) &&
          (!owner || owner === r.owner) &&
          (!large || r.amount >= 40000) &&
          (r.title + ' ' + deal(r.n))
            .toLowerCase()
            .includes(search.toLowerCase()),
      );

  const revenue = visible.reduce((sum, r) => sum + r.amount, 0);

  const update = useCallback(
    (item: RecordItem, patch: Partial<RecordItem>) =>
      setRows((old) => old.map((r) => (r === item ? { ...r, ...patch } : r))),
    [setRows],
  );

  const columns = useMemo<ColumnDef<RecordItem>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Company',
        size: extensions ? 220 : 176,
        enableHiding: false,
        meta: { makerkit: { mobilePriority: 0 } },
        cell: ({ row: { original: r } }) =>
          extensions?.company(r) ?? (
            <button
              className="flex max-w-full items-center gap-2.5 font-medium"
              onClick={() => show(r.id)}
            >
              <span
                className={
                  'grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold ' +
                  pick(
                    [
                      'bg-sky-100 text-sky-900',
                      'bg-orange-100 text-orange-900',
                      'bg-violet-100 text-violet-900',
                      'bg-emerald-100 text-emerald-900',
                      'bg-secondary text-secondary-foreground',
                    ],
                    r.n,
                  )
                }
              >
                {r.title[0]}
              </span>
              <span className="truncate">{r.title}</span>
            </button>
          ),
      },
      {
        id: 'deal',
        header: 'Opportunity',
        accessorFn: (r) => deal(r.n),
        size: 155,
      },
      {
        accessorKey: 'amount',
        header: 'Value',
        size: extensions ? 132 : 104,
        aggregationFn: 'sum',
        meta: { makerkit: { numeric: true, mobilePriority: 2 } },
        aggregatedCell: (ctx) => money.format(ctx.getValue<number>()),
        cell: ({ row: { original: r } }) => (
          <EditableCell
            presentation={extensions ? 'popover' : 'inline'}
            {...(extensions && amountEditor
              ? { renderInput: amountEditor }
              : {})}
            label="Deal value"
            type="number"
            value={String(r.amount)}
            validate={(text) =>
              Number.isSafeInteger(Number(text)) && Number(text) > 0
                ? undefined
                : 'Enter a positive whole dollar amount'
            }
            commit={async (text) => {
              await new Promise((resolve) => setTimeout(resolve, 350));
              if (Number(text) > 1000000) throw Error('Approval required');
              update(r, { amount: Number(text) });
            }}
          >
            {money.format(r.amount)}
          </EditableCell>
        ),
      },
      {
        accessorKey: 'stage',
        header: 'Stage',
        size: extensions ? 152 : 137,
        meta: { makerkit: { mobilePriority: 1 } },
        cell: ({ row: { original: r } }) => (
          <EditableCell
            presentation={extensions ? 'popover' : 'inline'}
            label="Stage"
            options={stages}
            value={r.stage}
            commit={async (value) => update(r, { stage: value })}
          >
            <StatusCell dot={pick(colors, stages.indexOf(r.stage))}>
              {r.stage}
            </StatusCell>
          </EditableCell>
        ),
      },
      {
        accessorKey: 'owner',
        header: 'Owner',
        size: extensions ? 196 : 134,
        cell: (ctx) =>
          extensions?.owner(ctx.row.original) ?? (
            <PersonCell name={ctx.row.original.owner} />
          ),
      },
      ...(extensions
        ? [
            {
              id: 'participants',
              header: 'Participants',
              size: 150,
              cell: ({ row }) => extensions.participants(row.original),
            } satisfies ColumnDef<RecordItem>,
          ]
        : []),
      {
        id: 'chance',
        header: 'Probability',
        size: 124,
        accessorFn: (r) =>
          pick([15, 35, 55, 80, 100, 0], stages.indexOf(r.stage)),
        cell: (ctx) => (
          <ProgressCell label="Probability" value={ctx.getValue<number>()} />
        ),
      },
      {
        id: 'next',
        header: 'Next action',
        accessorFn: (r) =>
          pick(
            [
              'Book discovery',
              'Send brief',
              'Review terms',
              'Call buyer',
              'Onboard',
              'Follow up',
            ],
            stages.indexOf(r.stage),
          ),
        size: 137,
      },
      {
        id: 'last',
        header: 'Last contact',
        accessorFn: (r) => `Dec ${23 - (r.n % 17)}, 2026`,
        size: 126,
      },
      {
        id: 'close',
        header: 'Expected close',
        accessorFn: (r) =>
          controls
            ? `${r.n % 4 === 3 ? 'Feb' : 'Jan'} ${10 + (r.n % 18)}, 2027`
            : `Jan ${10 + (r.n % 20)}, 2027`,
        size: 134,
      },
    ],
    [update, !!controls, extensions, amountEditor],
  );

  const filters = controls?.toolbar ?? (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        className={field + ' w-44'}
        value={search}
        placeholder="Search deals…"
        aria-label="Search deals"
        onChange={(e) => find(e.target.value)}
      />
      <TableSelect
        label="Stage filter"
        value={stage}
        options={[{ value: '', label: 'All stages' }, ...stages]}
        onChange={filter}
      />
      <TableSelect
        label="Owner filter"
        value={owner}
        options={[{ value: '', label: 'All owners' }, ...owners]}
        onChange={assign}
      />
      <button
        aria-pressed={large}
        className={field + ' aria-pressed:bg-muted'}
        onClick={() => setLarge(!large)}
      >
        {large ? '× ' : ''}$40k+
      </button>
      {(stage || search || owner || large) && (
        <button
          onClick={() => {
            filter('');
            find('');
            assign('');
            setLarge(false);
          }}
        >
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <>
      <header
        className={
          controls
            ? 'mb-4 flex items-center justify-between gap-2 md:mb-6'
            : 'mb-6 flex flex-wrap items-center justify-between gap-3'
        }
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Sales pipeline
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {visible.length} opportunities · {money.format(revenue)} total value
          </p>
        </div>
        {controls ? (
          controls.switcher
        ) : (
          <div className="bg-muted flex rounded-lg p-1">
            {['Table', 'Board'].map((name, i) => (
              <button
                className="aria-pressed:bg-background flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium aria-pressed:shadow-xs"
                key={name}
                aria-pressed={board === !!i}
                onClick={() => setBoard(!!i)}
              >
                {i ? <Columns3 size={15} /> : <Table2 size={15} />}
                {name}
              </button>
            ))}
          </div>
        )}
      </header>
      {controls?.navigation}
      {board ? (
        <div className="flex h-[72dvh] flex-col gap-4">
          <div className="shrink-0">{filters}</div>
          <KanbanBoard
            columns={stages.map((id) => {
              const items = visible.filter((r) => r.stage === id);
              if (!controls) return { id, title: id, items };
              const pages = lanes.scope === controls.scope ? lanes.pages : {};
              const take = pages[id] ?? 20;

              return {
                id,
                title: id,
                items: items.slice(0, take),
                total: items.length,
                ...(items.length > take
                  ? {
                      loadMore: () =>
                        pageLane({
                          scope: controls.scope,
                          pages: { ...pages, [id]: take + 20 },
                        }),
                    }
                  : {}),
              };
            })}
            getId={(r) => r.id}
            getLabel={(r) => r.title}
            renderCard={(r) => (
              <>
                <button onClick={() => show(r.id)} className="text-start">
                  <strong>{r.title}</strong>
                  <div>
                    {money.format(r.amount)} · {r.owner}
                  </div>
                </button>
                {extensions?.card(r)}
              </>
            )}
            canMove={(_, to, from) =>
              !controls?.table?.sorting?.length || to !== from
            }
            onMove={async (move) => {
              setRows((old) => persist(old, move));
              return 'accepted';
            }}
          />
        </div>
      ) : (
        <DataTable
          controls={!controls?.hideTools}
          caption="Opportunities"
          data={visible}
          columns={columns}
          getRowId={(r) => r.id}
          preferences={{
            key: 'demo.sales',
            defaults: { columnPinning: { left: ['title'] } },
          }}
          {...controls?.table}
          {...(controls
            ? {
                pagination: {
                  mode: 'client' as const,
                  value: {
                    pageIndex: page.key === controls.scope ? page.pageIndex : 0,
                    pageSize: page.pageSize,
                  },
                  onChange: (value: { pageIndex: number; pageSize: number }) =>
                    go({ ...value, key: controls.scope }),
                },
              }
            : {})}
          toolbar={filters}
          grouping={group ? ['owner'] : []}
          renderTools={(table) => {
            const renderControls = () => {
              if (controls) return <Layers size={15} />;

              if (group) return 'Ungroup';

              return 'Group by owner';
            };

            return controls?.hideTools ? null : (
              <Button
                size="sm"
                variant="outline"
                aria-pressed={group}
                aria-label={group ? 'Ungroup' : 'Group by owner'}
                title={group ? 'Ungroup' : 'Group by owner'}
                onClick={() => {
                  table.getColumn('owner')?.toggleVisibility(true);
                  setGroup(!group);
                }}
              >
                {renderControls()}
              </Button>
            );
          }}
          selection={{
            scope:
              controls?.scope ?? JSON.stringify([search, stage, owner, large]),
            label: (r) => r.title,
            renderActions: (payload, clear) =>
              extensions && payload.mode === 'ids' ? (
                extensions.bulk(payload.ids, clear)
              ) : (
                <TableSelect
                  label="Reassign deals"
                  placeholder="Reassign to…"
                  value={null}
                  options={owners}
                  onChange={(owner) => {
                    if (payload.mode === 'ids')
                      setRows(
                        rows.map((r) =>
                          payload.ids.includes(r.id) ? { ...r, owner } : r,
                        ),
                      );

                    clear();
                  }}
                />
              ),
          }}
          renderRowActions={(r) => (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={'Open ' + r.title}
              onClick={() => show(r.id)}
            >
              <ArrowUpRight />
            </Button>
          )}
        />
      )}
      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) show(undefined);
        }}
      >
        <DialogContent
          className={
            extensions ? 'max-h-[90dvh] overflow-y-auto sm:max-w-lg' : ''
          }
        >
          <DialogTitle>{active?.title}</DialogTitle>
          {active && (
            <>
              <p>
                {deal(active.n)} · {money.format(active.amount)}
              </p>
              {extensions?.inspector(active) ?? (
                <PersonCell name={active.owner} />
              )}
              {!extensions && <p>{active.stage}</p>}
              <Button
                onClick={() => {
                  update(active, { stage: 'Won' });
                  show(undefined);
                }}
              >
                Mark won
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
