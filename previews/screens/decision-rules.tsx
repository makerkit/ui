'use client';

import { GitBranch } from 'lucide-react';
import { useRef, useState } from 'react';

import { DataTable } from '@kit/data-table';
import type { Field } from '@kit/filters';
import {
  LogicEngine,
  compileLogic,
  type LogicDefinition,
  type LogicOutcome,
} from '@kit/logic-engine';
import { Button } from '@kit/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import { ScreenEmpty } from './workspace';

const clock = { now: new Date('2027-06-14T12:00:00Z'), zone: 'UTC' };

// This preview owns a draft and a separate applied definition for the current workspace.
export function useDecisionRules<T extends { id: string }>(
  records: T[],
  catalog: { fields: ReadonlyArray<Field<T>>; outcomes: LogicOutcome[] },
  initial: LogicDefinition,
  label: (row: T) => string,
) {
  const [live, publish] = useState(initial);
  const [draft, edit] = useState(initial);
  const [id, choose] = useState('');
  const evaluate = compileLogic(live, catalog, clock);
  const decide = (row: T) => evaluate(row).outcome;

  const editor = (
    <RulePreview
      {...{
        records,
        catalog,
        live,
        draft,
        id,
        choose,
        edit,
        publish,
        label,
        decide,
      }}
    />
  );

  return { decide, editor, choose };
}

function RulePreview<T extends { id: string }>({
  records,
  catalog,
  live,
  draft,
  id,
  choose,
  edit,
  publish,
  label,
  decide,
}: {
  records: T[];
  catalog: { fields: ReadonlyArray<Field<T>>; outcomes: LogicOutcome[] };
  live: LogicDefinition;
  draft: LogicDefinition;
  id: string;
  choose: (id: string) => void;
  edit: (draft: LogicDefinition) => void;
  publish: (draft: LogicDefinition) => void;
  label: (row: T) => string;
  decide: (row: T) => string;
}) {
  const [only, filter] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const selected = records.find((r) => r.id === id) ?? records[0];

  function preview() {
    try {
      return compileLogic(draft, catalog, clock);
    } catch {
      return null;
    }
  }

  const test = preview();

  const dirty = live !== draft;

  const name = (value: string) =>
    catalog.outcomes.find((o) => o.value === value)?.label;

  const impact = test
    ? records.map((row) => {
        const result = test(row);
        const before = decide(row);

        return {
          id: row.id,
          title: label(row),
          before: name(before),
          after: name(result.outcome),
          changed: before !== result.outcome,
          rule:
            draft.rules.find((r) => r.id === result.ruleId)?.name ?? 'Fallback',
        };
      })
    : [];

  const changes = impact.filter((row) => row.changed);

  return (
    <div className="scroll-mt-16 space-y-4" ref={panel}>
      <div className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-4 text-sm">
        {selected && records.length > 1 && (
          <Select
            value={selected.id}
            onValueChange={(value) => value && choose(value)}
            items={records.map((row) => ({ label: label(row), value: row.id }))}
          >
            <SelectTrigger className="max-w-full" aria-label="Test record">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {records.map((row) => (
                <SelectItem value={row.id} key={row.id}>
                  {label(row)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {selected && (
          <div className="min-w-0">
            <span className="text-muted-foreground">Current · </span>
            <span className="font-medium">{name(decide(selected))}</span>
            {test && dirty && <span> → {name(test(selected).outcome)}</span>}
          </div>
        )}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <span role="status" className="text-muted-foreground text-xs">
            {test
              ? changes.length + ' of ' + records.length + ' would change'
              : 'Finish the rules to preview changes'}
          </span>
          {dirty && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                filter(false);
                edit(live);
              }}
            >
              Discard
            </Button>
          )}
          <Button
            size="sm"
            disabled={!dirty || !test}
            onClick={() => {
              filter(false);
              publish(draft);
            }}
          >
            Apply rules
          </Button>
        </div>
      </div>
      <LogicEngine
        {...catalog}
        value={draft}
        onChange={edit}
        {...(selected && { sample: { record: selected, clock } })}
      />
      {test && records.length > 1 && (
        <DataTable
          caption="Rule impact"
          empty={
            <ScreenEmpty
              icon={GitBranch}
              title="No outcomes changed"
              description="The draft rules give every record the same outcome as the current rules."
              action={{
                label: 'Show all records',
                onClick: () => filter(false),
              }}
            />
          }
          data={only ? changes : impact}
          getRowId={(row) => row.id}
          layout="auto"
          pagination={
            records.length > 10 ? { mode: 'client', initialSize: 10 } : false
          }
          toolbar={
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold">Rule impact</h2>
              <Button
                size="sm"
                variant={only ? 'secondary' : 'outline'}
                aria-pressed={only}
                disabled={!dirty}
                onClick={() => filter(!only)}
              >
                Changes only
              </Button>
            </div>
          }
          columns={[
            {
              accessorKey: 'title',
              header: 'Record',
              cell: ({ row }) => (
                <button
                  className="font-medium hover:underline"
                  onClick={() => {
                    choose(row.original.id);
                    panel.current?.scrollIntoView({ block: 'start' });
                  }}
                >
                  {row.original.title}
                </button>
              ),
            },
            { accessorKey: 'before', header: 'Applied' },
            {
              accessorKey: 'after',
              header: 'Preview',
              cell: ({ row }) => (
                <span
                  className={
                    row.original.changed
                      ? 'rounded-md bg-blue-500/10 px-2 py-1 font-medium text-blue-700 dark:text-blue-300'
                      : ''
                  }
                >
                  {row.original.after}
                </span>
              ),
            },
            { accessorKey: 'rule', header: 'Matching rule' },
          ]}
        />
      )}
    </div>
  );
}
