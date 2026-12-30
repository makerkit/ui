import {
  Building2,
  CalendarDays,
  Columns3,
  ContactRound,
  DollarSign,
  Layers,
  Percent,
  Table2,
  Tags,
  UserRound,
} from 'lucide-react';
import { useRef, useState, type ComponentType } from 'react';

import {
  FilterBuilder,
  ActiveFilters,
  compileFilters,
  defineFilters,
} from '@kit/filters';
import { KanbanBoard, type KanbanMove } from '@kit/kanban';
import {
  EditableProperty,
  PropertyList,
  PropertyGroup,
  Property,
  PropertyValue,
  StatusPicker,
  defineProperties,
  type PropertyOption,
  type WriteContext,
} from '@kit/properties';
import { Button } from '@kit/ui/button';

import {
  clock,
  builtIn,
  condition,
  useCollection,
} from '../filters-preview/minimal';
import { fixtures, owners } from '../kanban-preview/fixtures';
import { assignee, contacts, people, relation, Links } from './people';
const stages: PropertyOption[] = [
  { value: 'Qualified', label: 'Qualified', color: 'blue' },
  { value: 'Proposal', label: 'Proposal', color: 'amber' },
  { value: 'Won', label: 'Won', color: 'green' },
];

const tags: PropertyOption[] = [
  { value: 'partner', label: 'Partner', color: 'purple' },
  { value: 'growth', label: 'Expansion', color: 'blue' },
  { value: 'new', label: 'Inbound', color: 'green' },
];

const sample = fixtures(
  'Pipeline',
  'Default',
  stages.map((s) => s.value),
).slice(0, 9);

const companies = sample.map((row) => ({ id: row.id, label: row.title }));

const seed = sample.map(({ id, n, owner, title, stage, amount }) => ({
  id,
  name:
    title +
    ' · ' +
    ['Team rollout', 'Annual renewal', 'Platform upgrade'][n % 3],
  revision: 1,
  stage,
  amount,
  company: id as string | null,
  contact: contacts[n % 4]!.id as string | null,
  owner: people[owners.indexOf(owner)]!.id as string | null,
  close: '2027-04-' + (15 + n),
  probability: [55, 80, 100][n % 3]!,
  tags: n % 2 ? ['new'] : ['partner', 'growth'],
  notes:
    'Share the rollout plan with procurement before the April budget review.',
  related: ['contact-1'],
}));
export type Deal = (typeof seed)[number];
export const fields = defineProperties<Deal>()({
  name: { type: 'text', label: 'Deal name', required: true },
  stage: {
    type: 'status',
    label: 'Stage',
    options: stages,
    icon: <Layers size={14} />,
  },
  amount: {
    type: 'currency',
    label: 'Amount',
    currency: 'USD',
    min: 0,
    icon: <DollarSign size={14} />,
  },
  owner: { ...assignee, icon: <UserRound size={14} /> },
  company: { ...relation('Company', companies), icon: <Building2 size={14} /> },
  contact: {
    ...relation('Contact', contacts),
    icon: <ContactRound size={14} />,
  },
  close: {
    type: 'date',
    label: 'Expected close',
    icon: <CalendarDays size={14} />,
  },
  probability: {
    type: 'percentage',
    label: 'Probability',
    min: 0,
    max: 100,
    icon: <Percent size={14} />,
  },
  tags: {
    type: 'tags',
    label: 'Tags',
    options: tags,
    icon: <Tags size={14} />,
  },
  notes: { type: 'multiline', label: 'Notes' },
});
const filters = defineFilters<Deal>([
  {
    id: 'stage',
    type: 'status',
    label: 'Stage',
    options: stages.map(({ value, label }) => ({ value, label })),
  },
  { id: 'name', type: 'text', label: 'Deal' },
  { id: 'amount', type: 'currency', label: 'Amount' },
]);

const views = [
  builtIn('All deals'),
  builtIn('Qualified deals', condition('stage', 'eq', 'Qualified')),
  builtIn('Won deals', condition('stage', 'eq', 'Won')),
];

