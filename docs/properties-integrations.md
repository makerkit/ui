# Editing one record across views

Use [the deal workspace](../previews/properties/workspace.tsx) as a working example. In the shared explorer open **Editable Properties → Pipeline inspector**. Select **Qualified deals**, switch to Board, and change the first card to Won. The inspector stays open and reports that the deal left the view. Switch to **Won deals** to see it again. Open **Task sidebar** to edit multiple assignees or **Invoice review** to review a group. The [playground](../previews/properties/lab.tsx) lets you reproduce rejection, concurrent edits and revocation.

## People, companies and contacts

Use categorical controls for a finite option list owned by the field. Use Entity Picker for record IDs. Provide authorized snapshots as options only for complete directories. For paging supply stable loadOptions, resolve and scopeKey. Keep the record and access scope on the editor too. Unknown assignments stay in the draft until deliberately changed.

```tsx
'use client';
import { useState } from 'react';

import {
  AssigneePicker,
  EntityDisplay,
  entityOption,
} from '@kit/entity-picker';
import { EditableProperty, PropertyList } from '@kit/properties';

const people = [
  { id: 'p1', label: 'Ada Lin' },
  { id: 'p2', label: 'Otis Cole' },
];

export function Owner() {
  const [id, set] = useState<string | null>('p1');
  return (
    <PropertyList>
      <EditableProperty
        type="custom"
        label="Owner"
        value={id}
        onSave={set}
        scopeKey="team-a:deal-7:actor-4:policy-3"
        renderValue={(value) =>
          value === null ? (
            'Unassigned'
          ) : (
            <EntityDisplay
              label={people.find((p) => p.id === value)?.label ?? 'Unavailable'}
            />
          )
        }
        renderEditor={({ id, label, value, onChange, error, describedBy }) => (
          <AssigneePicker
            {...entityOption}
            id={id}
            label={label}
            options={people}
            autoFocus
            clearable
            value={value}
            onChange={onChange}
            error={error ?? ''}
            describedBy={describedBy ?? ''}
          />
        )}
      />
    </PropertyList>
  );
}
```

For a company or primary contact use EntityPicker with the appropriate directory. For multiple assignees pass an array to EntityMultiPicker. Keep many-to-many links in RelatedEntities with separate onLink and onUnlink mutations. [The adapters](../previews/properties/people.tsx) demonstrate all three. Recheck membership and eligibility when saving.

## A stable cell renderer

This example adapts a storage integer to the table's string draft and back. The mounted cell owns only temporary input. The caller checks the captured version and replaces its authoritative row before resolving commit. Throw a safe error on failure. The control must block saving when the visible text does not parse.

```tsx
'use client';
import { useMemo, useRef, useCallback } from 'react';

import { DataTable, EditableCell, type ColumnDef } from '@kit/data-table';
import {
  PropertyEditor,
  PropertyValue,
  defineProperties,
} from '@kit/properties';

type Bill = { id: string; cents: number; version: number };
const fields = defineProperties<Bill>()({
  cents: {
    label: 'Amount',
    type: 'currency',
    currency: 'USD',
    units: 'minor',
    min: 0,
  },
});
type Commit = (id: string, cents: number, version: number) => Promise<void>;

function Amount({ row, commit }: { row: Bill; commit: Commit }) {
  const error = useRef<string | undefined>(undefined);
  const reset = useCallback(
    () => () => {
      error.current = undefined;
    },
    [],
  );
  return (
    <EditableCell
      label="Amount"
      value={String(row.cents)}
      version={row.version}
      renderInput={(value, change) => (
        <div ref={reset}>
          <PropertyEditor
            {...fields.cents}
            autoFocus
            value={Number(value)}
            onDraftError={(message) => {
              error.current = message;
            }}
            onChange={(next) => change(String(next))}
          />
        </div>
      )}
      validate={() => error.current}
      commit={async (draft, version) => {
        if (typeof version !== 'number') throw Error('Missing version');
        await commit(row.id, Number(draft), version);
      }}
    >
      <PropertyValue {...fields.cents} value={row.cents} />
    </EditableCell>
  );
}

export function Bills({ rows, commit }: { rows: Bill[]; commit: Commit }) {
  const columns = useMemo<ColumnDef<Bill>[]>(
    () => [
      { accessorKey: 'id', header: 'Bill' },
      {
        accessorKey: 'cents',
        header: 'Amount',
        cell: ({ row }) => <Amount row={row.original} commit={commit} />,
      },
    ],
    [commit],
  );
  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      caption="Bills"
    />
  );
}
```

Keep commit stable. The [complete table](../previews/properties/table.tsx) passes dates and status IDs as strings, encodes tag arrays as JSON and maps an empty owner draft to null. These controls carry data-interactive. Do the same for custom action surfaces so a click cannot also navigate the row.

## Board moves and saved queries

Use one mutation for a status chosen through StatusPicker and a move from KanbanBoard. Keep the picker beside the grip and mark its wrapper data-no-drag. This example accepts only an authoritative write receipt. The app also owns the pending and failure state for direct status picks.

```tsx
'use client';
import { useState } from 'react';

import { KanbanBoard, type KanbanMove, type MoveResult } from '@kit/kanban';
import { StatusPicker } from '@kit/properties';

type Task = { id: string; title: string; stage: string; version: number };
type Change = (
  task: Task,
  stage: string,
  move?: KanbanMove,
) => Promise<MoveResult>;
const stages = ['Ready', 'Doing', 'Done'].map((value) => ({
  value,
  label: value,
}));

export function Tasks({ tasks, change }: { tasks: Task[]; change: Change }) {
  const [pending, set] = useState(false);
  const [error, fail] = useState('');
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <KanbanBoard
        columns={stages.map((s) => ({
          id: s.value,
          title: s.label,
          items: tasks.filter((t) => t.stage === s.value),
        }))}
        getId={(task) => task.id}
        getLabel={(task) => task.title}
        canMove={() => !pending}
        onMove={(move, task) => change(task, move.to, move)}
        renderCard={(task) => (
          <div>
            {task.title}
            <div data-no-drag="">
              <StatusPicker
                label={'Status of ' + task.title}
                options={stages}
                value={task.stage}
                disabled={pending}
                onChange={async (stage) => {
                  set(true);
                  fail('');
                  try {
                    const result = await change(task, stage);
                    if (result !== 'accepted')
                      fail('Check the latest task status.');
                  } catch {
                    fail('Refresh to check this change.');
                  } finally {
                    set(false);
                  }
                }}
              />
            </div>
          </div>
        )}
      />
    </>
  );
}
```

In the app, serialize competing writes and recheck allowed transitions, record version and neighbor IDs transactionally. Preserve request IDs across retries. Keep one useFilters owner and saved view selection above the layout switch. Compile only complete local collections. For paged lists filter authorized records before counting and paging on the server. Resolve an inspector by ID independently from the filtered page. Reconcile by version, update both views and announce when the record no longer matches. Disable ordering if a filtered view cannot describe a safe gap.

See [form adapters](properties-forms.md) for React Hook Form and TanStack Form and [the package guide](../components/properties/README.md) for the full editing contract.
