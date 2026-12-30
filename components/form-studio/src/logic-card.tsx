'use client';
import {
  Handle,
  Position,
  useUpdateNodeInternals,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { FileText, Flag, Play, ChevronDown } from 'lucide-react';
import { useState, useEffect } from 'react';

import { WorkflowEdge } from '@kit/workflow-builder';

import { plainLabel } from './labels';
import { describe, type Step, type Studio } from './model';

export type PageNode = Node<
  {
    label: string;
    step?: Step;
    detail?: boolean;
    compact: boolean;
    studio: Studio;
    state: string;
    invalid: boolean;
  },
  'page'
>;

function Card({ data, id, selected, isConnectable }: NodeProps<PageNode>) {
  const { step, studio: s, state } = data;
  const update = useUpdateNodeInternals();
  const entry = id === '@start';
  const Icon = step ? FileText : Flag;
  const [expanded, set] = useState(false);
  const show = data.detail || expanded;

  // The title already names the first question of a page without a heading.
  // The card is named after its first question, so that one is not repeated.
  const questions =
    step?.fields.filter(
      (f) =>
        plainLabel(s.definition, f.label) !== data.label || !!f.visibleWhen,
    ) ?? [];

  useEffect(() => {
    update(id);
  }, [update, id, expanded, step, data.detail]);

  return (
    <div
      className={[
        'rounded-2xl border bg-card text-card-foreground shadow-sm',
        data.compact ? 'w-56 p-3' : 'w-72 p-4',
        selected && 'ring-2 ring-indigo-500 shadow-md',
        entry && 'flex items-center gap-3 py-3',
        state === 'Visited' && 'border-emerald-600',
        data.invalid && 'border-destructive',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {id !== '@start' && (
        <Handle
          type="target"
          id="in"
          position={Position.Top}
          isConnectable={isConnectable}
        />
      )}
      {entry ? (
        <>
          <span className="grid size-8 place-content-center rounded-xl bg-indigo-600 text-white">
            <Play size={15} fill="currentColor" />
          </span>
          <strong>{data.label}</strong>
        </>
      ) : (
        <>
          <div className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
            <span
              className={
                step
                  ? 'rounded-lg bg-indigo-500/10 p-1.5 text-indigo-700 dark:text-indigo-300'
                  : 'rounded-lg bg-emerald-500/10 p-1.5 text-emerald-700 dark:text-emerald-300'
              }
            >
              <Icon size={16} />
            </span>
            {step ? 'Page ' + (s.definition.steps.indexOf(step) + 1) : 'Ending'}
            <span className="ms-auto text-xs">
              {data.invalid && '⚠ Check route'} {state}
            </span>
          </div>
          <div className="mt-2 text-base font-semibold tracking-tight wrap-anywhere">
            {data.label}
          </div>
        </>
      )}
      {step && (
        <>
          {s.renderNode?.(step) ?? (
            <>
              {!data.detail && (
                <button
                  type="button"
                  aria-expanded={expanded}
                  className="nodrag text-muted-foreground hover:text-foreground mt-2 flex w-full items-center justify-between border-t pt-2 text-sm"
                  onClick={() => set(!expanded)}
                >
                  {step.fields.length}{' '}
                  {step.fields.length === 1 ? 'question' : 'questions'}{' '}
                  <ChevronDown
                    size={15}
                    className={expanded ? 'rotate-180' : ''}
                  />
                </button>
              )}
              {show && questions.length > 0 && (
                <ul className="mt-2 grid gap-1.5 border-t pt-2 text-xs">
                  {questions.map((f) => (
                    <li className="wrap-anywhere" key={f.id}>
                      {plainLabel(s.definition, f.label)}
                      {f.visibleWhen &&
                        ' · ' + describe(s.definition, f.visibleWhen)}
                      {'requiredWhen' in f &&
                        f.requiredWhen &&
                        ' · required if ' +
                          describe(s.definition, f.requiredWhen)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <Handle
            type="source"
            id="new"
            title="Drag to add a conditional route"
            position={Position.Bottom}
            isConnectable={isConnectable}
            style={{ width: 14, height: 14, background: 'var(--primary)' }}
          />
        </>
      )}
      {id === '@start' && (
        <Handle
          type="source"
          position={Position.Bottom}
          id="new"
          isConnectable={false}
        />
      )}
    </div>
  );
}

export const nodeTypes = { page: Card };

export const edgeTypes = { route: WorkflowEdge };
