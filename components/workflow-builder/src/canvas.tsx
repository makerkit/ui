/// <reference types="./styles" />
'use client';
import {
  ReactFlow,
  ReactFlowProvider,
  Panel,
  useReactFlow,
  type Edge,
  type AriaLabelConfig,
  type Connection,
  type EdgeTypes,
  type Viewport,
} from '@xyflow/react';
import { CircleAlert, Plus } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';

import type { Registry } from './controls';
import { graphTheme, GraphTools } from './graph';
import {
  checkConnection,
  type Step,
  type Point,
  type Issue,
  type Draft,
  type Command,
  type Link,
  type TransitionPolicy,
} from './model';
import {
  type Data,
  type FlowStep,
  type FlowConnection,
  type Overlay,
  types,
  defaultEdges,
} from './workflow-node';
export {
  type FlowStep,
  type FlowConnection,
  type Overlay,
  WorkflowNode,
  WorkflowEdge,
} from './workflow-node';
export { toFlow } from './flow-mapping';
import { toFlow, link } from './flow-mapping';

export type CanvasProps = {
  translate?: (label: string, count?: number) => string;
  value: Draft;
  permissions?: ReadonlyArray<string>;
  transitionPolicy?: TransitionPolicy;
  registry: Registry;
  selection?: Array<string> | undefined;
  onSelectionChange?: ((ids: Array<string>) => void) | undefined;
  onCommand?: ((command: Command) => void) | undefined;
  onInsert?: ((edge: string) => void) | undefined;
  onAction?: Data['action'];
  duplicateDisabledReason?: ((node: Step) => string | undefined) | undefined;
  onDropStep?: ((type: string, at: Point) => void) | undefined;
  issues?: Array<Issue> | undefined;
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

const fit = { padding: 42, maxZoom: 1.05 };

export function WorkflowCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <FlowSurface {...props} />
    </ReactFlowProvider>
  );
}

