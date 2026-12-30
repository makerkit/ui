/// <reference types="./styles" />
'use client';
import {
  Handle,
  Position,
  useUpdateNodeInternals,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Node,
  type Edge,
  type EdgeProps,
  type NodeProps,
} from '@xyflow/react';
import {
  CircleAlert,
  Plus,
  Ellipsis,
  Check,
  Pause,
  Clock3,
  SkipForward,
} from 'lucide-react';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { StepIcon, type Registration } from './controls';
import type { Step, Ports, Link } from './model';

type NodeAction = 'add' | 'duplicate' | 'delete';

export type Data = {
  node: Step;
  spec: Registration | undefined;
  ports: Ports;
  right: boolean;
  error: string | undefined;
  status: string | undefined;
  duplicateDisabledReason?: string | undefined;
  initial: boolean;
  action: ((id: string, action: NodeAction) => void) | undefined;
};

export type FlowStep = Node<Data, 'workflow'>;

export type FlowConnection = Edge<{
  link: Link;
  edit?: () => void;
  labelOffset?: number;
  /** Half the width of the cards a longer route has to pass. */
  clearance?: number;
  caption?: string | undefined;
  insertLabel?: string;
  adjacent?: boolean;
  insert: ((id: string) => void) | undefined;
  invalid: boolean;
  machine: boolean;
  status: string | undefined;
}>;

export type Overlay = {
  nodes: Record<string, string>;
  edges: Record<string, string>;
};

function statusIcon(status: string) {
  switch (status) {
    case 'completed':
      return <Check size={15} />;
    case 'failed':
      return <CircleAlert size={15} />;
    case 'waiting':
      return <Pause size={15} />;
    case 'skipped':
      return <SkipForward size={15} />;
    default:
      return <Clock3 size={15} />;
  }
}

