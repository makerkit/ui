'use client';
import { useState } from 'react';

import { listFields } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import type {
  FlowDefinition,
  FlowField,
  Studio,
  StudioFieldAddress,
} from './model';
import { StudioSelect } from './picker';
import { plainLabel } from './recall';

const signs: Record<string, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  modulo: 'mod',
};

const operations = {
  multiply: 'Multiply',
  add: 'Add',
  subtract: 'Subtract',
  divide: 'Divide',
  modulo: 'Remainder',
};

/** A formula in words. One this form cannot name says so instead. */
export function describeFormula(
  definition: FlowDefinition,
  formula: unknown,
  depth = 0,
): string {
  if (!formula || typeof formula !== 'object' || !('op' in formula)) {
    return 'a custom calculation';
  }

  if (formula.op === 'value' && 'value' in formula) {
    return String(formula.value);
  }

  if (formula.op === 'field' && 'field' in formula) {
    const found = listFields(definition).find((f) => f.id === formula.field);
    return found ? plainLabel(definition, found.label) : 'a missing question';
  }

  const sign = signs[String(formula.op)];

  if (sign && 'left' in formula && 'right' in formula) {
    const [left, right] = [formula.left, formula.right].map((side) =>
      describeFormula(definition, side, depth + 1),
    );

    const text = left + ' ' + sign + ' ' + right;
    return depth ? '(' + text + ')' : text;
  }

  return 'a custom calculation';
}

export function Calculation({
  studio: s,
  field: f,
  target,
}: {
  studio: Studio;
  field: FlowField;
  target: StudioFieldAddress;
}) {
  const [left, a] = useState('');
  const [right, b] = useState('');
  const [operation, op] = useState('multiply');
  const [constant, input] = useState('1');

  if (f.type !== 'calculated' && f.type !== 'calculated_decimal') {
    return null;
  }

  const decimal = f.type === 'calculated_decimal';
  const fields = listFields(s.definition);

  const options = fields
    .slice(0, fields.indexOf(f))
    .filter((x) =>
      (decimal
        ? ['decimal', 'calculated_decimal']
        : ['number', 'rating', 'calculated']
      ).includes(x.type),
    )
    .map((x) => ({ value: x.id, label: plainLabel(s.definition, x.label) }));

  return (
    <div role="group" aria-label="Calculation" className="grid gap-2">
      <p className="text-xs">
        <span className="text-muted-foreground">Now </span>
        {describeFormula(s.definition, f.formula)}
      </p>
      <StudioSelect
        label="First amount"
        value={left}
        onChange={(chosen) => a(chosen)}
        choices={[{ value: '', label: 'Choose an earlier amount' }, ...options]}
      />
      <StudioSelect
        label="Operation"
        value={operation}
        onChange={(chosen) => op(chosen)}
        choices={Object.entries(operations)
          .filter(([value]) => !decimal || value !== 'divide')
          .map(([value, label]) => ({ value, label }))}
      />
      <StudioSelect
        label="Second amount"
        value={right}
        onChange={(chosen) => b(chosen)}
        choices={[{ value: '', label: 'A fixed amount' }, ...options]}
      />
      {!right && (
        <Input
          aria-label="Fixed amount"
          value={constant}
          onChange={(e) => input(e.target.value)}
        />
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!left || (!right && !constant)}
        onClick={() =>
          s.apply([
            {
              type: 'field.replace',
              target,
              field: {
                ...f,
                formula: {
                  op: operation,
                  left: { op: 'field', field: left },
                  right: right
                    ? { op: 'field', field: right }
                    : {
                        op: 'value',
                        value: decimal ? constant : Number(constant),
                      },
                },
              } as FlowField,
            },
          ])
        }
      >
        Use this calculation
      </Button>
    </div>
  );
}