function Overview({
  translate: t,
  nodes,
  jump,
}: {
  translate: NonNullable<CanvasProps['translate']>;
  nodes: Array<FlowStep>;
  jump: (id: string) => void;
}) {
  const visible = nodes.filter((n) => !n.hidden);
  const groupSize = Math.max(1, Math.ceil(visible.length / 10));

  return (
    <Panel
      position="top-right"
      className="nowheel nopan bg-card grid max-h-[72%] w-60 max-w-[70%] gap-1 overflow-y-auto rounded-xl border p-2 shadow-sm"
      aria-label={t('Workflow overview')}
      role="navigation"
    >
      <strong className="px-2 py-1 text-xs">
        {t('{count} steps · Jump to section', visible.length).replace(
          '{count}',
          String(visible.length),
        )}
      </strong>
      {visible.map((n, i) => {
        if (i % groupSize) {
          return null;
        }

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
                className="text-destructive ml-auto flex items-center gap-1"
                aria-label={t('{count} issues', count).replace(
                  '{count}',
                  String(count),
                )}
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
  const t = props.translate ?? ((label: string) => label);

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

    if (!el) {
      return;
    }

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

    if (!parent || !ready) {
      return;
    }

    let frame = 0;

    function reveal() {
      if (!parent) {
        return;
      }

      const width = parent.clientWidth,
        height = parent.clientHeight;

      if (!width || !height) {
        return;
      }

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

        if (layout.direction === 'right' && (right - left) * zoom > width) {
          x = 24 - left * zoom;
        }
      } else if (previousWidth !== width) {
        x += (width - previousWidth) / 2;
      }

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

        if (r.x * zoom + x < 12 || (r.x + r.width) * zoom + x > width - 12) {
          x = width / 2 - mx * zoom;
        }

        if (r.y * zoom + y < 12 || (r.y + r.height) * zoom + y > height - 12) {
          y = height / 2 - my * zoom;
        }
      }

      zoomStyles(zoom);

      if (x !== current.x || y !== current.y || zoom !== current.zoom) {
        void setViewport({ x, y, zoom });
      }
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
  const [local, select] = useState<Array<string>>([]);
  const active = selection ?? local;
  const selected = useRef(active);

  useEffect(() => {
    selected.current = active;
  }, [active]);

  function update(changes: Array<{ id: string; selected: boolean }>) {
    if (!changes.length || disabled) {
      return;
    }

    const ids = new Set(selected.current);

    for (const c of changes) {
      if (c.selected) {
        ids.add(c.id);
      } else {
        ids.delete(c.id);
      }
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
        duplicateDisabledReason: props.duplicateDisabledReason,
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
      props.duplicateDisabledReason,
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

    if (!node) {
      return;
    }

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
    () =>
      checkConnection(
        value.definition,
        registry,
        undefined,
        props.transitionPolicy,
        props.permissions,
      ),
    [value.definition, registry, props.transitionPolicy, props.permissions],
  );

  const reconnect = useRef<
    { base: typeof check; rule: typeof check } | undefined
  >(undefined);

  const valid = useCallback(
    (c: Connection | Edge) => {
      if (!writable) {
        return false;
      }

      const active = reconnect.current;

      if (active && active.base !== check) {
        return false;
      }

      return !(active?.rule ?? check)(link(c, 'new'));
    },
    [check, writable],
  );

  return (
    <div
      ref={viewport}
      data-slot="workflow-canvas"
      className={
        'relative min-w-0 flex-1 ' +
        (props.className ?? 'h-full min-h-72') +
        ' [&[data-tiny]_[data-step-card]]:bg-muted-foreground [&[data-tiny]_[data-step-error]]:bg-destructive! [&[data-no-insert]_[data-insert]]:hidden [&[data-overview]_[data-step-card]_button]:hidden [&[data-overview]_[data-step-port]]:opacity-0 [&[data-overview]_[data-step-text]]:invisible [&[data-overview]_[data-wire]]:hidden [&[data-tiny]_[data-step-card]>*]:invisible [&[data-tiny]_[data-step-selected]]:bg-blue-500!'
      }
      inert={disabled}
      onDragOver={(e) => {
        if (writable) {
          e.preventDefault();
        }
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
        style={graphTheme}
        className="[&_a]:text-foreground! [&_[role=group]:focus-visible]:ring-ring [&_[class*=attribution]]:mr-10! [&_[role=group]:focus-visible]:ring-2"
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
          if (getViewport().zoom < 0.65) {
            jump(n.id);
          }
        }}
        onNodesChange={(changes) => {
          const dimensions = changes.getByType('dimensions');

          if (dimensions.length) {
            measure((old) => {
              const next = { ...old };
              let changed = false;

              for (const { id, dimensions: d } of dimensions) {
                if (
                  d &&
                  (old[id]?.width !== d.width || old[id]?.height !== d.height)
                ) {
                  next[id] = d;
                  changed = true;
                }
              }

              return changed ? next : old;
            });
          }

          update(changes.getByType('select'));
          const moves = changes.getByType('position');

          if (!writable || !moves.length) {
            return;
          }

          const positions = Object.fromEntries(
            moves.flatMap((c) => (c.position ? [[c.id, c.position]] : [])),
          );

          if (moves.some((c) => c.dragging)) {
            setDrag((old) => ({ ...old, ...positions }));
          } else {
            setDrag({});
            onCommand({ kind: 'move', positions: { ...drag, ...positions } });
          }
        }}
        onEdgesChange={(changes) => update(changes.getByType('select'))}
        isValidConnection={valid}
        onConnect={(c) => {
          if (writable && !check(link(c, 'new'))) {
            onCommand({
              kind: 'connect',
              edge: {
                ...link(c, crypto.randomUUID()),
                ...(value.definition.mode === 'machine'
                  ? { permission: '' }
                  : {}),
              },
            });
          }
        }}
        onReconnectStart={(_, e) => {
          reconnect.current = {
            base: check,
            rule: checkConnection(
              value.definition,
              registry,
              e.id,
              props.transitionPolicy,
              props.permissions,
            ),
          };
        }}
        onReconnectEnd={() => {
          reconnect.current = undefined;
        }}
        onReconnect={(edge, c) => {
          if (
            writable &&
            edge.data &&
            !checkConnection(
              value.definition,
              registry,
              edge.id,
              props.transitionPolicy,
              props.permissions,
            )(link(c, edge.id))
          ) {
            onCommand({
              kind: 'reconnect',
              edge: { ...edge.data.link, ...link(c, edge.id) },
            });
          }
        }}
      >
        <GraphTools minimap={!!props.minimap} />
        {!nodes.length && (
          <Panel position="top-center" className="mt-16!">
            {writable && props.onStart ? (
              <Button
                variant="outline"
                className="h-14 border-dashed px-6"
                onClick={props.onStart}
              >
                <Plus />
                {t(
                  value.definition.mode === 'machine'
                    ? 'Add state'
                    : 'Add trigger',
                )}
              </Button>
            ) : (
              <span>{t('No steps yet')}</span>
            )}
          </Panel>
        )}
        {overview && nodes.length > 0 && (
          <Overview translate={t} nodes={nodes} jump={jump} />
        )}
        {props.children}
      </ReactFlow>
    </div>
  );
}
