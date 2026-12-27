/// <reference path="./styles.d.ts" />
'use client';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Panel,
  Handle,
  Position,
  useUpdateNodeInternals,
  useReactFlow,
  MarkerType,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Node,
  type Edge,
  type EdgeProps,
  type NodeProps,
  type AriaLabelConfig,
  type Connection,
  type EdgeTypes,
  type Viewport,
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
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { StepIcon, type Registry, type Registration } from './controls';
import {
  portList,
  checkConnection,
  type Step,
  type Ports,
  type Point,
  type Issue,
  type Draft,
  type Command,
  type Link,
} from './model';

import '@xyflow/react/style.css';
type NodeAction = 'add' | 'duplicate' | 'delete';
type Data = {
  node: Step;
  spec: Registration | undefined;
  ports: Ports;
  right: boolean;
  error: string | undefined;
  status: string | undefined;
  initial: boolean;
  action: ((id: string, action: NodeAction) => void) | undefined;
};
export type FlowStep = Node<Data, 'workflow'>;
export type FlowConnection = Edge<{
  link: Link;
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
export const WorkflowNode = memo(function WorkflowNode({
  data,
  id,
  selected,
  isConnectable,
}: NodeProps<FlowStep>) {
  const { spec, node, ports, right, status, action } = data;
  const StatusIcon =
    new Map([
      ['completed', Check],
      ['failed', CircleAlert],
      ['waiting', Pause],
      ['skipped', SkipForward],
    ]).get(status ?? '') ?? Clock3;
  const update = useUpdateNodeInternals();
  const [menu, setMenu] = useState(false);
  const signature = JSON.stringify(ports);
  const previous = useRef({ right, signature });
  useEffect(() => {
    if (
      previous.current.right !== right ||
      previous.current.signature !== signature
    )
      update(id);
    previous.current = { right, signature };
  }, [id, right, signature, update]);
  function handles(side: 'inputs' | 'outputs') {
    const list = ports[side];
    const input = side === 'inputs';
    let position = input ? Position.Top : Position.Bottom;
    if (right) position = input ? Position.Left : Position.Right;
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
  if (unknown) summary = 'Unavailable · ' + node.type + ' v' + node.version;
  else if (spec.kind === 'state')
    summary =
      [data.initial && 'Initial', node.final && 'Final']
        .filter(Boolean)
        .join(' · ') || 'In progress';
  else if (spec.summary) summary = spec.summary(node.config, node);
  return (
    <div
      data-step-card=""
      data-step-selected={selected ? '' : undefined}
      data-step-error={data.error ? '' : undefined}
      className={
        'group/node relative w-[244px] rounded-xl border bg-card text-card-foreground shadow-xs ' +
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
        <div className="flex min-h-[54px] pr-7! items-center gap-2.5 px-3 py-2">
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
            'absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-card p-0.5 ' +
            (status === 'failed'
              ? 'text-destructive'
              : 'text-blue-700 dark:text-blue-300')
          }
        >
          <StatusIcon size={15} />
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
          : Math.max(a, b) + (right ? 70 : 48) + Math.round((v - u) / 5);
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
  if (selected || data?.adjacent || data?.status)
    stroke = 'var(--color-blue-500, var(--primary))';
  if (data?.status === 'skipped') stroke = 'var(--border)';
  if (data?.invalid || data?.status === 'failed') stroke = 'var(--destructive)';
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
                y +
                'px) scale(var(--wf-inverse,1))',
              pointerEvents: 'all',
            }}
          >
            {data.caption && (
              <span
                title={data.caption}
                className={
                  'max-w-32 truncate rounded-full border bg-card px-2 py-0.5 text-xs font-medium ' +
                  (data.status === 'completed' || data.adjacent
                    ? 'border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'text-muted-foreground')
                }
              >
                {data.caption}
              </span>
            )}
            {data.insert && (
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                data-insert=""
                className={
                  'nodrag nopan size-6 rounded-full bg-card opacity-0 shadow-xs group-hover/wire:opacity-100 focus-visible:opacity-100 ' +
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
const types = { workflow: WorkflowNode };
const defaultEdges = { workflow: WorkflowEdge };
export type CanvasProps = {
  value: Draft;
  registry: Registry;
  selection?: string[] | undefined;
  onSelectionChange?: ((ids: string[]) => void) | undefined;
  onCommand?: ((command: Command) => void) | undefined;
  onInsert?: ((edge: string) => void) | undefined;
  onAction?: Data['action'];
  onDropStep?: ((type: string, at: Point) => void) | undefined;
  issues?: Issue[] | undefined;
  hiddenSteps?: ReadonlySet<string> | undefined;
  overlay?: Overlay | undefined;
  minimap?: boolean;
  onStart?: () => void;
  layoutRequest?: number;
  disabled?: boolean;
  edgeTypes?: EdgeTypes | undefined;
  edgeType?: (edge: Link) => string;
  ariaLabelConfig?: Partial<AriaLabelConfig>;
  defaultViewport?: Viewport;
  onViewportChange?: (v: Viewport) => void;
  children?: ReactNode;
  className?: string;
};
export function toFlow({
  value,
  registry,
  selection = [],
  issues = [],
  onAction,
  onInsert,
  hiddenSteps,
  edgeType,
  overlay,
}: CanvasProps) {
  const { definition: w, layout } = value;
  const specs = new Map(registry.map((s) => [s.type, s]));
  const selected = new Set(selection);
  const nodes: FlowStep[] = w.nodes.map((node, i) => {
    const spec = specs.get(node.type);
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
        error: issues.find((p) => p.node === node.id)?.message,
        status: overlay?.nodes[node.id],
      },
    };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: FlowConnection[] = w.edges.flatMap((link) => {
    const a = byId.get(link.source),
      b = byId.get(link.target);
    if (!a || !b || a.hidden || b.hidden) return [];
    const sourceHandle = a.data.ports.outputs.find((p) => p.id === link.output);
    if (!sourceHandle || !b.data.ports.inputs.some((p) => p.id === link.input))
      return [];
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
function link(c: Connection | Edge, id: string): Link {
  return {
    id,
    source: c.source,
    target: c.target,
    input: c.targetHandle ?? 'in',
    output: c.sourceHandle ?? 'out',
  };
}
const fit = { padding: 42, maxZoom: 1.05 };
const theme = {
  '--xy-background-color': 'var(--background)',
  '--xy-controls-button-background-color': 'var(--card)',
  '--xy-controls-button-color': 'var(--foreground)',
  '--xy-controls-button-background-color-hover': 'var(--muted)',
  '--xy-controls-button-border-color': 'var(--border)',
  '--xy-minimap-background-color': 'var(--card)',
  '--xy-minimap-node-background-color': 'var(--muted-foreground)',
  '--xy-attribution-background-color': 'var(--background)',
} as CSSProperties;
export function WorkflowCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <FlowSurface {...props} />
    </ReactFlowProvider>
  );
}
function Overview({
  nodes,
  jump,
}: {
  nodes: FlowStep[];
  jump: (id: string) => void;
}) {
  const visible = nodes.filter((n) => !n.hidden);
  const groupSize = Math.max(1, Math.ceil(visible.length / 10));
  return (
    <Panel
      position="top-right"
      className="nowheel nopan grid max-h-[72%] w-60 max-w-[70%] gap-1 overflow-y-auto rounded-xl border bg-card p-2 shadow-sm"
      aria-label="Workflow overview"
      role="navigation"
    >
      <strong className="px-2 py-1 text-xs">
        {visible.length} steps · Jump to section
      </strong>
      {visible.map((n, i) => {
        if (i % groupSize) return null;
        const group = visible.slice(i, i + groupSize);
        const count = group.filter((item) => item.data.error).length;
        return (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-w-0 justify-start px-2 text-xs"
            key={n.id}
            onClick={() => jump(n.id)}
          >
            <span className="text-muted-foreground tabular-nums">
              {i + 1}
              {group.length > 1 && '–' + (i + group.length)}
            </span>
            <span className="truncate">{n.data.node.name}</span>
            {count > 0 && (
              <span
                className="ml-auto flex items-center gap-1 text-destructive"
                aria-label={count + ' issues'}
              >
                <CircleAlert />
                {count}
              </span>
            )}
          </Button>
        );
      })}
    </Panel>
  );
}
export function FlowSurface(props: CanvasProps) {
  const {
    value,
    registry,
    onCommand,
    onSelectionChange,
    selection,
    disabled,
    issues,
    hiddenSteps,
    overlay,
    edgeTypes,
    edgeType,
  } = props;
  const { screenToFlowPosition, getViewport, setViewport, setCenter } =
    useReactFlow();
  const viewport = useRef<HTMLDivElement>(null);
  const [overview, setOverview] = useState(false);
  const [sizes, measure] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const ready =
    value.definition.nodes.length > 0 &&
    value.definition.nodes.every((n) => hiddenSteps?.has(n.id) || sizes[n.id]);
  const initialized = useRef(false);
  const lastLayout = useRef(props.layoutRequest);
  const lastWidth = useRef(0);
  const lastSelected = useRef<string | undefined>(undefined);
  const primary = selection?.[0];
  const graphRef = useRef({ value, sizes });
  useLayoutEffect(() => {
    graphRef.current = { value, sizes };
  });
  function zoomStyles(zoom: number) {
    const el = viewport.current;
    if (!el) return;
    el.style.setProperty('--wf-inverse', String(1 / zoom));
    const simplified = zoom < 0.65;
    if (el.hasAttribute('data-overview') !== simplified) {
      el.toggleAttribute('data-overview', simplified);
      setOverview(simplified);
    }
    el.toggleAttribute('data-tiny', zoom < 0.25);
    el.toggleAttribute('data-no-insert', zoom < 0.9);
  }
  // Only the first view and explicit arrange frame the graph. Keep the user's zoom
  // through inspector resize and reveal a distant selection with minimal panning.
  useEffect(() => {
    const parent = viewport.current;
    if (!parent || !ready) return;
    let frame = 0;
    function reveal() {
      if (!parent) return;
      const width = parent.clientWidth,
        height = parent.clientHeight;
      if (!width || !height) return;
      const {
        value: { definition, layout },
        sizes,
      } = graphRef.current;
      const current = getViewport();
      const first = !initialized.current;
      const reset = lastLayout.current !== props.layoutRequest;
      const moved = lastSelected.current !== primary;
      const previousWidth = lastWidth.current;
      initialized.current = true;
      lastWidth.current = width;
      lastLayout.current = props.layoutRequest;
      lastSelected.current = primary;
      if (first && props.defaultViewport) {
        zoomStyles(current.zoom);
        return;
      }
      const box = (id: string, i: number) => ({
        ...(layout.positions[id] ?? { x: 0, y: i * 84 }),
        ...(sizes[id] ?? { width: 244, height: 56 }),
      });
      let { x, y, zoom } = current;
      if (first || reset) {
        const rects = definition.nodes.map((n, i) => box(n.id, i));
        const left = Math.min(...rects.map((r) => r.x)),
          top = Math.min(...rects.map((r) => r.y));
        const right = Math.max(...rects.map((r) => r.x + r.width)),
          bottom = Math.max(...rects.map((r) => r.y + r.height));
        zoom = Math.max(
          0.92,
          Math.min(
            1,
            (width - 36) / (right - left),
            (height - 36) / (bottom - top),
          ),
        );
        x = (width - (left + right) * zoom) / 2;
        y = Math.max(20, (height - (bottom - top) * zoom) / 2) - top * zoom;
        if (layout.direction === 'right' && (right - left) * zoom > width)
          x = 24 - left * zoom;
      } else if (previousWidth !== width) x += (width - previousWidth) / 2;
      const selectedId =
        definition.edges.find((e) => e.id === primary)?.source ?? primary;
      const target = definition.nodes.findIndex((n) => n.id === selectedId);
      if (target >= 0) {
        const r = box(definition.nodes[target]!.id, target);
        const mx = r.x + r.width / 2,
          my = r.y + r.height / 2;
        if (moved && zoom < 0.8) {
          zoom = 1;
          x = width / 2 - mx;
          y = height / 2 - my;
        }
        if (r.x * zoom + x < 12 || (r.x + r.width) * zoom + x > width - 12)
          x = width / 2 - mx * zoom;
        if (r.y * zoom + y < 12 || (r.y + r.height) * zoom + y > height - 12)
          y = height / 2 - my * zoom;
      }
      zoomStyles(zoom);
      if (x !== current.x || y !== current.y || zoom !== current.zoom)
        void setViewport({ x, y, zoom });
    }
    const request = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    };
    const observer = new ResizeObserver(request);
    observer.observe(parent);
    request();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [
    ready,
    primary,
    props.layoutRequest,
    props.defaultViewport,
    getViewport,
    setViewport,
  ]);
  const writable = !!onCommand && !disabled;
  const [drag, setDrag] = useState<Record<string, Point>>({});
  const [local, select] = useState<string[]>([]);
  const active = selection ?? local;
  const selected = useRef(active);
  useEffect(() => {
    selected.current = active;
  }, [active]);
  function update(changes: { id: string; selected: boolean }[]) {
    if (!changes.length || disabled) return;
    const ids = new Set(selected.current);
    for (const c of changes) {
      if (c.selected) ids.add(c.id);
      else ids.delete(c.id);
    }
    selected.current = [...ids];
    select(selected.current);
    onSelectionChange?.(selected.current);
  }
  const onAction = writable ? props.onAction : undefined;
  const onInsert = writable ? props.onInsert : undefined;
  const graph = useMemo(
    () =>
      toFlow({
        value,
        registry,
        selection: active,
        issues,
        hiddenSteps,
        overlay,
        onAction,
        onInsert,
        ...(edgeType ? { edgeType } : {}),
      }),
    [
      value,
      registry,
      active,
      issues,
      hiddenSteps,
      overlay,
      onAction,
      onInsert,
      edgeType,
    ],
  );
  const nodes = useMemo(
    () =>
      graph.nodes.map((n) => ({
        ...n,
        position: drag[n.id] ?? n.position,
        ...(sizes[n.id] ? { measured: sizes[n.id]! } : {}),
      })),
    [graph, drag, sizes],
  );
  function jump(id: string) {
    const node = nodes.find((n) => n.id === id);
    if (!node) return;
    void setCenter(
      node.position.x + (node.measured?.width ?? 244) / 2,
      node.position.y + (node.measured?.height ?? 56) / 2,
      { zoom: 1 },
    );
    update([
      ...selected.current.map((id) => ({ id, selected: false })),
      { id, selected: true },
    ]);
    requestAnimationFrame(() => {
      const target = Array.from(
        viewport.current?.querySelectorAll<HTMLElement>('.react-flow__node') ??
          [],
      ).find((n) => n.dataset.id === id);
      target?.focus({ preventScroll: true });
    });
  }
  const edges = useMemo(() => ({ ...defaultEdges, ...edgeTypes }), [edgeTypes]);
  const check = useMemo(
    () => checkConnection(value.definition, registry),
    [value.definition, registry],
  );
  const reconnect = useRef<typeof check | undefined>(undefined);
  const valid = useCallback(
    (c: Connection | Edge) =>
      writable && !(reconnect.current ?? check)(link(c, 'new')),
    [check, writable],
  );
  return (
    <div
      ref={viewport}
      className={
        (props.className ?? 'relative h-full min-h-72 min-w-0 flex-1') +
        ' [&[data-tiny]_[data-step-card]]:bg-muted-foreground [&[data-tiny]_[data-step-selected]]:bg-blue-500! [&[data-tiny]_[data-step-error]]:bg-destructive! [&[data-tiny]_[data-step-card]>*]:invisible [&[data-overview]_[data-wire]]:hidden [&[data-overview]_[data-step-text]]:invisible [&[data-overview]_[data-step-card]_button]:hidden [&[data-overview]_[data-step-port]]:opacity-0 [&[data-no-insert]_[data-insert]]:hidden'
      }
      inert={disabled}
      onDragOver={(e) => {
        if (writable) e.preventDefault();
      }}
      onDrop={(e) => {
        const type = e.dataTransfer.getData('application/x-workflow-step');
        if (type && writable) {
          e.preventDefault();
          props.onDropStep?.(
            type,
            screenToFlowPosition({ x: e.clientX, y: e.clientY }),
          );
        }
      }}
    >
      <ReactFlow<FlowStep, FlowConnection>
        nodes={nodes}
        edges={graph.edges}
        nodeTypes={types}
        edgeTypes={edges}
        style={theme}
        className="[&_a]:text-foreground! [&_[class*=attribution]]:mr-10! [&_[role=group]:focus-visible]:ring-2 [&_[role=group]:focus-visible]:ring-ring"
        fitView={false}
        fitViewOptions={fit}
        minZoom={0.015}
        maxZoom={2}
        deleteKeyCode={null}
        {...(props.defaultViewport
          ? { defaultViewport: props.defaultViewport }
          : {})}
        ariaLabelConfig={props.ariaLabelConfig ?? {}}
        onMove={(_, v) => zoomStyles(v.zoom)}
        onMoveEnd={(_, v) => props.onViewportChange?.(v)}
        nodesDraggable={writable}
        nodesConnectable={writable}
        edgesReconnectable={writable}
        elevateEdgesOnSelect={false}
        elementsSelectable={!disabled}
        onNodeClick={(_, n) => {
          if (getViewport().zoom < 0.65) jump(n.id);
        }}
        onNodesChange={(changes) => {
          const dimensions = changes.getByType('dimensions');
          if (dimensions.length)
            measure((old) => {
              const next = { ...old };
              let changed = false;
              for (const { id, dimensions: d } of dimensions)
                if (
                  d &&
                  (old[id]?.width !== d.width || old[id]?.height !== d.height)
                ) {
                  next[id] = d;
                  changed = true;
                }
              return changed ? next : old;
            });
          update(changes.getByType('select'));
          const moves = changes.getByType('position');
          if (!writable || !moves.length) return;
          const positions = Object.fromEntries(
            moves.flatMap((c) => (c.position ? [[c.id, c.position]] : [])),
          );
          if (moves.some((c) => c.dragging))
            setDrag((old) => ({ ...old, ...positions }));
          else {
            setDrag({});
            onCommand({ kind: 'move', positions: { ...drag, ...positions } });
          }
        }}
        onEdgesChange={(changes) => update(changes.getByType('select'))}
        isValidConnection={valid}
        onConnect={(c) => {
          if (writable)
            onCommand({
              kind: 'connect',
              edge: {
                ...link(c, crypto.randomUUID()),
                ...(value.definition.mode === 'machine'
                  ? { permission: '' }
                  : {}),
              },
            });
        }}
        onReconnectStart={(_, e) => {
          reconnect.current = checkConnection(value.definition, registry, e.id);
        }}
        onReconnectEnd={() => {
          reconnect.current = undefined;
        }}
        onReconnect={(edge, c) => {
          if (writable && edge.data)
            onCommand({
              kind: 'reconnect',
              edge: { ...edge.data.link, ...link(c, edge.id) },
            });
        }}
      >
        <Background gap={18} size={1} color="var(--border)" />
        <Controls orientation="horizontal" showInteractive={false} />
        {props.minimap && <MiniMap pannable zoomable width={138} height={92} />}
        {!nodes.length && (
          <Panel position="top-center" className="mt-16!">
            {writable && props.onStart ? (
              <Button
                variant="outline"
                className="h-14 border-dashed px-6"
                onClick={props.onStart}
              >
                <Plus />
                Add {value.definition.mode === 'machine' ? 'state' : 'trigger'}
              </Button>
            ) : (
              <span>No steps yet</span>
            )}
          </Panel>
        )}
        {overview && nodes.length > 0 && <Overview nodes={nodes} jump={jump} />}
        {props.children}
      </ReactFlow>
    </div>
  );
}
