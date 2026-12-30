import {
  type LucideIcon,
  BriefcaseBusiness,
  AlarmClock,
  UserRoundMinus,
  Sparkles,
  Trophy,
  Bookmark,
  Table2,
  Columns3,
  CalendarDays,
  UserRound,
  CircleDollarSign,
  Layers,
} from 'lucide-react';
import { useRef, useEffect, useMemo, useState } from 'react';

import type { TableView } from '@kit/data-table';
import {
  AiSearch,
  SavedViews,
  ViewSwitcher,
  compileFilters,
  defineFilters,
  object,
} from '@kit/filters';

import {
  type PipelineExtensions,
  Pipeline,
  customers,
  deal,
} from '../data-table-preview/crm';
import {
  fixtures,
  titles,
  pick,
  type RecordItem,
} from '../kanban-preview/fixtures';
import { builtIn, clock, condition, options, useCollection } from './minimal';
import { mockDealSearch, dealSuggestions } from './mock-search';
import { people, ownerAt } from './people';
const stages = titles.Pipeline;

const date = (month: string, n: number) =>
  month + '-' + String(n).padStart(2, '0');

const defaultFields = defineFilters<RecordItem>([
  {
    id: 'owner',
    type: 'user',
    label: 'Owner',
    frequent: true,
    ...people,
    get: (r) => (r.owner === 'Unassigned' ? null : r.owner),
  },
  {
    id: 'stage',
    type: 'status',
    label: 'Stage',
    frequent: true,
    options: options(stages),
  },
  {
    id: 'amount',
    type: 'currency',
    label: 'Value',
    frequent: true,
    operators: ['gt', 'gte', 'lt', 'lte', 'between', 'eq', 'neq'],
    format: (v) => '$' + v.replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  },
  { id: 'title', type: 'text', label: 'Company' },
  { id: 'deal', type: 'text', label: 'Opportunity', get: (r) => deal(r.n) },
  {
    id: 'chance',
    type: 'percentage',
    label: 'Probability',
    format: (v) => v + '%',
    get: (r) => pick([15, 35, 55, 80, 100, 0], stages.indexOf(r.stage)),
  },
  {
    id: 'close',
    type: 'date',
    label: 'Expected close',
    group: 'Dates',
    get: (r) => date(r.n % 4 === 3 ? '2027-02' : '2027-01', 10 + (r.n % 18)),
  },
  {
    id: 'last',
    type: 'date',
    label: 'Last activity',
    group: 'Dates',
    get: (r) => date('2026-12', 23 - (r.n % 17)),
  },
  {
    id: 'created',
    type: 'date',
    label: 'Created',
    group: 'Dates',
    get: (r) => date('2027-01', 1 + (r.n % 15)),
  },
  {
    id: 'follow',
    type: 'date',
    label: 'Follow-up',
    group: 'Dates',
    get: (r) => date('2027-01', 10 + (r.n % 18)),
  },
  {
    id: 'tags',
    type: 'tags',
    label: 'Tags',
    options: options(['Partner', 'Inbound', 'Expansion']),
    get: (r) => [
      r.n % 2 ? 'Inbound' : 'Partner',
      ...(r.n % 3 ? [] : ['Expansion']),
    ],
  },
]);

const high = condition('amount', 'gt', '40000');

const defaultViews = [
  builtIn('All deals'),
  builtIn('My deals', condition('owner', 'eq', 'Ada Lin')),
  builtIn('Closing this month', condition('close', 'during', 'thisMonth')),
  builtIn('High-value opportunities', high),
  builtIn(
    'Needs follow-up',
    condition('follow', 'before', '2027-01-15'),
    condition('stage', 'notIn', 'Lost', 'Won'),
  ),
  builtIn('Unassigned', condition('owner', 'isNull')),
  builtIn('Recently added', condition('created', 'during', 'last7Days')),
  builtIn('Won deals', condition('stage', 'eq', 'Won')),
];