type Save = (row: Deal, patch: Partial<Deal>, move?: KanbanMove) => boolean;
export type GridProps = {
  inspecting: boolean;
  rows: Deal[];
  save: Save;
  open: (row: Deal) => void;
};
function Inspection({
  row,
  save,
  show,
}: {
  row: Deal;
  save: Save;
  show: () => void;
}) {
  function update<K extends keyof Deal>(key: K) {
    return (value: Deal[K], context: WriteContext) => {
      if (context.version !== row.revision || !save(row, { [key]: value }))
        return { ok: false, reason: 'conflict' } as const;
    };
  }

  const shared = { scopeKey: 'seller-1:' + row.id, version: row.revision };

  return (
    <aside
      aria-label="Deal inspector"
      className="bg-background min-w-0 space-y-5 border-s p-5 sm:px-6"
    >
      <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
        <span>Opportunity / D-{1204 + Number(row.id)}</span>
        <Button type="button" size="sm" variant="ghost" onClick={show}>
          Close
        </Button>
      </div>
      <h2 className="text-xl font-semibold tracking-tight">{row.name}</h2>
      <PropertyList layout="horizontal" density="compact" labelWidth="39%">
        <EditableProperty
          {...shared}
          {...fields.name}
          value={row.name}
          onSave={update('name')}
        />
        <EditableProperty
          {...shared}
          {...fields.stage}
          value={row.stage}
          commit="immediate"
          onSave={update('stage')}
        />
        <EditableProperty
          {...shared}
          {...fields.amount}
          value={row.amount}
          onSave={update('amount')}
        />
        <EditableProperty
          {...shared}
          {...fields.close}
          value={row.close}
          onSave={update('close')}
        />
        <EditableProperty
          {...shared}
          {...fields.probability}
          value={row.probability}
          onSave={update('probability')}
        />
        <EditableProperty
          {...shared}
          {...fields.tags}
          value={row.tags}
          onSave={update('tags')}
        />
      </PropertyList>
      <div className="border-t pt-4">
        <PropertyGroup title="Relationships" collapsible>
          <PropertyList layout="horizontal" density="compact" labelWidth="39%">
            <EditableProperty
              {...shared}
              {...fields.company}
              value={row.company}
              onSave={update('company')}
            />
            <EditableProperty
              {...shared}
              {...fields.contact}
              value={row.contact}
              onSave={update('contact')}
            />
            <EditableProperty
              {...shared}
              {...fields.owner}
              value={row.owner}
              onSave={update('owner')}
            />
          </PropertyList>
        </PropertyGroup>
      </div>
      <PropertyList layout="stacked" density="compact">
        <EditableProperty
          {...shared}
          {...fields.notes}
          value={row.notes}
          onSave={update('notes')}
        />
      </PropertyList>
      <PropertyList layout="horizontal">
        <Property
          label="External ID"
          readOnly
          copy={'HS-' + (4036 + Number(row.id))}
        >
          HS-{4036 + Number(row.id)}
        </Property>
      </PropertyList>
      <Links ids={row.related} change={(related) => save(row, { related })} />
      <Button
        variant="outline"
        type="button"
        size="sm"
        onClick={() => save(row, { amount: row.amount + 500 })}
      >
        Simulate external update
      </Button>
    </aside>
  );
}
export function Workspace({ Table }: { Table?: ComponentType<GridProps> }) {
  const [rows, set] = useState(seed);
  const latest = useRef(rows);
  const [selected, inspect] = useState<string | null>(seed[0]!.id);
  const [board, switchTo] = useState(!Table);
  const view = useCollection('property-deals', filters, views);
  const list = rows.filter(compileFilters(filters, view.query, clock));
  const active = rows.find((row) => row.id === selected);
  const open = (row: Deal) => inspect(row.id);

  const save: Save = (row, patch, move) => {
    const snapshot = latest.current;

    if (snapshot.find((item) => item.id === row.id)?.revision !== row.revision)
      return false;

    const updated = { ...row, ...patch, revision: row.revision + 1 };
    const next = snapshot.map((item) => (item.id === row.id ? updated : item));

    if (move) {
      next.splice(next.indexOf(updated), 1);

      const index =
        move.beforeId !== null
          ? next.findIndex((item) => item.id === move.beforeId)
          : next.length;

      if (index < 0) return false;
      next.splice(index, 0, updated);
    }

    latest.current = next;
    set(next);
    return true;
  };

  return (
    <div
      className={
        'relative grid min-w-0 ' +
        (active ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : '')
      }
    >
      <section aria-label="Deals" className="min-w-0 space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">
            Pipeline{' '}
            <span className="text-muted-foreground text-sm font-normal">
              {list.length} deals
            </span>
          </h1>
          <div className="flex gap-1">
            <FilterBuilder filters={view.filters} />
            {Table && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={board ? 'ghost' : 'secondary'}
                  onClick={() => switchTo(false)}
                >
                  <Table2 />
                  Table
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={board ? 'secondary' : 'ghost'}
                  onClick={() => switchTo(true)}
                >
                  <Columns3 />
                  Board
                </Button>
              </>
            )}
          </div>
        </div>
        {view.navigation}
        <ActiveFilters filters={view.filters} />
        {Table && !board ? (
          <Table inspecting={!!active} rows={list} open={open} save={save} />
        ) : (
          <KanbanBoard
            columns={stages.map((s) => ({
              id: s.value,
              title: s.label,
              items: list.filter((r) => r.stage === s.value),
            }))}
            getId={(r) => r.id}
            getLabel={(r) => r.name}
            canMove={() => rows.length === list.length}
            onMove={async (move, row) =>
              save(row, { stage: move.to }, move) ? 'accepted' : 'rejected'
            }
            renderDragOverlay={(row) => <strong>{row.name}</strong>}
            renderCard={(row) => (
              <div className="grid min-w-0 gap-3">
                <button
                  type="button"
                  className="text-start text-sm font-semibold hover:underline"
                  onClick={() => open(row)}
                >
                  {row.name}
                </button>
                <PropertyValue {...fields.amount} value={row.amount} />
                <div data-no-drag="">
                  <StatusPicker
                    {...fields.stage}
                    label={'Stage for ' + row.name}
                    value={row.stage}
                    onChange={(stage) => save(row, { stage })}
                  />
                </div>
              </div>
            )}
          />
        )}
      </section>
      {active && (
        <div className="max-lg:bg-background min-w-0 max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:overflow-y-auto">
          {!list.includes(active) && (
            <div role="status" className="bg-muted p-3 text-sm">
              This deal no longer matches the view.
            </div>
          )}
          <Inspection
            key={active.id}
            row={active}
            save={save}
            show={() => inspect(null)}
          />
        </div>
      )}
    </div>
  );
}
