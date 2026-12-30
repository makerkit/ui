'use client';
import { Plus, Pencil } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { plainLabel } from './labels';
import {
  type Condition,
  type Studio,
  type Selection,
  type StudioRuleOperand,
  type StudioRuleOperator,
  listStudioRuleOperands,
  createStudioRuleClause,
  operators,
  describe,
} from './model';
import { StudioSelect } from './picker';

function present(operand: StudioRuleOperand): Condition {
  return { ...operand.reference, op: 'present' };
}

/** A choice is usually about one of its answers. */
function suggested(operand: StudioRuleOperand): Condition {
  const [option] = operand.options ?? [];

  return (
    (option &&
      operand.operators.includes('equals') &&
      createStudioRuleClause(operand, 'equals', option.value)) ||
    present(operand)
  );
}

const refId = (o: StudioRuleOperand) =>
  [o.reference.source, o.reference.field].join('/');

function Clause({
  condition: c,
  operands,
  onChange,
}: {
  condition: Condition;
  operands: ReadonlyArray<StudioRuleOperand>;
  onChange: (c: Condition) => void;
}) {
  const first = operands[0];

  if (!first) {
    return <p>Add an earlier question to use a rule.</p>;
  }

  const wrap = (
    <div className="flex flex-wrap gap-1">
      {(['all', 'any'] as const).map((op) => (
        <Button
          key={op}
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange({ op, conditions: [c, present(first)] })}
        >
          {op === 'all' ? '+ AND' : '+ OR'}
        </Button>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onChange({ op: 'not', condition: c })}
      >
        Not
      </Button>
    </div>
  );

  if ('conditions' in c) {
    return (
      <div className="grid gap-2 border-s-2 ps-2">
        <StudioSelect
          label="Match conditions"
          value={c.op}
          onChange={(chosen) =>
            onChange({ ...c, op: chosen === 'all' ? 'all' : 'any' })
          }
          choices={[
            { value: 'all', label: 'Match all' },
            { value: 'any', label: 'Match any' },
          ]}
        />
        {c.conditions.map((child, i) => (
          <div key={i} className="grid gap-1 border-b pb-2">
            <Clause
              condition={child}
              operands={operands}
              onChange={(next) =>
                onChange({
                  ...c,
                  conditions: c.conditions.map((v, j) => (i === j ? next : v)),
                })
              }
            />
            <button
              type="button"
              onClick={() => {
                const rest = c.conditions.filter((_, j) => i !== j);

                onChange(
                  rest.length === 1 ? rest[0]! : { ...c, conditions: rest },
                );
              }}
            >
              Remove clause
            </button>
          </div>
        ))}
      </div>
    );
  }

  if ('op' in c && c.op === 'not') {
    return (
      <div>
        Not{' '}
        <Clause
          condition={c.condition}
          operands={operands}
          onChange={(condition) => onChange({ ...c, condition })}
        />
        <button type="button" onClick={() => onChange(c.condition)}>
          Remove negation
        </button>
      </div>
    );
  }

  const operand =
    'field' in c
      ? operands.find(
          (o) =>
            o.reference.field === c.field && o.reference.source === c.source,
        )
      : undefined;

  const op = 'op' in c ? c.op : 'equals';

  if (
    !operand ||
    !(op === 'empty' || operand.operators.some((v) => v === op))
  ) {
    return (
      <button type="button" onClick={() => onChange(present(first))}>
        Replace this advanced or unavailable clause
      </button>
    );
  }

  const value = 'value' in c ? String(c.value) : '';
  const raw = 'equals' in c ? String(c.equals) : value;

  function change(o: StudioRuleOperand, key: string, text: string) {
    if (key === 'empty') {
      return onChange({ ...o.reference, op: 'empty' });
    }

    const next = createStudioRuleClause(o, key as StudioRuleOperator, text);

    if (next) {
      onChange(next);
    }

    return !!next;
  }

  const choices =
    operand.input === 'boolean'
      ? [
          { value: 'true', label: 'Yes' },
          { value: 'false', label: 'No' },
        ]
      : operand.options;

  return (
    <div className="grid min-w-0 gap-2">
      <StudioSelect
        label="Answer reference"
        value={refId(operand)}
        onChange={(chosen) =>
          onChange(present(operands.find((o) => refId(o) === chosen)!))
        }
        choices={operands.map((o) => ({
          value: refId(o),
          label:
            (o.reference.source ? o.reference.source + ' · ' : '') + o.label,
        }))}
      />
      <StudioSelect
        label="Operator"
        value={op}
        onChange={(chosen) =>
          change(
            operand,
            chosen,
            choices?.[0]?.value ?? (operand.input === 'number' ? '0' : ''),
          )
        }
        choices={[...operand.operators, 'empty' as const].map((k) => ({
          value: k,
          label: operators[k],
        }))}
      />
      {op !== 'present' &&
        op !== 'empty' &&
        (choices ? (
          <StudioSelect
            label="Condition value"
            value={raw}
            onChange={(chosen) => change(operand, op, chosen)}
            choices={choices}
          />
        ) : (
          <Input
            key={refId(operand) + op}
            type={operand.input}
            aria-label="Condition value"
            defaultValue={raw}
            required
            step="any"
            onChange={(e) =>
              e.target.setCustomValidity(
                change(operand, op, e.target.value) ? '' : 'Check this value.',
              )
            }
          />
        ))}
      {wrap}
    </div>
  );
}

export function ConditionEditor({
  studio: s,
  location,
  condition,
  label,
  question,
  open = false,
  onChange,
}: {
  studio: Studio;
  location: Selection;
  condition: Condition | undefined;
  label: string;
  /** Where a new rule starts. Otherwise at the first question. */
  question?: string | undefined;
  /** Start with the rule open, for one that was just asked for. */
  open?: boolean;
  onChange: (value: Condition | undefined) => void;
}) {
  const operands = listStudioRuleOperands(s.definition, location).map((o) => ({
    ...o,
    label: plainLabel(s.definition, o.label),
  }));

  const first = operands[0];
  const root = useRef<HTMLDivElement>(null);

  const start = () => ({
    value:
      condition ??
      suggested(
        operands.findLast((o) => o.reference.field === question) ?? first!,
      ),
    version: s.draft.getSnapshot().workingVersion,
  });

  const [editing, set] = useState(open && first ? start : undefined);
  const opened = useRef(!!editing);

  // Opening and closing replace the control that was used.
  useLayoutEffect(() => {
    if (opened.current === !!editing) {
      return;
    }

    opened.current = !!editing;

    if (document.activeElement === document.body) {
      root.current?.querySelector<HTMLElement>('button')?.focus();
    }
  });

  if (editing) {
    return (
      <div ref={root} className="min-w-0">
        <section className="grid min-w-0 gap-2 rounded-lg border p-2">
          <b>{label}</b>
          <Clause
            operands={operands}
            condition={editing.value}
            onChange={(value) => set({ ...editing, value })}
          />
          <p>{describe(s.definition, editing.value)}</p>
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              size="sm"
              onClick={(event) => {
                const invalid = event.currentTarget
                  .closest('section')
                  ?.querySelector<HTMLInputElement>('input:invalid');

                if (invalid) {
                  invalid.reportValidity();
                  return;
                }

                if (editing.version !== s.draft.getSnapshot().workingVersion) {
                  return s.report('This rule changed. Cancel and reopen it.');
                }

                onChange(editing.value);
                set(undefined);
              }}
            >
              Apply rule
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => set(undefined)}
            >
              Cancel
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div ref={root} className="grid min-w-0 gap-1">
      {condition && (
        <p className="text-muted-foreground wrap-anywhere">
          {describe(s.definition, condition)}
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 flex-1 justify-between"
          disabled={!first}
          title={first ? label : 'Add an earlier question first'}
          onClick={() => first && set(start())}
        >
          {label}
          {condition ? <Pencil /> : <Plus />}
        </Button>
        {condition && label !== 'Edit condition' && (
          <button type="button" onClick={() => onChange(undefined)}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
