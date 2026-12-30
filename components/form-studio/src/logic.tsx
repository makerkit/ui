'use client';
import { ReactFlow, ReactFlowProvider, type Connection } from '@xyflow/react';
import {
  Play,
  LayoutDashboard,
  Plus,
  MapIcon,
  List,
  Route,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';

import type { FieldOptions } from '@kit/forms';
import { Button } from '@kit/ui/button';
import {
  GraphTools,
  graphTheme,
  type FlowConnection,
} from '@kit/workflow-builder';

import { FormPageEditor } from './inspector';
import { type PageNode, nodeTypes, edgeTypes } from './logic-card';
import {
  title,
  routeEdit,
  newPage,
  describe,
  type Layout,
  type Studio,
  type StudioScenarios,
  type Branch,
} from './model';
import { StudioSelect } from './picker';
import { useRouteGraph } from './route-graph';
import { FormRouteEditor } from './rules';
import { FormSimulator } from './simulation';

const results: Record<string, string> = {
  matched: 'Applies',
  not_matched: 'Does not apply',
};

export type GraphProps = {
  studio: Studio;
  scenarios: StudioScenarios;
  fields: FieldOptions;
  layout: Layout;
  onLayout: (value: Layout) => void;
  readOnly?: boolean;
};

function Surface(props: GraphProps) {
  const {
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

    s,
    scenarios,
    fields,
    layout,
    onLayout,
    readOnly,
  } = useRouteGraph(props);

  function connect(c: Connection, reconnect?: FlowConnection) {
    if (readOnly) {
      return;
    }

    if (
      !c.source ||
      !c.target ||
      c.source.startsWith('@') ||
      c.target === '@start' ||
      (reconnect && c.source !== reconnect.source)
    ) {
      return s.report('Connect a page to a later page or an ending.');
    }

    const index = reconnect ? Number(reconnect.id.split(':')[1]) : undefined;
    let to: Branch['to'] = c.target;

    if (c.target === '@end') {
      to = null;
    }

    if (c.target.startsWith('@end:')) {
      to = { outcome: c.target.slice(5) };
    }

    try {
      // Checks that the page can lead there.
      const commands = routeEdit(d, c.source, to, index);

      if (index === undefined) {
        s.select({ stepId: c.source });
        select(undefined);
        toggle(false);
        let value = typeof to === 'string' ? to : '';

        if (to && typeof to === 'object') {
          value = '@' + to.outcome;
        }

        draw({ page: c.source, to: value });
      } else if (s.apply(commands, { stepId: c.source })) {
        open(c.source + ':' + index);
      }
    } catch (error) {
      s.report((error as Error).message);
    }
  }

  const drafting = !!drawn && drawn.page === s.step.id;

  const selected = edge?.startsWith(s.step.id + ':')
    ? Number(edge.split(':')[1])
    : undefined;

  const branch =
    selected !== undefined ? s.step.branches?.[selected] : undefined;

  const panel = useRef<HTMLElement>(null);

  const editor = drafting ? 'draft' : branch && selected;

  const shown = useRef(editor);

  // Finishing or removing a branch replaces the editor that had the focus.
  useLayoutEffect(() => {
    if (shown.current === editor) {
      return;
    }

    shown.current = editor;

    if (document.activeElement === document.body) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [editor]);

  const initialized = useRef('');

  const revision = JSON.stringify([
    reset,
    compact,
    nodes.map((n) => sizes[n.id]),
  ]);

  useEffect(() => {
    const el = container.current;

    if (
      !el ||
      initialized.current === revision ||
      !nodes.every((n) => sizes[n.id])
    ) {
      return;
    }

    const first = !initialized.current;
    initialized.current = revision;

    if (first && reset === 0 && layout.viewport) {
      return;
    }

    const left = Math.min(...nodes.map((n) => n.position.x)),
      top = Math.min(...nodes.map((n) => n.position.y));

    const width =
      Math.max(...nodes.map((n) => n.position.x + sizes[n.id]!.width)) - left;

    const height =
      Math.max(...nodes.map((n) => n.position.y + sizes[n.id]!.height)) - top;

    const zoom = Math.max(
      compact ? 0.64 : 0.4,
      Math.min(
        1,
        (el.clientWidth - (compact ? 24 : 48)) / width,
        (el.clientHeight - 130) / height,
      ),
    );

    void setViewport({
      zoom,
      x: Math.max(12, (el.clientWidth - width * zoom) / 2) - left * zoom,
      y: 88 - top * zoom,
    });
  });

  return (
    <div className="grid min-w-0 @3xl:h-[var(--studio-height)] @3xl:grid-cols-[minmax(0,1fr)_20rem] @3xl:grid-rows-1">
      <div className="dark:bg-muted/40 relative min-h-0 min-w-0 bg-slate-100/70">
        <div className="bg-card absolute start-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border p-1.5 shadow-sm [&_button]:h-9 [&_button]:px-2 [&_button]:aria-pressed:bg-indigo-500/10 [&_button]:aria-pressed:text-indigo-700 @3xl:[&_button]:h-8 dark:[&_button]:aria-pressed:text-indigo-300">
          {!readOnly && (
            <Button
              size="sm"
              onClick={() => {
                const step = newPage();
                s.apply([{ type: 'step.insert', step }], { stepId: step.id });
              }}
            >
              <Plus />
              Page
            </Button>
          )}
          <Button
            size="sm"
            variant={simulation ? 'default' : 'outline'}
            onClick={() => toggle(!simulation)}
          >
            <Play />
            <span className="sr-only @xs:not-sr-only">Simulate</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onLayout({ positions: {} });
              request((v) => v + 1);
            }}
          >
            <LayoutDashboard />
            <span className="sr-only @3xl:not-sr-only">Arrange</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={detail}
            onClick={() => expand(!detail)}
          >
            <List />
            <span className="sr-only @3xl:not-sr-only">Details</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={map}
            onClick={() => mini(!map)}
          >
            <MapIcon />
            <span className="sr-only @3xl:not-sr-only">Map</span>
          </Button>
        </div>
        <div
          ref={container}
          className="[&_a]:text-foreground! h-[68dvh] min-h-96 @3xl:h-full"
          role="region"
          aria-label="Form logic"
        >
          <ReactFlow<PageNode, FlowConnection>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView={false}
            {...(layout.viewport && { defaultViewport: layout.viewport })}
            fitViewOptions={{ padding: 28, maxZoom: 1 }}
            style={
              {
                ...graphTheme,
                '--xy-background-color': 'transparent',
              } as React.CSSProperties
            }
            minZoom={0.05}
            deleteKeyCode={null}
            nodesDraggable={!readOnly}
            nodesConnectable={!readOnly}
            edgesReconnectable={!readOnly}
            onMoveEnd={(_, viewport) => onLayout({ ...layout, viewport })}
            onNodesChange={(changes) => {
              const changesInSize = changes.getByType('dimensions');

              if (changesInSize.length) {
                measure((old) => {
                  const next = { ...old };

                  for (const c of changesInSize) {
                    if (c.dimensions) {
                      next[c.id] = c.dimensions;
                    }
                  }

                  return next;
                });
              }

              const moved = changes.getByType('position');

              if (!moved.length || readOnly) {
                return;
              }

              const positions = { ...layout.positions };

              for (const c of moved) {
                if (c.position) {
                  positions[c.id] = c.position;
                }
              }

              onLayout({ ...layout, positions });
            }}
            onConnect={(c) => connect(c)}
            onReconnect={(e, c) => connect(c, e)}
            onNodeClick={(_, n) => {
              if (n.data.step) {
                select(undefined);
                draw(undefined);
                s.select({ stepId: n.id });
              }
            }}
            onNodeDoubleClick={(_, n) => {
              if (n.data.step && !readOnly) {
                s.select({ stepId: n.id });
                s.edit();
              }
            }}
            onEdgeClick={(_, e) => open(e.id)}
          >
            <GraphTools minimap={map} />
          </ReactFlow>
        </div>
      </div>
      <aside
        ref={panel}
        tabIndex={-1}
        className="bg-card grid min-w-0 content-start gap-4 overflow-auto border-s p-5 text-[13px] outline-none"
        key={simulation ? 'testing' : 'routes'}
      >
        {simulation ? (
          <>
            <div className="grid gap-3 border-b pb-4 text-xs">
              <strong className="flex items-center gap-2 text-sm">
                <Route size={16} className="text-indigo-500" />
                Simulated path
              </strong>
              {pages.map(({ step, routes }) => {
                const trace = progress?.branchTrace?.find(
                  (x) => x.stepId === step.id,
                );

                return (
                  <div
                    key={step.id}
                    className={
                      'border-s-2 ps-3 font-medium ' +
                      (progress?.steps.some((x) => x.id === step.id)
                        ? 'border-emerald-500'
                        : 'text-muted-foreground')
                    }
                  >
                    {title(step, d)} ·{' '}
                    {progress?.steps.some((x) => x.id === step.id)
                      ? 'Visited'
                      : 'Skipped'}
                    {routes.map(({ index, branch }) => (
                      <p
                        className="text-muted-foreground mt-1 font-normal"
                        key={index}
                      >
                        {describe(d, branch.when)} ·{' '}
                        {results[trace?.results[index] ?? ''] ??
                          'Not answered yet'}
                      </p>
                    ))}
                  </div>
                );
              })}
            </div>
            <FormSimulator studio={s} scenarios={scenarios} fields={fields} />
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Route size={16} className="text-indigo-500" />
              Page logic
              {!readOnly && (
                <Button
                  className="ms-auto"
                  size="sm"
                  variant="outline"
                  onClick={s.edit}
                >
                  Edit page
                </Button>
              )}
            </div>
            <StudioSelect
              label="Inspect page"
              value={s.step.id}
              onChange={(chosen) => {
                draw(undefined);
                s.select({ stepId: chosen });
                const p = nodes.find((n) => n.id === chosen)!.position;

                void setCenter(p.x + (compact ? 112 : 144), p.y + 60, {
                  zoom: 1,
                });
              }}
              choices={pages.map(({ step }) => ({
                value: step.id,
                label: title(step, d),
              }))}
            />
            {!readOnly && (
              <>
                {drafting && (
                  <FormRouteEditor
                    key={JSON.stringify(drawn)}
                    studio={s}
                    draft={drawn}
                    settled={(index) => {
                      draw(undefined);

                      if (index !== undefined) {
                        open(s.step.id + ':' + index);
                      }
                    }}
                  />
                )}
                {!drafting && branch && selected !== undefined && (
                  <>
                    <FormRouteEditor studio={s} selected={selected} />
                    {typeof branch.to === 'string' && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          const step = newPage();

                          if (typeof branch.to !== 'string') {
                            return;
                          }

                          s.apply(
                            [
                              { type: 'step.insert', step, before: branch.to },
                              ...routeEdit(d, s.step.id, step.id, selected),
                            ],
                            { stepId: step.id },
                          );
                        }}
                      >
                        Insert on branch
                      </Button>
                    )}
                  </>
                )}
                {!drafting && !(branch && selected !== undefined) && (
                  <FormPageEditor studio={s} showTitle={false} />
                )}
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

export default function FormLogicBuilder(props: GraphProps) {
  return (
    <ReactFlowProvider>
      <Surface {...props} />
    </ReactFlowProvider>
  );
}
