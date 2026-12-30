'use client';
import { Plus, ChevronRight, ChevronDown, Ellipsis } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import type { BuilderProps } from './builder';
export type Insert = { edge?: string; source?: string; output?: string };
type Dispatch = (cmd: import('./model').Command, group?: string) => void;
import { Choice, StepIcon, type Registry } from './controls';
import {
  transitionRules,
  type TransitionPolicy,
  indexSteps,
  checkConnection,
  moveEarlier,
  portList,
  variableResolver,
  type Issue,
  type Draft,
  type Step,
  type Link,
  type Field,
} from './model';

export const fresh = () => crypto.randomUUID();

type Inspector = {
  draft: Draft;
  id: string;
  registry: Registry;
  issues: Array<Issue>;
  context: Array<Field>;
  permissions?: Array<string> | undefined;
  transitionPolicy?: TransitionPolicy | undefined;
  duplicateDisabledReason?: string | undefined;
  translate?: BuilderProps['translate'];
  dispatch: Dispatch;
  add: (at: Insert) => void;
  remove: (ids: Array<string>) => void;
  inspect?: (id: string) => void;
  folded?: Array<string>;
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
  transitionPolicy,
  translate = (label) => label,
  inspect,
  folded,
  toggleRoute,
  remove,
  node,
  edge,
}: Inspector & { node: Step; edge?: Link }) {
  const w = draft.definition;

  const specs = indexSteps(registry);
  const ports = (step: Step) => portList(specs.resolve(step), step);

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

  const check = checkConnection(
    w,
    registry,
    edge?.id,
    transitionPolicy,
    permissions,
  );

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
  ) {
    return null;
  }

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
    if (edge) {
      dispatch({ kind: 'reconnect', edge: { ...edge, ...patch } }, group);
    }
  }

  const rules =
    machine && edge
      ? transitionRules(edge, transitionPolicy, permissions)
      : undefined;

  const actions = rules
    ? [...rules.permissions]
    : [{ id: 'update', label: 'update' }];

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
                  aria-label={translate(
                    folded?.includes(e.id)
                      ? 'Expand route to {step}'
                      : 'Collapse route to {step}',
                  ).replace('{step}', () => target)}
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
                  title={translate('Insert before {step}').replace(
                    '{step}',
                    () => target,
                  )}
                  aria-label={translate('Insert before {step}').replace(
                    '{step}',
                    () => target,
                  )}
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
            {translate('Label')}
            <Input
              readOnly={readOnly}
              value={edge.label ?? ''}
              onChange={(e) => edit({ label: e.target.value }, 'label')}
            />
          </label>
          {machine && (
            <>
              <Choice
                label={translate('Permission')}
                value={edge.permission ?? ''}
                options={actions}
                disabled={readOnly || !actions.length}
                onChange={(permission) => edit({ permission })}
              />
              {rules?.guards ? (
                <Choice
                  label={translate('Guard reference')}
                  value={edge.guard ?? ''}
                  options={[
                    ...(rules.requireGuard
                      ? []
                      : [{ id: '', label: translate('No guard') }]),
                    ...rules.guards,
                  ]}
                  disabled={readOnly || (!rules.guards.length && !edge.guard)}
                  onChange={(guard) => edit({ guard })}
                />
              ) : (
                <label>
                  {translate('Guard reference')}
                  <Input
                    readOnly={readOnly}
                    value={edge.guard ?? ''}
                    onChange={(e) => edit({ guard: e.target.value }, 'guard')}
                  />
                </label>
              )}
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
              label={translate('Outcome')}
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
              {translate('Open route')} · {available[0].label}
            </span>
          )}
          {targets.length > 0 && (
            <Choice
              label={translate(edge ? 'Reconnect to' : 'Connect to')}
              value={edge ? JSON.stringify([edge.target, edge.input]) : ''}
              options={targets}
              onChange={(id) => {
                const next = targets.find((t) => t.id === id)!.connection;

                if (edge) {
                  edit(next);
                } else {
                  dispatch({ kind: 'connect', edge: { ...next, id: fresh() } });
                }
              }}
            />
          )}
          {edge && !machine && (
            <Button
              type="button"
              variant="outline"
              onClick={() => add({ edge: edge.id })}
            >
              {translate('Insert step')}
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
  const t = props.translate ?? ((label: string) => label);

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

  const spec = node && indexSteps(registry).resolve(node);

  const supported = node && spec?.accepts?.(node.config) !== false;
  const Editor = supported ? spec?.Inspector : undefined;
  // A remote picker may call its old onChange after navigation or another edit.
  const session = useMemo(
    () => ({ draft, id, readOnly, spec }),
    [draft, id, readOnly, spec],
  );

  const activeSession = useRef<object | null>(null);

  useLayoutEffect(() => {
    activeSession.current = session;

    return () => {
      activeSession.current = null;
    };
  }, [session]);

  function change(patch: Partial<Step>, group?: string) {
    if (node && !readOnly && activeSession.current === session) {
      dispatch({ kind: 'edit', node: { ...node, ...patch } }, group);
    }
  }

  return (
    <div data-slot="workflow-inspector" className="grid min-w-0 gap-4 text-sm">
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
              <span className="text-muted-foreground text-xs capitalize">
                {spec?.kind ?? 'Unknown step'}
              </span>
              <Input
                data-slot="workflow-step-name"
                aria-label={t('Step name')}
                className="hover:border-input h-7 border-transparent bg-transparent px-0 text-base font-semibold shadow-none focus-visible:px-1"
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
                      aria-label={t('Step actions')}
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
                      {t('Reset configuration')}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    disabled={!!props.duplicateDisabledReason}
                    title={props.duplicateDisabledReason}
                    onClick={() =>
                      dispatch({ kind: 'duplicate', ids: [id], fresh })
                    }
                  >
                    {t('Duplicate')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive justify-start"
                    onClick={() => remove([id])}
                  >
                    {t('Remove step')}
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
                {t('Initial state')}
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={!!node.final}
                  onChange={(e) => change({ final: e.target.checked })}
                />{' '}
                {t('Final state')}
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
              {t('Move earlier')}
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
          {t('Disconnect')}
        </Button>
      )}
    </div>
  );
}
