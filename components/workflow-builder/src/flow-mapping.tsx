/// <reference types="./styles" />
'use client';
import { MarkerType, type Edge, type Connection } from '@xyflow/react';

import type { CanvasProps } from './canvas';
import { portList, indexSteps, type Link } from './model';
import type { FlowStep, FlowConnection } from './workflow-node';

export function toFlow({
  value,
  registry,
  selection = [],
  issues = [],
  onAction,
  duplicateDisabledReason,
  onInsert,
  hiddenSteps,
  edgeType,
  overlay,
}: CanvasProps) {
  const { definition: w, layout } = value;
  const specs = indexSteps(registry);
  const selected = new Set(selection);

  const nodes: Array<FlowStep> = w.nodes.map((node, i) => {
    const spec = specs.resolve(node);

    return {
      id: node.id,
      type: 'workflow',
      hidden: hiddenSteps?.has(node.id) ?? false,
      position: layout.positions[node.id] ?? { x: 0, y: i * 144 },
      selected: selected.has(node.id),
      ariaLabel: [
        node.name,
        spec?.kind ?? node.type,
        overlay?.nodes[node.id],
        issues.find((p) => p.node === node.id)?.message,
      ]
        .filter(Boolean)
        .join(' · '),
      data: {
        node,
        spec,
        ports: portList(spec, node),
        initial: w.initial === node.id,
        right: layout.direction === 'right',
        action: onAction,
        duplicateDisabledReason: duplicateDisabledReason?.(node),
        error: issues.find((p) => p.node === node.id)?.message,
        status: overlay?.nodes[node.id],
      },
    };
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));

  const edges: Array<FlowConnection> = w.edges.flatMap((link) => {
    const a = byId.get(link.source),
      b = byId.get(link.target);

    if (!a || !b || a.hidden || b.hidden) {
      return [];
    }

    const sourceHandle = a.data.ports.outputs.find((p) => p.id === link.output);

    if (
      !sourceHandle ||
      !b.data.ports.inputs.some((p) => p.id === link.input)
    ) {
      return [];
    }

    return [
      {
        id: link.id,
        source: link.source,
        target: link.target,
        sourceHandle: link.output,
        targetHandle: link.input,
        type: edgeType?.(link) ?? 'workflow',
        selected: selected.has(link.id),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 10,
          height: 10,
          color:
            overlay?.edges[link.id] === 'completed'
              ? 'var(--color-blue-500)'
              : 'var(--muted-foreground)',
        },
        ariaLabel:
          a.data.node.name +
          ' to ' +
          b.data.node.name +
          ' ' +
          (link.label ?? sourceHandle.label ?? ''),
        data: {
          link,
          adjacent:
            w.mode === 'machine' && (selected.has(a.id) || selected.has(b.id)),
          caption:
            link.label ||
            a.data.spec?.routeLabel?.(a.data.node, link.output, b.data.node) ||
            sourceHandle.label,
          insertLabel:
            'Insert between ' + a.data.node.name + ' and ' + b.data.node.name,
          insert: w.mode === 'automation' ? onInsert : undefined,
          machine: w.mode === 'machine',
          invalid: issues.some((p) => p.edge === link.id),
          status: overlay?.edges[link.id],
        },
      },
    ];
  });

  return { nodes, edges };
}

export function link(c: Connection | Edge, id: string): Link {
  return {
    id,
    source: c.source,
    target: c.target,
    input: c.targetHandle ?? 'in',
    output: c.sourceHandle ?? 'out',
  };
}
