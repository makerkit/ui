'use client';
import {
  ReactFlowProvider,
  useReactFlow,
  Panel as CanvasPanel,
} from '@xyflow/react';
import {
  Plus,
  ChevronRight,
  ChevronDown,
  Undo2,
  Redo2,
  ListTree,
  Map,
  Play,
  X,
  CheckCircle2,
  AlertTriangle,
  Ellipsis,
  Settings2,
  Expand,
  Shrink,
  History as Clock,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  Workflow as Process,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@kit/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kit/ui/tooltip';

import { FlowSurface, type CanvasProps } from './canvas';
import {
  Choice,
  WorkflowPalette,
  WorkflowOutline,
  WorkflowValidator,
  StepIcon,
  type Registry,
  type Registration,
} from './controls';
import {
  validateWorkflow,
  compareDrafts,
  graphIndex,
  checkConnection,
  moveEarlier,
  history,
  advance,
  portList,
  variableResolver,
  applyCommand,
  createStep,
  dependencies,
  type Issue,
  type Command,
  type Draft,
  type Workflow,
  type Step,
  type Link,
  type Point,
  type Field,
} from './model';
const fresh = () => crypto.randomUUID();
const empty: Field[] = [];
type Insert = { edge?: string; source?: string; output?: string };
export type SaveRequest = {
  draft: Draft;
  expectedRevision: string;
  requestId: string;
  scopeKey: string;
};
export type SaveResult =
  | { status: 'saved'; revision: string }
  | { status: 'conflict' | 'unknown'; message: string };
export type Save = (request: SaveRequest) => Promise<SaveResult>;
export type BuilderProps = Pick<
  CanvasProps,
  | 'registry'
  | 'value'
  | 'selection'
  | 'onSelectionChange'
  | 'disabled'
  | 'overlay'
  | 'edgeTypes'
  | 'edgeType'
  | 'ariaLabelConfig'
  | 'defaultViewport'
  | 'onViewportChange'
> & {
  scopeKey: string;
  onChange?: (value: Draft) => void;
  readOnly?: boolean;
  loading?: boolean;
  className?: string;
  permissions?: string[];
  context?: Field[];
  validate?: (w: Workflow) => Issue[];
  onSave?: Save;
  onPublish?: Save;
  autosaveMs?: number;
  onRecover?: (local: Draft) => void;
  onTest?: (draft: Draft) => void;
  toolbar?: ReactNode;
  favorites?: string[];
  initialSelection?: string;
  initialPanel?: 'outline' | 'issues' | 'palette' | 'test' | 'versions';
  testPanel?: ReactNode;
  inspectorOverlay?: CanvasProps['overlay'];
  versionPanel?: (restore: (draft: Draft) => void) => ReactNode;
  liveVersion?: Draft;
  review?: (before: Draft, after: Draft) => ReactNode;
  allowRepublish?: boolean;
  unsaved?: boolean;
  details?: (step: Step) => ReactNode;
};
type Dispatch = (cmd: Command, group?: string) => void;
type Inspector = {
  draft: Draft;
  id: string;
  registry: Registry;
  issues: Issue[];
  context: Field[];
  permissions: string[];
  dispatch: Dispatch;
  add: (at: Insert) => void;
  remove: (ids: string[]) => void;
  inspect?: (id: string) => void;
  folded?: string[];
  toggleRoute?: ((id: string) => void) | undefined;
  readOnly: boolean;
  details: BuilderProps['details'];
};
function Connections({
  draft,
  registry,
  dispatch,
  add,
  readOnly,
  permissions,
  inspect,
  folded,
  toggleRoute,
  remove,
  node,
  edge,
}: Inspector & { node: Step; edge?: Link }) {
  const w = draft.definition;
  const ports = (step: Step) =>
    portList(
      registry.find((s) => s.type === step.type),
      step,
    );
  const outputs = ports(node).outputs;
  const [output, setOutput] = useState(edge?.output ?? outputs[0]?.id ?? '');
  const heading = w.mode === 'machine' ? 'Allowed transitions' : 'Routes';
  const machine = w.mode === 'machine';
  function candidate(target: string, input: string): Link {
    return {
      ...edge,
      id: edge?.id ?? 'proposed',
      source: node.id,
      output: chosen,
      target,
      input,
      ...(machine ? { permission: edge?.permission ?? '' } : {}),
    };
  }
  const check = checkConnection(w, registry, edge?.id);
  const routes = w.edges.filter((e) => e.source === node.id);
  const available = outputs.filter(
    (port) => machine || edge || !routes.some((e) => e.output === port.id),
  );
  const chosen = available.some((p) => p.id === output)
    ? output
    : (available[0]?.id ?? '');
  const name = (id: string) =>
    w.nodes.find((n) => n.id === id)?.name ?? 'Missing';
  const incoming = machine ? w.edges.filter((e) => e.target === node.id) : [];
  if (
    !edge &&
    !routes.length &&
    !incoming.length &&
    (!outputs.length || readOnly)
  )
    return null;
  const targets = readOnly
    ? []
    : w.nodes.flatMap((n) =>
        ports(n).inputs.flatMap((p) => {
          const connection = candidate(n.id, p.id);
          return check(connection)
            ? []
            : [
                {
                  id: JSON.stringify([n.id, p.id]),
                  label: n.name + (p.label ? ' · ' + p.label : ''),
                  connection,
                },
              ];
        }),
      );
  function edit(patch: Partial<Link>, group?: string) {
    if (edge)
      dispatch({ kind: 'reconnect', edge: { ...edge, ...patch } }, group);
  }
  const options = (items: string[]) => items.map((id) => ({ id, label: id }));
  return (
    <section className="grid min-w-0 gap-2 border-t pt-3">
      {machine && !edge && incoming.length > 0 && (
        <>
          <strong>Incoming transitions</strong>
          {incoming.map((e) => (
            <Button
              key={e.id}
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => inspect?.(e.id)}
            >
              {name(e.source)} → {e.label || e.permission}
            </Button>
          ))}
        </>
      )}
      <strong>{edge ? 'Connection from ' + node.name : heading}</strong>
      {!edge &&
        routes.map((e) => {
          const route =
            outputs.find((p) => p.id === e.output)?.label ?? e.label ?? 'Next';
          const target = name(e.target);
          return (
            <div className="flex min-w-0 items-center gap-1" key={e.id}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-w-0 flex-1 justify-start px-1 text-sm font-normal"
                disabled={!inspect}
                onClick={() => inspect?.(e.id)}
              >
                <span className="text-muted-foreground">{route} →</span>
                <span className="truncate">{target}</span>
              </Button>
              {!machine && toggleRoute && routes.length > 1 && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={
                    (folded?.includes(e.id) ? 'Expand' : 'Collapse') +
                    ' route to ' +
                    target
                  }
                  aria-expanded={!folded?.includes(e.id)}
                  onClick={() => toggleRoute(e.id)}
                >
                  {folded?.includes(e.id) ? <ChevronRight /> : <ChevronDown />}
                </Button>
              )}
              {!readOnly && !machine && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  title={'Insert before ' + target}
                  aria-label={'Insert before ' + target}
                  onClick={() => add({ edge: e.id })}
                >
                  <Plus />
                </Button>
              )}
            </div>
          );
        })}
      {edge && (
        <>
          <label>
            Label
            <Input
              readOnly={readOnly}
              value={edge.label ?? ''}
              onChange={(e) => edit({ label: e.target.value }, 'label')}
            />
          </label>
          {machine && (
            <>
              <Choice
                label="Permission"
                value={edge.permission ?? ''}
                options={options(permissions)}
                disabled={readOnly}
                onChange={(permission) => edit({ permission })}
              />
              <label>
                Guard reference
                <Input
                  readOnly={readOnly}
                  value={edge.guard ?? ''}
                  onChange={(e) => edit({ guard: e.target.value }, 'guard')}
                />
              </label>
            </>
          )}
          {edge.meta && (
            <details>
              <summary>Transition metadata</summary>
              <pre className="overflow-auto text-xs">
                {JSON.stringify(edge.meta, null, 2)}
              </pre>
            </details>
          )}
        </>
      )}
      {!readOnly && available.length > 0 && (
        <>
          {available.length > 1 && (
            <Choice
              label="Outcome"
              value={chosen}
              onChange={setOutput}
              options={available.map((p) => ({
                id: p.id,
                label: p.label ?? p.id,
              }))}
            />
          )}
          {available.length === 1 && available[0]?.label && !edge && (
            <span className="text-muted-foreground text-xs">
              Open route · {available[0].label}
            </span>
          )}
          {targets.length > 0 && (
            <Choice
              label={edge ? 'Reconnect to' : 'Connect to'}
              value={edge ? JSON.stringify([edge.target, edge.input]) : ''}
              options={targets}
              onChange={(id) => {
                const next = targets.find((t) => t.id === id)!.connection;
                if (edge) edit(next);
                else
                  dispatch({ kind: 'connect', edge: { ...next, id: fresh() } });
              }}
            />
          )}
          {edge && !machine && (
            <Button
              type="button"
              variant="outline"
              onClick={() => add({ edge: edge.id })}
            >
              Insert step
            </Button>
          )}
          {!edge && (
            <Button
              type="button"
              variant="outline"
              onClick={() => add({ source: node.id, output: chosen })}
            >
              <Plus />
              {available[0]?.label
                ? 'Add step on ' +
                  (available.find((p) => p.id === chosen)?.label ?? chosen)
                : 'Add after'}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
export function WorkflowInspector(props: Inspector) {
  const {
    id,
    registry,
    draft,
    dispatch,
    issues,
    readOnly,
    context,
    remove,
    details,
  } = props;
  const w = draft.definition,
    node = w.nodes.find((n) => n.id === id),
    edge = w.edges.find((e) => e.id === id);
  const source = w.nodes.find((n) => n.id === edge?.source);
  const spec = registry.find(
    (s) => s.type === node?.type && s.version === node.version,
  );
  const supported = node && spec?.accepts?.(node.config) !== false;
  const Editor = supported ? spec?.Inspector : undefined;
  function change(patch: Partial<Step>, group?: string) {
    if (node) dispatch({ kind: 'edit', node: { ...node, ...patch } }, group);
  }
  return (
    <div className="grid min-w-0 gap-4 text-sm">
      {issues
        .filter((i) => i.node === id || i.edge === id)
        .map((i, k) => (
          <p className="text-destructive" key={k}>
            {i.message}
          </p>
        ))}
      {node && (
        <>
          <div className="flex min-w-0 items-center gap-2">
            <StepIcon spec={spec} />
            <label className="grid min-w-0 flex-1" data-field="name">
              <span className="text-xs text-muted-foreground capitalize">
                {spec?.kind ?? 'Unknown step'}
              </span>
              <Input
                aria-label="Step name"
                className="h-7 border-transparent bg-transparent px-0 text-base font-semibold shadow-none hover:border-input focus-visible:px-1"
                value={node.name}
                readOnly={readOnly}
                onChange={(e) => change({ name: e.target.value }, 'name')}
              />
            </label>
            {!readOnly && (
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      aria-label="Step actions"
                      size="icon-sm"
                      variant="ghost"
                    />
                  }
                >
                  <Ellipsis />
                </PopoverTrigger>
                <PopoverContent className="grid w-48 gap-1 p-1">
                  {spec && (Editor || !supported) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start"
                      onClick={() =>
                        change({ config: structuredClone(spec.defaults) })
                      }
                    >
                      Reset configuration
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    onClick={() =>
                      dispatch({ kind: 'duplicate', ids: [id], fresh })
                    }
                  >
                    Duplicate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start text-destructive"
                    onClick={() => remove([id])}
                  >
                    Remove step
                  </Button>
                </PopoverContent>
              </Popover>
            )}
          </div>
          {w.mode === 'machine' && (
            <div className="flex flex-wrap gap-4">
              <label>
                <input
                  type="radio"
                  disabled={readOnly}
                  checked={w.initial === id}
                  onChange={() => dispatch({ kind: 'initial', id })}
                />{' '}
                Initial state
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={!!node.final}
                  onChange={(e) => change({ final: e.target.checked })}
                />{' '}
                Final state
              </label>
            </div>
          )}
          {Editor && !readOnly && (
            <Editor
              node={node}
              value={node.config}
              variables={variableResolver(w, registry, context)(id)}
              definition={w}
              onChange={(config) => {
                const keys = [
                  ...new Set([
                    ...Object.keys(node.config),
                    ...Object.keys(config),
                  ]),
                ].filter((key) => config[key] !== node.config[key]);
                change(
                  { config },
                  keys.length === 1 ? 'config.' + keys[0] : undefined,
                );
              }}
            />
          )}
          {readOnly && supported && spec?.summary?.(node.config, node)}
          {details?.(node)}
          <Connections {...props} node={node} />
          {!readOnly && moveEarlier(draft, registry, id, context) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => dispatch({ kind: 'earlier', id, context })}
            >
              Move earlier
            </Button>
          )}
        </>
      )}
      {edge && source && <Connections {...props} node={source} edge={edge} />}
      {!readOnly && edge && (
        <Button
          variant="ghost"
          className="text-destructive"
          onClick={() => remove([id])}
        >
          Disconnect
        </Button>
      )}
    </div>
  );
}
function Tool({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            aria-label={label}
            disabled={disabled}
            size="icon-sm"
            variant="ghost"
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
export function WorkflowToolbar({ children }: { children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label="Workflow toolbar"
      className="bg-card flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-2 @max-[760px]:gap-y-0 @max-[760px]:py-1 @max-[760px]:[&_button]:min-h-11 @max-[760px]:[&_button]:min-w-11"
    >
      {children}
    </div>
  );
}
export function WorkflowBuilder(props: BuilderProps) {
  if (props.loading)
    return (
      <div role="status" className="p-6">
        Loading workflow…
      </div>
    );
  return (
    <ReactFlowProvider
      key={JSON.stringify([props.scopeKey, props.value.definition.id])}
    >
      <Session {...props} />
    </ReactFlowProvider>
  );
}
export function StateMachineBuilder(props: BuilderProps) {
  if (props.value.definition.mode !== 'machine')
    throw Error('Supply a state machine');
  return <WorkflowBuilder {...props} />;
}
type Panel = 'outline' | 'issues' | 'palette' | 'inspect' | 'test' | 'versions';
function Session(props: BuilderProps) {
  const {
    value,
    registry,
    context = empty,
    scopeKey,
    disabled = false,
    initialPanel,
    onSelectionChange,
    selection,
    onSave,
    onPublish,
    autosaveMs,
  } = props;
  const w = value.definition;
  const flow = useReactFlow();
  const root = useRef<HTMLDivElement>(null);
  const [small, compact] = useState(false);
  const [active, setActive] = useState<string[]>(
    props.initialSelection ? [props.initialSelection] : [],
  );
  const [overview, setOverview] = useState(false);
  const [folded, fold] = useState<string[]>([]);
  const [wide, widen] = useState(false);
  const [layoutRequest, frame] = useState(0);
  const [reviewing, review] = useState(false);
  const [restore, proposeRestore] = useState<Draft>();
  const [recovery, keep] = useState<Draft>();
  const [more, setMore] = useState(false);
  const [settings, setSettings] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [ack, acknowledge] = useState(false);
  const returnTo = useRef<HTMLElement | null>(null);
  const origin = useRef<Panel | undefined>(undefined);
  const mobileList = small && !overview;
  const blank = !w.nodes.length;
  const starting = blank && w.mode === 'automation' && !showAll;
  const [guide, help] = useState(false);
  const ids = selection ?? active;
  const [panel, open] = useState<Panel | undefined>(
    initialPanel ??
      (selection?.length || active.length ? 'inspect' : undefined),
  );
  const [at, place] = useState<Insert>({});
  const [recent, remember] = useState<string[]>([]);
  const [minimap, toggle] = useState(false);
  const [deleting, confirm] = useState<string[]>([]);
  const [message, announce] = useState('');
  const [pending, busy] = useState(false);
  const [saved, setSaved] = useState(value);
  const revision = useRef(w.revision);
  const [published, publish] = useState<Draft | undefined>(
    props.liveVersion?.definition.id === w.id ? props.liveVersion : undefined,
  );
  const [failure, fail] = useState('');
  const [stack, setStack] = useState(() => history(value));
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const [focusField, focus] = useState<string>();
  const clipboard = useRef<{ from: Draft; ids: string[] } | undefined>(
    undefined,
  );
  const lastEdit = useRef(0);
  const live = useRef(true);
  const readOnly = !!(props.readOnly || disabled || !props.onChange);
  const issues = useMemo(() => {
    const results = validateWorkflow(w, registry, context, props.validate);
    if (w.mode === 'machine' && props.permissions) {
      for (const e of w.edges)
        if (e.permission && !props.permissions.includes(e.permission))
          results.push({
            severity: 'error',
            edge: e.id,
            message: 'Replace unavailable permission ' + e.permission,
          });
    }
    return results;
  }, [w, registry, context, props.validate, props.permissions]);
  const invalid = issues.some((i) => i.severity === 'error');
  const dirty = value !== saved || (!!props.unsaved && !ack);
  const diff = useMemo(
    () => (published ? compareDrafts(published, value) : undefined),
    [published, value],
  );
  const unchanged = !!diff && !diff.changes.length && !props.allowRepublish;
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.length - errorCount;
  const validation = [
    errorCount && errorCount + ' error' + (errorCount === 1 ? '' : 's'),
    warningCount && warningCount + ' warning' + (warningCount === 1 ? '' : 's'),
  ]
    .filter(Boolean)
    .join(' · ');
  useEffect(() => {
    if (!dirty || !onSave) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, onSave]);
  const current = stack.present === value ? stack : history(value);
  const index = useMemo(() => graphIndex(w), [w]);
  const hiddenSteps = useMemo(() => {
    const hidden = new Set<string>();
    // Fold only single-parent branches. Keep the complete graph for validation and writes.
    const queue = w.edges
      .filter((e) => folded.includes(e.id))
      .map((e) => e.target);
    for (const id of queue) {
      if (hidden.has(id) || index.incoming.get(id)?.length !== 1) continue;
      hidden.add(id);
      for (const next of index.outgoing.get(id) ?? []) queue.push(next.target);
    }
    return hidden;
  }, [w, folded, index]);
  useLayoutEffect(() => {
    if (
      hiddenSteps.size &&
      (ids.some((id) => hiddenSteps.has(id)) ||
        w.edges.some((e) => ids.includes(e.id) && hiddenSteps.has(e.target)))
    )
      fold([]);
  }, [ids, hiddenSteps, w]);
  useLayoutEffect(() => {
    live.current = true;
    const resize = new ResizeObserver(([e]) =>
      compact((e?.contentRect.width ?? 0) < 760),
    );
    resize.observe(root.current!);
    return () => {
      live.current = false;
      resize.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!focusField) return;
    const timer = setTimeout(() => {
      const field = Array.from(
        inspector.current?.querySelectorAll<HTMLElement>('[data-field]') ?? [],
      ).find((f) => f.dataset.field === focusField);
      field?.querySelector<HTMLElement>('input,button,textarea')?.focus();
      focus(undefined);
    }, 100);
    return () => clearTimeout(timer);
  }, [focusField]);
  function returnFocus(id?: string) {
    requestAnimationFrame(() => {
      const el = returnTo.current;
      const match = id
        ? Array.from(
            root.current?.querySelectorAll<HTMLElement>(
              '[data-outline-id],.react-flow__node,.react-flow__edge',
            ) ?? [],
          ).find(
            (n) =>
              (n.dataset.outlineId ?? n.dataset.id) === id &&
              n.getClientRects().length,
          )
        : null;
      const fallback = root.current?.querySelector<HTMLElement>(
        '[aria-label="Workflow toolbar"] button:not(:disabled)',
      );
      const target =
        match ??
        (el?.isConnected && el.getClientRects().length ? el : fallback);
      target?.focus({ preventScroll: true });
    });
  }
  function close() {
    if (
      panel === 'palette' &&
      returnTo.current?.isConnected &&
      returnTo.current.closest('[data-wire], [aria-label="Workflow toolbar"]')
    ) {
      const el = returnTo.current;
      open(origin.current);
      origin.current = undefined;
      requestAnimationFrame(() => el.focus({ preventScroll: true }));
      return;
    }
    if (panel === 'palette' && origin.current === 'inspect' && ids.length) {
      open('inspect');
      origin.current = undefined;
      requestAnimationFrame(() => {
        const el = returnTo.current;
        const buttons =
          inspector.current?.querySelectorAll<HTMLElement>('button') ?? [];
        const same = Array.from(buttons).find(
          (b) =>
            el &&
            (el.getAttribute('aria-label')
              ? b.getAttribute('aria-label') === el.getAttribute('aria-label')
              : b.textContent === el.textContent),
        );
        const target = el?.isConnected
          ? el
          : (same ??
            inspector.current?.querySelector<HTMLElement>(
              '[aria-label="Step name"]',
            ));
        target?.focus({ preventScroll: true });
      });
      return;
    }
    const id = ids[0];
    const opener =
      panel !== 'inspect' &&
      returnTo.current?.closest('[aria-label="Workflow toolbar"]');
    choose([]);
    returnFocus(opener ? undefined : id);
  }
  function choose(next: string[], show = true) {
    setActive(next);
    onSelectionChange?.(next);
    if (show) open(next.length ? 'inspect' : undefined);
  }
  function dispatch(cmd: Command | 'undo' | 'redo', group?: string) {
    if (readOnly) return;
    try {
      const time = Date.now();
      const next = advance(
        time - lastEdit.current < 750 ? current : { ...current, group: '' },
        typeof cmd === 'string' ? cmd : applyCommand(value, registry, cmd),
        group ? ids.join(',') + group : undefined,
      );
      if (next === current) return;
      lastEdit.current = time;
      if (
        folded.length &&
        (typeof cmd === 'string' || !['move', 'edit'].includes(cmd.kind))
      )
        fold([]);
      setStack(next);
      props.onChange?.(next.present);
      announce(typeof cmd === 'string' ? cmd : '');
      if (
        typeof cmd === 'string' ||
        cmd.kind === 'delete' ||
        cmd.kind === 'replace'
      ) {
        const neighbor =
          next.present.definition.nodes[
            Math.max(0, w.nodes.findIndex((n) => n.id === ids[0]) - 1)
          ];
        choose([]);
        if (typeof cmd !== 'string' && cmd.kind === 'delete')
          returnFocus(neighbor?.id);
      }
      if (typeof cmd !== 'string' && cmd.kind === 'duplicate')
        choose(
          next.present.definition.nodes.slice(w.nodes.length).map((n) => n.id),
        );
    } catch {
      announce('Change unavailable. Check the selected ports and routes.');
    }
  }
  async function write(save: Save, release = false) {
    if (pending || readOnly || (release && (invalid || unchanged))) return;
    busy(true);
    fail('');
    try {
      const result = await save({
        draft: structuredClone(value),
        scopeKey,
        expectedRevision: revision.current,
        requestId: fresh(),
      });
      if (!live.current) return;
      if (result.status !== 'saved') {
        fail(result.message);
        return;
      }
      revision.current = result.revision;
      setSaved(value);
      acknowledge(true);
      if (release)
        publish({
          ...value,
          definition: { ...value.definition, revision: result.revision },
        });
    } catch {
      if (live.current)
        fail('Save outcome unknown. Refresh the revision before retrying.');
    } finally {
      if (live.current) busy(false);
    }
  }
  useEffect(() => {
    if (!autosaveMs || !onSave || !dirty || pending || failure || readOnly)
      return;
    const timer = setTimeout(() => void write(onSave), autosaveMs);
    return () => clearTimeout(timer);
  }, [autosaveMs, onSave, dirty, pending, failure, readOnly, value]);
  function palette(insert: Insert = {}) {
    origin.current = panel;
    if (document.activeElement instanceof HTMLElement)
      returnTo.current = document.activeElement;
    setShowAll(false);
    place(insert);
    open('palette');
  }
  function after(id: string) {
    const node = index.nodes.get(id);
    if (!node) return;
    const outputs = portList(
      registry.find((s) => s.type === node.type),
      node,
    ).outputs;
    if (outputs.length !== 1) {
      choose([id]);
      announce('Choose the route where you want to add a step');
      return;
    }
    const route = index.outgoing.get(id)?.[0];
    if (route && w.mode === 'automation') palette({ edge: route.id });
    else palette({ source: id, output: outputs[0]!.id });
  }
  function reason(spec: Registration, where = at) {
    if (spec.unavailable) return spec.unavailable;
    if (
      spec.kind === 'trigger' &&
      w.nodes.some(
        (n) => registry.find((s) => s.type === n.type)?.kind === 'trigger',
      )
    )
      return 'A trigger already exists';
    const ports = portList(spec, createStep(spec, 'preview'));
    if ((where.edge || where.source) && ports.inputs.length !== 1)
      return 'Requires one input';
    if (where.edge && ports.outputs.length !== 1) return 'Requires one output';
  }
  function add(type: string, point?: Point) {
    const spec = registry.find((s) => s.type === type);
    if (!spec || reason(spec, point ? {} : at) || readOnly) return;
    const node = createStep(spec, fresh());
    if (at.edge && !point)
      dispatch({ kind: 'insert', node, edge: at.edge, newId: fresh() });
    else {
      const source = !point && at.source;
      const base = source && value.layout.positions[source];
      const rect = root.current!.getBoundingClientRect();
      const position =
        point ??
        (base
          ? {
              x: base.x + (value.layout.direction === 'right' ? 340 : 0),
              y: base.y + (value.layout.direction === 'down' ? 150 : 0),
            }
          : flow.screenToFlowPosition({
              x: rect.left + rect.width * 0.36,
              y: rect.top + rect.height * 0.4,
            }));
      while (
        Object.values(value.layout.positions).some(
          (p) =>
            Math.abs(p.x - position.x) < 240 &&
            Math.abs(p.y - position.y) < 104,
        )
      )
        position.y += 144;
      const input = portList(spec, node).inputs[0];
      dispatch({
        kind: 'add',
        node,
        position,
        ...(source && input
          ? {
              after: {
                source,
                target: node.id,
                output: at.output ?? 'out',
                input: input.id,
                id: fresh(),
                ...(w.mode === 'machine' ? { permission: '' } : {}),
              },
            }
          : {}),
      });
    }
    remember([type, ...recent.filter((x) => x !== type)].slice(0, 3));
    choose([node.id]);
    announce('Added ' + node.name);
  }
  function arrange(direction: 'right' | 'down') {
    const sizes = Object.fromEntries(
      flow
        .getNodes()
        .flatMap((n) =>
          n.measured?.width && n.measured.height
            ? [[n.id, { width: n.measured.width, height: n.measured.height }]]
            : [],
        ),
    );
    dispatch({ kind: 'arrange', direction, sizes });
    frame((n) => n + 1);
  }
  function key(e: KeyboardEvent) {
    if (
      e.key === 'Escape' &&
      root.current?.contains(e.target as Node) &&
      !e.defaultPrevented
    ) {
      close();
      return;
    }
    if (
      disabled ||
      e.defaultPrevented ||
      !root.current?.contains(e.target as Node) ||
      (e.target as HTMLElement).closest(
        'input,textarea,select,[contenteditable=true],[role=dialog],[role=combobox],[data-workflow-inspector]',
      )
    )
      return;

    if (readOnly) return;
    const mod = e.ctrlKey || e.metaKey;
    const op = e.key.toLowerCase();
    if (mod && op === 'z') dispatch(e.shiftKey ? 'redo' : 'undo');
    else if (mod && op === 's' && onSave) void write(onSave);
    else if (mod && op === 'd' && ids.length)
      dispatch({ kind: 'duplicate', ids, fresh });
    else if (mod && op === 'c' && ids.length)
      clipboard.current = { ids, from: value };
    else if (mod && op === 'v' && clipboard.current)
      dispatch({ kind: 'duplicate', ...clipboard.current, fresh });
    else if (!mod && op === 'a') palette();
    else if (['Delete', 'Backspace'].includes(e.key) && ids.length)
      confirm(ids);
    else return;
    e.preventDefault();
  }
  const selectedId = ids[0] ?? '';
  const addLabel = starting ? 'Add trigger' : 'Add step';
  const previousPanel = mobileList ? 'outline' : 'canvas';
  const title = {
    outline: 'Outline',
    inspect: 'Step details',
    versions: 'Version history',
    test: 'Test workflow',
    palette: at.edge ? 'Insert step' : addLabel,
    issues: 'Validation',
  }[panel ?? 'inspect'];
  const link = at.edge ? w.edges.find((e) => e.id === at.edge) : undefined;
  const parent = index.nodes.get(link?.source ?? at.source ?? '');
  const destination = link && index.nodes.get(link.target);
  const outcome =
    parent &&
    portList(
      registry.find((s) => s.type === parent.type),
      parent,
    ).outputs.find((p) => p.id === (link?.output ?? at.output))?.label;
  const outline = (
    <WorkflowOutline
      registry={registry}
      definition={w}
      issues={issues}
      onSelect={(id) => choose([id])}
      onAdd={readOnly ? undefined : after}
    />
  );
  const content = (
    <div
      className={
        panel === 'palette'
          ? 'flex h-full min-h-0 min-w-0 flex-col gap-2 pt-2 [--workflow-list-height:none]'
          : 'grid min-w-0 gap-3 p-4'
      }
      ref={inspector}
      data-workflow-inspector=""
    >
      {panel === 'test' && props.testPanel}
      {panel === 'versions' && recovery && (
        <Button variant="outline" onClick={() => proposeRestore(recovery)}>
          Restore local copy
        </Button>
      )}
      {!readOnly &&
        panel === 'versions' &&
        props.versionPanel?.((next) => {
          if (
            !readOnly &&
            next.definition.id === w.id &&
            next.definition.mode === w.mode
          )
            proposeRestore(next);
        })}
      {panel === 'palette' && (
        <>
          {parent && (
            <p className="text-muted-foreground shrink-0 px-4 pt-1 text-xs break-words">
              {[parent.name, outcome, destination?.name]
                .filter(Boolean)
                .join(' → ')}
            </p>
          )}
          <WorkflowPalette
            registry={registry.filter(
              (s) =>
                (w.mode === 'machine') === (s.kind === 'state') &&
                (!starting || s.kind === 'trigger'),
            )}
            onAdd={(t) => add(t)}
            disabledReason={reason}
            recent={recent}
            favorites={props.favorites ?? []}
          />
          {starting && (
            <Button
              className="mx-3 mb-3 shrink-0"
              size="sm"
              variant="ghost"
              onClick={() => setShowAll(true)}
            >
              Add a disconnected step
            </Button>
          )}
        </>
      )}
      {panel === 'outline' && !mobileList && outline}
      {panel === 'issues' && (
        <WorkflowValidator
          definition={w}
          issues={issues}
          onSelect={(i) => {
            const id = i.node ?? i.edge;
            if (id) {
              choose([id]);
              focus(i.field ?? 'name');
            } else if (!readOnly) palette();
          }}
        />
      )}
      {panel === 'inspect' && ids.length === 1 && (
        <WorkflowInspector
          key={selectedId}
          draft={value}
          registry={registry}
          id={selectedId}
          context={context}
          permissions={props.permissions ?? ['update']}
          issues={issues}
          dispatch={dispatch}
          add={palette}
          remove={confirm}
          inspect={(id) => choose([id])}
          folded={folded}
          toggleRoute={
            small || invalid || w.mode !== 'automation'
              ? undefined
              : (id) =>
                  fold(
                    folded.includes(id)
                      ? folded.filter((e) => e !== id)
                      : [...folded, id],
                  )
          }
          readOnly={readOnly}
          details={props.details}
        />
      )}
      {panel === 'inspect' && ids.length > 1 && (
        <>
          {ids.length} selected
          {!readOnly && (
            <>
              <Button
                onClick={() => dispatch({ kind: 'duplicate', ids, fresh })}
              >
                Duplicate selection
              </Button>
              <Button onClick={() => confirm(ids)}>Remove selection</Button>
            </>
          )}
        </>
      )}
    </div>
  );
  let status = ack ? 'Saved' : 'Draft';
  if (published) {
    status = 'Published';
    if (diff?.layoutChanged) status = ack ? 'Layout saved' : 'Layout changed';
    if (diff?.changes.length) status = ack ? 'Draft saved' : 'Draft changed';
  }
  if (dirty) status = 'Unsaved';
  if (pending) status = 'Saving…';
  if (published)
    status = 'Live v' + published.definition.revision + ' · ' + status;
  const action = (run: () => void) => () => {
    setMore(false);
    run();
  };
  const historyButtons = !readOnly && (
    <>
      <Tool
        label="Undo"
        onClick={() => dispatch('undo')}
        disabled={!current.past.length}
      >
        <Undo2 />
      </Tool>
      <Tool
        label="Redo"
        onClick={() => dispatch('redo')}
        disabled={!current.future.length}
      >
        <Redo2 />
      </Tool>
    </>
  );
  const versionButton = !readOnly && props.versionPanel && (
    <Tool label="Versions" onClick={action(() => open('versions'))}>
      <Clock />
    </Tool>
  );
  const saveButton = !readOnly && onSave && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending || !dirty}
      onClick={action(() => void write(onSave))}
    >
      Save draft
    </Button>
  );
  const reviewButton = !readOnly && onPublish && (
    <Button
      type="button"
      size="sm"
      disabled={pending || invalid}
      onClick={action(() => review(true))}
    >
      {small ? 'Review' : 'Review changes'}
    </Button>
  );
  const checks = !blank && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={validation || 'Validation · 0'}
      title={validation || 'All checks passed'}
      onClick={() => open('issues')}
    >
      {errorCount || warningCount ? (
        <AlertTriangle
          className={errorCount ? 'text-destructive' : 'text-amber-600'}
        />
      ) : (
        <CheckCircle2 className="text-emerald-700 dark:text-emerald-400" />
      )}
      {validation && (small ? issues.length : validation)}
    </Button>
  );
  const layoutMenu = (
    <Popover open={settings} onOpenChange={setSettings}>
      <PopoverTrigger
        render={
          <Button
            aria-label="Canvas settings"
            variant="outline"
            size="icon-sm"
          />
        }
      >
        <Settings2 />
      </PopoverTrigger>
      <PopoverContent
        className="grid w-56 gap-1 p-1"
        onClick={() => setSettings(false)}
      >
        {!readOnly && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => arrange('down')}
            >
              <ArrowDown />
              Arrange vertically
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => arrange('right')}
            >
              <ArrowRight />
              Arrange horizontally
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          aria-pressed={minimap}
          onClick={() => toggle(!minimap)}
        >
          <Map />
          Toggle minimap
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => help(true)}
        >
          Keyboard shortcuts
        </Button>
      </PopoverContent>
    </Popover>
  );
  const affected = new Set<string>();
  for (const id of deleting) {
    const edge = w.edges.find((e) => e.id === id);
    for (const step of dependencies(w, edge?.source ?? id))
      affected.add(step.name);
    for (const link of edge ? [edge] : (index.outgoing.get(id) ?? []))
      affected.add(index.nodes.get(link.target)?.name ?? link.target);
  }
  return (
    <div
      ref={root}
      data-workflow-builder=""
      inert={disabled}
      onKeyDown={key}
      onClickCapture={(e) => {
        const button = (e.target as Element).closest<HTMLElement>(
          '[aria-label="Workflow toolbar"] button',
        );
        if (button) returnTo.current = button;
      }}
      className={
        '@container bg-background text-foreground flex min-h-96 min-w-0 flex-col overflow-hidden rounded-xl border text-sm ' +
        (props.className ?? 'h-[680px]')
      }
    >
      <WorkflowToolbar>
        <div
          className={
            'flex min-w-0 items-center gap-2 px-1 ' +
            (small ? 'w-full' : 'w-full @min-[940px]:flex-1')
          }
        >
          <Process className="size-4 shrink-0" />
          <strong className="truncate" title={w.name}>
            {w.name}
          </strong>
          {!readOnly && (
            <span
              role="status"
              className="text-xs text-muted-foreground shrink-0"
              title={status}
            >
              {small ? status.split(' · ').at(-1) : status}
            </span>
          )}
          {small && (
            <div className="ml-auto flex items-center">
              {checks}
              <Popover open={more} onOpenChange={setMore}>
                <PopoverTrigger
                  render={
                    <Button
                      aria-label="More workflow actions"
                      variant="ghost"
                      size="icon-sm"
                    />
                  }
                >
                  <Ellipsis />
                </PopoverTrigger>
                <PopoverContent className="flex w-48 flex-wrap gap-2 p-2">
                  {historyButtons}
                  {versionButton}
                  {saveButton}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={action(() => help(true))}
                  >
                    Keyboard shortcuts
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>
        {!small && historyButtons}
        {!readOnly && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => palette()}
          >
            <Plus />
            {small ? 'Add' : addLabel}
          </Button>
        )}
        {small ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              open(undefined);
              setOverview(!overview);
            }}
          >
            <ListTree />
            {mobileList ? 'Canvas' : 'Outline'}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="transition-none text-foreground"
            aria-pressed={panel === 'outline'}
            onClick={() => open(panel === 'outline' ? undefined : 'outline')}
          >
            <ListTree />
            Outline
          </Button>
        )}
        {!small && (
          <>
            {checks}
            {versionButton}
          </>
        )}
        {props.toolbar}
        {(props.onTest || props.testPanel) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              if (invalid) open('issues');
              else {
                props.onTest?.(value);
                if (props.testPanel) open('test');
              }
            }}
          >
            <Play />
            Test
          </Button>
        )}
        {!small && saveButton}
        {reviewButton}
      </WorkflowToolbar>
      <div role="status" className="sr-only">
        {message}
      </div>
      {failure && (
        <div role="alert" className="bg-muted p-2">
          {failure}{' '}
          {props.onRecover && (
            <Button size="sm" onClick={() => props.onRecover?.(value)}>
              Recover draft
            </Button>
          )}
        </div>
      )}
      <div className="relative flex min-h-0 flex-1">
        {mobileList && !blank && (
          <div className="absolute inset-0 z-10 overflow-auto bg-card p-3 [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11">
            {outline}
          </div>
        )}
        <FlowSurface
          {...props}
          className="relative h-full min-w-0 flex-1"
          disabled={disabled || (mobileList && !blank)}
          hiddenSteps={hiddenSteps}
          overlay={
            props.overlay ??
            (panel === 'inspect' ? props.inspectorOverlay : undefined)
          }
          layoutRequest={layoutRequest}
          onStart={() => palette()}
          selection={ids}
          issues={issues}
          minimap={minimap}
          onSelectionChange={choose}
          onCommand={readOnly ? undefined : dispatch}
          onAction={(id, op) => {
            if (op === 'add') after(id);
            else if (op === 'delete') confirm([id]);
            else dispatch({ kind: 'duplicate', ids: [id], fresh });
          }}
          onInsert={(edge) => palette({ edge })}
          onDropStep={add}
        >
          <CanvasPanel position="top-left" className="ml-3! mt-3!">
            {layoutMenu}
          </CanvasPanel>
          {!!hiddenSteps.size && (
            <CanvasPanel position="bottom-center">
              <Button size="sm" variant="outline" onClick={() => fold([])}>
                Show {hiddenSteps.size} hidden steps
              </Button>
            </CanvasPanel>
          )}
        </FlowSurface>
        {panel && !small && (
          <aside
            className={
              'bg-card min-w-[300px] shrink-0 overscroll-contain border-l ' +
              (panel === 'palette'
                ? 'flex flex-col overflow-hidden '
                : 'overflow-y-auto ') +
              (wide ? 'w-[540px] max-w-[65%]' : 'w-[348px] max-w-[45%]')
            }
          >
            <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between border-b bg-card px-4 py-2">
              <strong>{title}</strong>
              <div className="flex gap-1">
                <Tool
                  label={wide ? 'Narrow panel' : 'Expand panel'}
                  onClick={() => widen(!wide)}
                >
                  {wide ? <Shrink /> : <Expand />}
                </Tool>
                <Tool label="Close panel" onClick={close}>
                  <X />
                </Tool>
              </div>
            </div>
            {content}
          </aside>
        )}
        {small && (
          <Sheet
            open={!disabled && !!panel && !(panel === 'outline' && mobileList)}
            onOpenChange={(next) => {
              if (!next) close();
            }}
          >
            <SheetContent
              initialFocus={sheetTitle}
              className="w-full! max-w-full! gap-0 overflow-hidden motion-reduce:transition-none [&_[data-slot=sheet-close]]:size-11"
            >
              <SheetTitle
                ref={sheetTitle}
                tabIndex={-1}
                className="border-b px-4 py-4 outline-none"
              >
                {title}
              </SheetTitle>
              <SheetDescription className="sr-only">{w.name}</SheetDescription>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11">
                {content}
              </div>
              <div className="border-t p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                <Button className="h-11 w-full" onClick={close}>
                  <ArrowLeft />
                  Back to{' '}
                  {panel === 'palette' && origin.current === 'inspect'
                    ? 'step'
                    : previousPanel}
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
      <Dialog open={reviewing && !readOnly} onOpenChange={review}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>Review changes</DialogTitle>
          <DialogDescription>
            {published
              ? 'Compared with live v' + published.definition.revision
              : 'First publication'}{' '}
            · {w.name}
          </DialogDescription>
          {published ? (
            props.review?.(published, value)
          ) : (
            <p className="text-sm">
              {w.nodes.length} steps · {w.edges.length} connections · All
              required checks passed
            </p>
          )}
          {diff && (
            <ul className="grid gap-1 text-sm">
              {diff.changes.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
              {diff.layoutChanged && <li>Layout changed</li>}
              {!diff.changes.length && <li>No business changes</li>}
            </ul>
          )}
          <Button
            disabled={pending || invalid || unchanged}
            onClick={() => {
              review(false);
              if (onPublish) void write(onPublish, true);
            }}
          >
            Publish
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!restore && !readOnly}
        onOpenChange={(next) => {
          if (!next) proposeRestore(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Restore into this draft?</DialogTitle>
          <DialogDescription>
            {dirty
              ? 'This replaces unsaved edits. Keep a local copy or use Undo to recover them.'
              : 'The live workflow stays unchanged. You can undo this operation.'}
          </DialogDescription>
          {dirty && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => {
                keep(value);
                if (restore) dispatch({ kind: 'replace', draft: restore });
                proposeRestore(undefined);
              }}
            >
              Keep a copy and restore
            </Button>
          )}
          <Button
            disabled={pending}
            onClick={() => {
              if (restore) dispatch({ kind: 'replace', draft: restore });
              proposeRestore(undefined);
            }}
          >
            Confirm restore
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={guide} onOpenChange={help}>
        <DialogContent>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Focus the canvas before using editing shortcuts.
          </DialogDescription>
          <p>Tab and Enter to inspect · Escape to close</p>
          {!readOnly && (
            <p>
              A to add · Delete to remove · Ctrl or ⌘ with Z to undo, Shift + Z
              to redo, D to duplicate, C and V to copy and paste
              {onSave ? ' and S to save' : ''}.
            </p>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!readOnly && deleting.length > 0}
        onOpenChange={(next) => {
          if (!next) confirm([]);
        }}
      >
        <DialogContent>
          <DialogTitle>Remove selection?</DialogTitle>
          <DialogDescription>
            Connected routes will be removed.{' '}
            {affected.size > 0 &&
              'Review references in ' + [...affected].join(', ')}
          </DialogDescription>
          <Button variant="outline" onClick={() => confirm([])}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              dispatch({ kind: 'delete', ids: deleting });
              confirm([]);
            }}
          >
            Confirm removal
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