const viewIcons: Record<string, [LucideIcon, string]> = {
  'all-deals': [
    BriefcaseBusiness,
    'bg-slate-500/10 text-slate-700 dark:text-slate-300',
  ],
  'my-deals': [UserRound, 'bg-blue-500/10 text-blue-600 dark:text-blue-400'],
  'closing-this-month': [
    CalendarDays,
    'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  ],
  'high-value-opportunities': [
    CircleDollarSign,
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  ],
  'needs-follow-up': [
    AlarmClock,
    'bg-orange-500/10 text-orange-700 dark:text-orange-400',
  ],
  unassigned: [
    UserRoundMinus,
    'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  ],
  'recently-added': [
    Sparkles,
    'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400',
  ],
  'won-deals': [Trophy, 'bg-amber-500/10 text-amber-700 dark:text-amber-400'],
};

function viewIcon(view: { id: string }, placement: 'tab' | 'manager') {
  if (placement === 'tab') return null;

  const [Icon, tone] = viewIcons[view.id] ?? [
    Bookmark,
    'bg-primary/10 text-primary',
  ];

  return (
    <span className={'grid size-7 place-items-center rounded-lg ' + tone}>
      <Icon size={16} />
    </span>
  );
}

interface Display {
  board: boolean;
  grouped: boolean;
  table: TableView;
}

const initial: Display = {
  board: false,
  grouped: false,
  table: {
    columnOrder: [],
    columnSizing: {},
    columnPinning: { left: ['title'], right: [] },
    columnVisibility: {},
    density: 'standard',
  },
};

function parse(raw: unknown): Display {
  if (
    !object(raw) ||
    typeof raw.board !== 'boolean' ||
    typeof raw.grouped !== 'boolean' ||
    !object(raw.table) ||
    !object(raw.table.columnPinning)
  )
    throw Error('Display unavailable');

  const table = raw.table;

  const strings = (list: unknown): string[] => {
    if (!Array.isArray(list) || list.some((x) => typeof x !== 'string'))
      throw Error('Invalid columns');

    return list;
  };

  const {
    density,
    columnSizing,
    columnOrder,
    columnVisibility,
    columnPinning,
  } = table;

  if (
    !object(columnSizing) ||
    !object(columnVisibility) ||
    !object(columnPinning) ||
    !(
      density === 'standard' ||
      density === 'comfortable' ||
      density === 'compact'
    )
  )
    throw Error('Invalid table preferences');

  const sizes: Record<string, number> = {},
    visible: Record<string, boolean> = {};

  for (const [key, value] of Object.entries(columnSizing)) {
    if (typeof value !== 'number' || !Number.isFinite(value))
      throw Error('Invalid width');

    sizes[key] = value;
  }

  for (const [key, value] of Object.entries(columnVisibility)) {
    if (typeof value !== 'boolean') throw Error('Invalid visibility');
    visible[key] = value;
  }

  return {
    board: raw.board,
    grouped: raw.grouped,
    table: {
      density,
      columnSizing: sizes,
      columnVisibility: visible,
      columnOrder: strings(columnOrder),
      columnPinning: {
        left: strings(columnPinning.left ?? []),
        right: strings(columnPinning.right ?? []),
      },
    },
  };
}

const seed = (large: boolean) =>
  (large ? fixtures('Pipeline', '1,000 records', stages) : customers).map(
    (r) => ({
      ...r,
      owner: ownerAt(r.n),
    }),
  );
export interface SalesIntegration {
  ownerValue: (name: string) => string | null;
  fields: typeof defaultFields;
  editor: NonNullable<import('@kit/filters').Decorators['editor']>;
  currentUser: string;
  render: (
    rows: RecordItem[],
    set: React.Dispatch<React.SetStateAction<RecordItem[]>>,
    latest: React.RefObject<RecordItem[]>,
  ) => PipelineExtensions;
}
export const salesFields = defaultFields;
export function Sales({
  large = false,
  integration,
}: {
  large?: boolean;
  integration?: SalesIntegration;
}) {
  const fields = integration?.fields ?? defaultFields;

  const searchDeals = useMemo(
    () => mockDealSearch(integration?.ownerValue),
    [integration],
  );

  const views = useMemo(
    () =>
      integration
        ? defaultViews.map((view) =>
            view.id === 'my-deals'
              ? builtIn(
                  'My deals',
                  condition('owner', 'eq', integration.currentUser),
                )
              : view,
          )
        : defaultViews,
    [integration],
  );

  const key = large ? 'pipelineLarge' : 'pipeline';
  const storage = 'filters:demo:ada:' + key + ':rows';

  const state = useCollection(
    integration ? 'entityPipeline' : key,
    fields,
    views,
    { initial, parse },
    {
      sortKeys: [
        'title',
        'deal',
        'amount',
        'stage',
        'owner',
        'chance',
        'next',
        'last',
        'close',
      ],
    },
  );

  const { filters, query, scope } = state;
  const [small, narrow] = useState(false);
  const [tools, showTools] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1100px)');
    const update = () => narrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const [rows, set] = useState(() => seed(large));
  const [message, notify] = useState('');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storage);

      if (stored) {
        const parsed = JSON.parse(stored);

        if (
          !Array.isArray(parsed) ||
          !parsed.every(
            (r) =>
              r &&
              typeof r.id === 'string' &&
              typeof r.title === 'string' &&
              stages.includes(r.stage) &&
              Number.isFinite(r.amount),
          )
        )
          throw Error();

        set(parsed);
      }
    } catch {
      notify('Local deal history unavailable.');
    }
  }, [storage]);

  const matches = useMemo(
    () =>
      compileFilters(fields, query, {
        ...clock,
        limits: {
          sortKeys: [
            'title',
            'deal',
            'amount',
            'stage',
            'owner',
            'chance',
            'next',
            'last',
            'close',
          ],
        },
        search: (r, text) =>
          (r.title + ' ' + deal(r.n))
            .toLowerCase()
            .includes(text.toLowerCase()),
      }),
    [query, fields],
  );

  const previous = useRef(rows);

  useEffect(() => {
    const old = previous.current;
    if (old === rows) return;
    previous.current = rows;
    const lost = old.filter(matches).length - rows.filter(matches).length;

    try {
      const serialized = JSON.stringify(rows);
      if (localStorage.getItem(storage) === serialized) return;
      localStorage.setItem(storage, serialized);

      notify(
        lost > 0
          ? 'Saved. ' + lost + ' no longer match this view.'
          : 'Changes saved',
      );
    } catch {
      notify('Changes kept in memory only.');
    }
  }, [rows, storage, matches]);

  const display = state.presentation!;

  function change(patch: Partial<Display>) {
    state.setPresentation({ ...display, ...patch });
  }

  const controls = {
    ...filters,
    shortcuts: [
      { label: 'Over $40k', rule: high },
      {
        label: 'My deals',
        rule: condition('owner', 'eq', integration?.currentUser ?? 'Ada Lin'),
      },
    ],
    decorators: {
      ...(integration ? { editor: integration.editor } : {}),
      icon: (field: { id: string; type: string }) => {
        if (field.id === 'owner') return <UserRound size={15} />;

        if (field.type === 'date') return <CalendarDays size={15} />;

        if (field.id === 'amount') return <CircleDollarSign size={15} />;

        if (field.id === 'stage') return <Layers size={15} />;

        return undefined;
      },
    },
  };

  const latest = useRef(rows);

  useEffect(() => {
    latest.current = rows;
  }, [rows]);

  const extensions = useMemo(
    () => integration?.render(rows, set, latest),
    [integration, rows],
  );

  if (!state.ready) return <p>Loading views…</p>;

  if (state.issue)
    return (
      <>
        {state.navigation}
        <p role="alert">{state.issue}</p>
      </>
    );

  return (
    <Pipeline
      controls={{
        hideTools: small && !tools,
        rows,
        extensions,
        changeRows: set,
        scope,
        matches,
        board: display.board,
        grouped: display.grouped,
        onGroup: (grouped) => change({ grouped }),
        navigation: message ? (
          <p role="status" className="text-muted-foreground mb-2 text-xs">
            {message}
          </p>
        ) : null,
        toolbar: (
          <SavedViews
            {...state.viewProps}
            renderIcon={viewIcon}
            filters={controls}
            placeholder="Search deals…"
            searchAction={
              <AiSearch
                triggerRender={<button data-deal-search="" />}
                filters={controls}
                onSearch={searchDeals}
                placeholder="Find deals by value, owner, stage or close date…"
                suggestions={dealSuggestions}
                description="Local demo · Start with “only” to narrow the current filters."
              />
            }
          />
        ),
        switcher: (
          <div className="flex items-center gap-1">
            {small && !display.board && (
              <button
                type="button"
                className="size-8 rounded-md border"
                aria-label="Display tools"
                aria-expanded={tools}
                onClick={() => showTools(!tools)}
              >
                •••
              </button>
            )}
            <ViewSwitcher
              compact={small}
              value={display.board ? 'board' : 'table'}
              onChange={(v) => change({ board: v === 'board' })}
              options={[
                { value: 'table', label: 'Table', icon: <Table2 size={14} /> },
                {
                  value: 'board',
                  label: 'Board',
                  icon: <Columns3 size={14} />,
                },
              ]}
            />
          </div>
        ),
        table: {
          sorting: query.sort,
          onSortingChange: (sort) => state.setQuery({ ...query, sort }),
          preferences: {
            value: display.table,
            onChange: (table) => change({ table }),
            defaults: initial.table,
          },
        },
      }}
    />
  );
}