export const WorkflowNode = memo(function WorkflowNode({
  data,
  id,
  selected,
  isConnectable,
}: NodeProps<FlowStep>) {
  const { spec, node, ports, right, status, action } = data;

  const update = useUpdateNodeInternals();
  const [menu, setMenu] = useState(false);
  const signature = JSON.stringify(ports);
  const previous = useRef({ right, signature });

  useEffect(() => {
    if (
      previous.current.right !== right ||
      previous.current.signature !== signature
    ) {
      update(id);
    }

    previous.current = { right, signature };
  }, [id, right, signature, update]);

  function handles(side: 'inputs' | 'outputs') {
    const list = ports[side];
    const input = side === 'inputs';
    let position = input ? Position.Top : Position.Bottom;

    if (right) {
      position = input ? Position.Left : Position.Right;
    }

    return list.map((port, i) => (
      <Handle
        key={port.id}
        id={port.id}
        type={input ? 'target' : 'source'}
        position={position}
        data-step-port=""
        isConnectable={isConnectable}
        title={(port.label ?? port.id) + ' · ' + node.name}
        style={{
          [right ? 'top' : 'left']: ((i + 0.5) * 100) / list.length + '%',
          width: 12,
          height: 12,
          border: '2px solid var(--background)',
          background: 'var(--muted-foreground)',
        }}
      />
    ));
  }

  const unknown =
    !spec ||
    spec.version !== node.version ||
    spec.accepts?.(node.config) === false;

  let summary: ReactNode = spec?.description ?? spec?.kind;

  if (unknown) {
    summary = 'Unavailable · ' + node.type + ' v' + node.version;
  } else if (spec.kind === 'state') {
    summary =
      [data.initial && 'Initial', node.final && 'Final']
        .filter(Boolean)
        .join(' · ') || 'In progress';
  } else if (spec.summary) {
    summary = spec.summary(node.config, node);
  }

  return (
    <div
      data-slot="workflow-step"
      data-step-card=""
      data-step-selected={selected ? '' : undefined}
      data-step-error={data.error ? '' : undefined}
      className={
        'group/node bg-card text-card-foreground relative w-[244px] rounded-xl border shadow-xs ' +
        (selected
          ? 'border-blue-600 ring-3 ring-blue-500/15 dark:border-blue-400'
          : 'border-border hover:border-muted-foreground') +
        (spec?.unavailable ? ' opacity-70' : '')
      }
    >
      {handles('inputs')}
      {!unknown && spec.render ? (
        spec.render(node)
      ) : (
        <div className="flex min-h-[54px] items-center gap-2.5 px-3 py-2 pr-7!">
          <StepIcon spec={spec} />
          <div className="min-w-0 flex-1" data-step-text="">
            <div
              className="truncate text-sm font-semibold tracking-tight"
              title={node.name}
            >
              {node.name || 'Untitled'}
            </div>
            <div
              className="text-muted-foreground truncate text-xs"
              title={typeof summary === 'string' ? summary : undefined}
            >
              {summary}
            </div>
          </div>
          {data.error && (
            <span title={data.error} className="text-destructive">
              <CircleAlert className="size-4" />
            </span>
          )}
        </div>
      )}
      {status && (
        <span
          title={status}
          aria-label={status}
          role="img"
          className={
            'bg-card absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 ' +
            (status === 'failed'
              ? 'text-destructive'
              : 'text-blue-700 dark:text-blue-300')
          }
        >
          {statusIcon(status)}
        </span>
      )}
      {handles('outputs')}
      {action && (
        <Popover open={menu} onOpenChange={setMenu}>
          <PopoverTrigger
            render={
              <Button
                size="icon-sm"
                variant="outline"
                className="nodrag nopan absolute top-1/2 right-1.5 -translate-y-1/2 opacity-0 group-hover/node:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100"
                aria-label={'Actions for ' + node.name}
                onClick={(e) => e.stopPropagation()}
              />
            }
          >
            <Ellipsis />
          </PopoverTrigger>
          <PopoverContent
            className="nodrag nopan grid w-44 gap-1 p-1"
            onClick={(e) => e.stopPropagation()}
          >
            {(
              [
                [
                  'add',
                  ports.outputs.length > 1 ? 'Choose route' : 'Add after',
                ],
                ['duplicate', 'Duplicate'],
                ['delete', 'Remove'],
              ] as const
            ).map(([op, label]) =>
              op === 'add' && !ports.outputs.length ? null : (
                <Button
                  key={op}
                  variant="ghost"
                  size="sm"
                  className="justify-start"
                  disabled={
                    op === 'duplicate' && !!data.duplicateDisabledReason
                  }
                  title={
                    op === 'duplicate'
                      ? data.duplicateDisabledReason
                      : undefined
                  }
                  onClick={() => {
                    setMenu(false);
                    action(id, op);
                  }}
                >
                  {label}
                </Button>
              ),
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
});

export const WorkflowEdge = memo(function WorkflowEdge(
  props: EdgeProps<FlowConnection>,
) {
  let [path, x, y] = getBezierPath(props);
  // Route returns and longer transitions outside the intermediate cards.
  if (props.data?.machine) {
    const right = props.sourcePosition === Position.Right;
    const { clearance } = props.data;
    const beside = clearance ? clearance + 84 : 48;

    const u = right ? props.sourceX : props.sourceY,
      v = right ? props.targetX : props.targetY;

    const a = right ? props.sourceY : props.sourceX,
      b = right ? props.targetY : props.targetX;

    const point = (axis: number, side: number) =>
      right ? axis + ',' + side : side + ',' + axis;

    if (v < u || v - u > (right ? 260 : 156)) {
      const lane =
        v < u
          ? Math.min(a, b) - (right ? 76 : 176)
          : Math.max(a, b) + (right ? 70 : beside) + Math.round((v - u) / 5);

      const start = u + 24,
        end = v - 24;

      path =
        'M' +
        point(u, a) +
        ' Q' +
        point(start, a) +
        ' ' +
        point(start, a + (lane > a ? 16 : -16)) +
        ' L' +
        point(start, lane) +
        ' L' +
        point(end, lane) +
        ' L' +
        point(end, b + (lane > b ? 16 : -16)) +
        ' Q' +
        point(end, b) +
        ' ' +
        point(v, b);

      x = right ? (u + v) / 2 : lane;
      y = right ? lane : (u + v) / 2;
    }
  }

  const { data, id, selected } = props;
  let stroke = 'var(--muted-foreground)';

  if (selected || data?.adjacent || data?.status) {
    stroke = 'var(--color-blue-500, var(--primary))';
  }

  if (data?.status === 'skipped') {
    stroke = 'var(--border)';
  }

  if (data?.invalid || data?.status === 'failed') {
    stroke = 'var(--destructive)';
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        {...(props.markerEnd ? { markerEnd: props.markerEnd } : {})}
        style={{
          stroke,
          strokeWidth: selected || data?.status || data?.adjacent ? 2.2 : 1.4,
          strokeDasharray: data?.status === 'running' ? '6 4' : undefined,
        }}
      />
      {(data?.caption || data?.insert) && (
        <EdgeLabelRenderer>
          <div
            data-wire=""
            className="nodrag nopan group/wire absolute z-[1100] grid place-items-center"
            style={{
              transform:
                'translate(-50%, -50%) translate(' +
                x +
                'px, ' +
                (y + (data.labelOffset ?? 0)) +
                'px) scale(var(--wf-inverse,1))',
              pointerEvents: 'all',
            }}
          >
            {data.caption && (
              <span
                title={data.caption}
                className={
                  'bg-card rounded-full border px-2 py-0.5 text-xs font-medium ' +
                  (data.edit
                    ? 'max-w-60 text-center leading-tight '
                    : 'max-w-32 truncate ') +
                  (data.status === 'completed' || data.adjacent
                    ? 'border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'text-muted-foreground')
                }
              >
                {data.edit ? (
                  <button
                    type="button"
                    className="max-w-full whitespace-normal"
                    onClick={data.edit}
                  >
                    {data.caption}
                  </button>
                ) : (
                  data.caption
                )}
              </span>
            )}
            {data.insert && (
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                data-insert=""
                className={
                  'nodrag nopan bg-card size-6 rounded-full opacity-0 shadow-xs group-hover/wire:opacity-100 focus-visible:opacity-100 ' +
                  (data.caption ? 'absolute' : '')
                }
                aria-label={data.insertLabel}
                title={data.insertLabel}
                onClick={(e) => {
                  e.stopPropagation();
                  data.insert?.(id);
                }}
              >
                <Plus className="size-3.5" />
              </Button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

export const types = { workflow: WorkflowNode };

export const defaultEdges = { workflow: WorkflowEdge };
