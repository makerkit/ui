import { Profiler, useMemo, useRef, useState } from 'react';

import { DataTable, type ColumnDef } from '@kit/data-table';
import {
  EntityDisplay,
  EntityMultiPicker,
  EntityPicker,
  RelatedEntities,
  entityOption,
  type SearchRequest,
} from '@kit/entity-picker';
import { KanbanBoard } from '@kit/kanban';
import { Button } from '@kit/ui/button';

import { CreationForm } from './form';
import { ServerExample } from './server-example';

function record(n: number) {
  return {
    id: String(n),
    label: 'Account ' + String(n).padStart(6, '0'),
    description: 'West region',
  };
}

const sample = (size: number) =>
  Array.from({ length: size }, (_, i) => record(i));

type Row = ReturnType<typeof record>;

const columns: ColumnDef<Row>[] = [
  {
    accessorKey: 'label',
    header: 'Customer',
    cell: ({ row }) => <EntityDisplay label={row.original.label} />,
  },
];

function Volume() {
  const metrics = useRef<HTMLOutputElement>(null);
  const [size, choose] = useState(100);
  const [scope, switchTo] = useState(0);
  const local = useMemo(() => sample(size), [size]);
  const [ids, set] = useState(() => sample(100).map((item) => item.id));
  const [calls, count] = useState(0);
  const [aborts, cancel] = useState(0);
  const [batches, batch] = useState(0);
  const [failure, fail] = useState(false);
  const [restricted, restrict] = useState(false);

  const remote = useMemo(
    () => ({
      ...entityOption,
      scopeKey: 'team-' + scope,
      async loadOptions({ search, page, signal }: SearchRequest) {
        count((n) => n + 1);
        await new Promise((resolve) => setTimeout(resolve, 240));
        if (signal.aborted) cancel((n) => n + 1);
        signal.throwIfAborted();
        const offset = (page - 1) * 25 + (Number(search) || 0);

        const options = Array.from({ length: 25 }, (_, i) =>
          record(offset + i),
        ).filter((item) => Number(item.id) < 100000);

        return { options, more: offset + 25 < 100000 };
      },
      async resolve(values: string[], signal: AbortSignal) {
        batch((n) => n + 1);
        await new Promise((resolve) => setTimeout(resolve, 180));
        signal.throwIfAborted();
        if (failure) throw Error();

        return values
          .filter((id) => id !== '2')
          .map((id) => ({
            ...record(Number(id)),
            description: 'Team ' + scope,
          }));
      },
    }),
    [scope, failure],
  );

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-xl font-semibold">Directory limits</h1>
      <div className="flex flex-wrap gap-2">
        {[0, 100, 1000, 10000].map((n) => (
          <Button
            key={n}
            variant={n === size ? 'default' : 'outline'}
            onClick={() => choose(n)}
          >
            {n} local
          </Button>
        ))}
      </div>
      <Profiler
        id="local-picker"
        onRender={() => {
          // Report commits without scheduling another render in the measured tree.
          const output = metrics.current;

          if (output)
            output.dataset.commits = String(
              Number(output.dataset.commits ?? 0) + 1,
            );
        }}
      >
        <EntityPicker
          {...entityOption}
          label="Local accounts"
          options={local}
          onChange={() => {}}
        />
      </Profiler>
      <EntityPicker
        {...remote}
        name="account"
        label="100000 accounts"
        placeholder="Search from account number"
        onChange={() => {}}
      />
      <EntityMultiPicker
        {...entityOption}
        name="shortcut"
        label="Team shortcuts"
        scopeKey={'team-' + scope}
        defaultValue={['0']}
        options={local}
        confirm
        getDisabled={(item) =>
          restricted && item.id === '1' ? 'Unavailable' : undefined
        }
        canRemove={(id) => (restricted && id === '0' ? false : undefined)}
        onChange={() => {}}
      />
      <EntityMultiPicker
        {...remote}
        label="Review accounts"
        value={ids}
        confirm
        onChange={set}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setTimeout(() => set(['4', '8']), 3000)}>
          External change in 3s
        </Button>
        <Button onClick={() => switchTo((n) => n + 1)}>Switch team</Button>
        <Button
          onClick={() => setTimeout(() => restrict((value) => !value), 3000)}
        >
          {restricted
            ? 'Restore shortcut permissions in 3s'
            : 'Restrict shortcuts in 3s'}
        </Button>
        <Button onClick={() => fail(!failure)}>
          {failure ? 'Restore resolution' : 'Fail resolution'}
        </Button>
      </div>
      <output
        ref={metrics}
        data-requests={calls}
        data-batches={batches}
        data-aborts={aborts}
      >
        {calls} searches · {aborts} canceled · {batches} resolution{' '}
        {batches === 1 ? 'batch' : 'batches'}
      </output>
      <h2 className="mt-6 font-semibold">Task dependencies</h2>
      <Dependencies />
    </div>
  );
}

const tasks = ['Confirm budget', 'Review requirements', 'Approve estimate'].map(
  (label, i) => ({
    id: String(i),
    label,
  }),
);

function Dependencies() {
  const [ids, set] = useState(['0']);

  return (
    <RelatedEntities
      {...entityOption}
      options={tasks}
      title="Blocked by"
      items={tasks.filter((item) => ids.includes(item.id))}
      onLink={(newIds) => set([...ids, ...newIds])}
      onUnlink={(item) => set(ids.filter((id) => id !== item.id))}
      renderItem={(item) => <EntityDisplay label={item.label} icon="↳" />}
    />
  );
}
export function Lab() {
  const [mode, show] = useState('Search');
  const records = useMemo(() => sample(300), []);

  const renderScenario = () => {
    if (mode === 'Contract') return <CreationForm />;

    if (mode === 'Assignment') return <ServerExample />;

    if (mode === 'Search') return <Volume />;

    if (mode === '100 cells') {
      return (
        <DataTable
          pagination={false}
          data={records.slice(0, 100)}
          getRowId={(r) => r.id}
          columns={columns}
        />
      );
    }

    return (
      <KanbanBoard
        columns={['Lead', 'Trial', 'Active'].map((id, i) => ({
          id,
          title: id,
          items: records.slice(i * 100, i * 100 + 100),
        }))}
        getId={(r) => r.id}
        getLabel={(r) => r.label}
        renderCard={(row) => <EntityDisplay label={row.label} />}
        canMove={() => false}
        onMove={async () => 'rejected'}
      />
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {['Search', 'Contract', 'Assignment', '100 cells', '300 cards'].map(
          (name) => (
            <Button key={name} variant="outline" onClick={() => show(name)}>
              {name}
            </Button>
          ),
        )}
      </div>
      {renderScenario()}
    </section>
  );
}
