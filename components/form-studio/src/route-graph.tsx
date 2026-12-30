'use client';
import { MarkerType, useReactFlow } from '@xyflow/react';
import { useState, useEffect, useMemo, useRef } from 'react';

import { analyzeDefinition, type Progress } from '@kit/forms/model';
import type { FlowConnection } from '@kit/workflow-builder';

import { endingName } from './diagnostics';
import type { GraphProps } from './logic';
import type { PageNode } from './logic-card';
import { title, inspectStudioRoutes, describe, type Step } from './model';
import { useScenario } from './simulation';

export function useRouteGraph(props: GraphProps) {
  const { studio: s, scenarios, fields, layout, onLayout, readOnly } = props;

  const { definition: d } = s;

  const [simulation, toggle] = useState(false);

  // A page of a conversation is several screens, so say which.
  const [detail, expand] = useState(!!s.presentation.theme.conversation);

  const [map, mini] = useState(false);

  const [edge, select] = useState<string>();

  const [drawn, draw] = useState<{ page: string; to: string }>();

  const { setCenter, setViewport } = useReactFlow();

  const container = useRef<HTMLDivElement>(null);

  const [reset, request] = useState(0);

  const [compact, narrow] = useState(false);

  useEffect(() => {
    const el = container.current;

    if (!el) {
      return;
    }

    const observer = new ResizeObserver(() => narrow(el.clientWidth < 590));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [sizes, measure] = useState<
    Record<string, { width: number; height: number }>
  >({});

  const scenario = useScenario(s, scenarios);

  const progress: Progress | undefined = simulation
    ? scenario.progress
    : undefined;

  const warnings = useMemo(
    () =>
      analyzeDefinition(d, {
        customFields: s.extensions,
      }).warnings,
    [d, s.extensions],
  );

  const pages = useMemo(() => inspectStudioRoutes(d), [d]);

  const nodes: Array<PageNode> = [];

  const edges: Array<FlowConnection> = [];

  function add({
    id,
    label,
    x,
    y,
    step,
  }: {
    id: string;
    label: string;
    x: number;
    y: number;
    step?: Step | undefined;
  }) {
    let state = '';

    if (progress && step) {
      state = progress.steps.some((v) => v.id === step.id)
        ? 'Visited'
        : 'Skipped';
    }

    const invalid =
      !!step &&
      warnings.some(
        (w) => w.path[0] === 'steps' && d.steps[Number(w.path[1])] === step,
      );

    nodes.push({
      id,
      type: 'page',
      position: layout.positions[id] ?? { x, y },
      ...(sizes[id] && { measured: sizes[id] }),
      selected: step === s.step,
      data: {
        label,
        studio: s,
        state,
        invalid,
        detail,
        compact,
        ...(step && { step }),
      },
    });
  }

  function wire({
    source,
    target,
    caption,
    index,
    active,
  }: {
    source: string;
    target: string;
    caption: string;
    index: number;
    active: boolean;
  }) {
    const id = source + ':' + index;
    const link = { id, source, target, input: 'in', output: 'new' };
    let status: string | undefined;

    if (progress) {
      status = active ? 'completed' : 'skipped';
    }

    edges.push({
      id,
      source,
      target,
      type: 'route',
      sourceHandle: 'new',
      targetHandle: 'in',
      selected: edge === id,
      ariaLabel: caption,
      reconnectable: !readOnly && index >= 0 ? 'target' : false,
      markerEnd: { type: MarkerType.ArrowClosed },
      data: {
        link,
        caption,
        clearance: compact ? 112 : 144,
        invalid: false,
        machine: true,
        labelOffset:
          edges.filter((e) => e.source === source && e.target === target)
            .length *
            34 +
          (compact && index >= 0 ? -21 : 0),
        status,
        insert: undefined,
        edit: () => open(id),
      },
    });
  }

  function open(id: string) {
    const source = id.split(':')[0]!;

    if (source === '@start') {
      return;
    }

    s.select({ stepId: source });
    draw(undefined);
    select(id);
    toggle(false);
  }

  add({ id: '@start', label: 'Start', x: 0, y: 0 });

  wire({
    source: '@start',
    target: pages[0]!.step.id,
    caption: '',
    index: -1,
    active: true,
  });

  const finish = d.defaultOutcome ? '@end:' + d.defaultOutcome : '@end';

  let y = compact ? 94 : 118;

  const heights: Array<number> = [];

  pages.forEach(({ step, routes, fallback }, i) => {
    add({ id: step.id, label: title(step, d), x: 0, y, step });

    y +=
      (sizes[step.id]?.height ?? 110) +
      94 +
      Math.max(0, routes.length - 1) * 34;

    heights.push(y);
    const trace = progress?.branchTrace?.find((t) => t.stepId === step.id);
    const visited = !!progress?.steps.some((x) => x.id === step.id);

    for (const { branch, index } of routes) {
      const dest =
        typeof branch.to === 'string'
          ? branch.to
          : branch.to && '@end:' + branch.to.outcome;

      wire({
        source: step.id,
        target: dest ?? finish,
        caption: describe(d, branch.when),
        index,
        active: trace?.results[index] === 'matched',
      });
    }

    wire({
      source: step.id,
      target: fallback ?? finish,
      caption: 'Otherwise',
      index: -1,
      active: visited && !trace?.results.includes('matched'),
    });
  });

  if (!d.defaultOutcome) {
    add({ id: '@end', label: endingName(s, undefined), x: 0, y });
  }

  const outcomeColumn = compact ? 262 : 500;

  // An ending sits beside the row below the last page that leads to it.
  let free = 0;

  const leading = (id: string) =>
    pages.findLastIndex(({ routes }) =>
      routes.some(
        ({ branch }) =>
          typeof branch.to === 'object' && branch.to?.outcome === id,
      ),
    );

  const aside = [...(d.outcomes ?? [])]
    .map((o) => ({ o, row: leading(o.id) }))
    .sort((a, b) => a.row - b.row);

  aside.forEach(({ o, row }) => {
    const main = d.defaultOutcome === o.id;
    const at = Math.max(free, heights[row] ?? y);

    if (!main) {
      free = at + 120;
    }

    add({
      id: '@end:' + o.id,
      label: endingName(s, o.id),
      x: main ? 0 : outcomeColumn,
      y: main ? y : at,
    });
  });

  return {
    d,
    simulation,
    toggle,
    detail,
    expand,
    map,
    mini,
    edge,
    select,
    drawn,
    draw,
    setCenter,
    setViewport,
    container,
    reset,
    request,
    compact,
    sizes,
    measure,
    progress,
    pages,
    nodes,
    edges,
    open,
    aside,
    s,
    scenarios,
    fields,
    layout,
    onLayout,
    readOnly,
  };
}
