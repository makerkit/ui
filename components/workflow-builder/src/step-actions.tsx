'use client';
import type { KeyboardEvent } from 'react';

import type { BuilderProps } from './builder';
import type { Registration } from './controls';
import {
  portList,
  stepCreationProblem,
  createStep,
  type Step,
  type Point,
} from './model';
import { useWorkflowActions } from './workflow-actions';
import type { Insert } from './workflow-inspector';
import { fresh } from './workflow-inspector';

export function useStepActions(props: BuilderProps) {
  const sessionState = useWorkflowActions(props);

  const {
    value,
    disabled,
    onSave,
    t,
    w,
    specs,
    flow,
    root,
    frame,
    setShowAll,
    rememberFocus,
    setOrigin,
    ids,
    panel,
    open,
    at,
    place,
    recent,
    remember,
    confirm,
    announce,
    clipboard,
    copySteps,
    readOnly,
    index,
    close,
    choose,
    dispatch,
    write,
  } = sessionState;

  function palette(insert: Insert = {}) {
    setOrigin(panel);

    if (document.activeElement instanceof HTMLElement) {
      rememberFocus(document.activeElement);
    }

    setShowAll(false);
    place(insert);
    open('palette');
  }

  function after(id: string) {
    const node = index.nodes.get(id);

    if (!node) {
      return;
    }

    const outputs = portList(specs.resolve(node), node).outputs;

    if (outputs.length !== 1) {
      choose([id]);
      announce('Choose the route where you want to add a step');
      return;
    }

    const route = index.outgoing.get(id)?.[0];

    if (route && w.mode === 'automation') {
      palette({ edge: route.id });
    } else {
      palette({ source: id, output: outputs[0]!.id });
    }
  }

  function reason(spec: Registration, where = at) {
    if (spec.unavailable) {
      return spec.unavailable;
    }

    if (
      spec.kind === 'trigger' &&
      w.nodes.some((n) => specs.resolve(n)?.kind === 'trigger')
    ) {
      return 'A trigger already exists';
    }

    const ports = portList(spec, createStep(spec, 'preview'));

    if ((where.edge || where.source) && ports.inputs.length !== 1) {
      return 'Requires one input';
    }

    if (where.edge && ports.outputs.length !== 1) {
      return 'Requires one output';
    }

    return stepCreationProblem(
      w,
      {
        operation: where.edge ? 'insert' : 'add',
        steps: [spec],
        ...where,
      },
      props.creationPolicy,
    );
  }

  function duplicateReason(steps: Array<Step>) {
    const reason = stepCreationProblem(
      w,
      { operation: 'duplicate', steps },
      props.creationPolicy,
    );

    return reason ? t(reason) : undefined;
  }

  function add(type: string, point?: Point) {
    const spec = specs.forNew(type);

    if (
      !spec ||
      readOnly ||
      (w.mode === 'machine') !== (spec.kind === 'state')
    ) {
      return;
    }

    const problem = reason(spec, point ? {} : at);

    if (problem) {
      announce(t(problem));
      return;
    }

    const node = createStep(spec, fresh());

    if (at.edge && !point) {
      if (!dispatch({ kind: 'insert', node, edge: at.edge, newId: fresh() })) {
        return;
      }
    } else {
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
      ) {
        position.y += 144;
      }

      const input = portList(spec, node).inputs[0];

      if (
        !dispatch({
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
        })
      ) {
        return;
      }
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
    ) {
      return;
    }

    if (readOnly) {
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    const op = e.key.toLowerCase();

    if (mod && op === 'z') {
      dispatch(e.shiftKey ? 'redo' : 'undo');
    } else if (mod && op === 's' && onSave) {
      void write(onSave);
    } else if (mod && op === 'd' && ids.length) {
      dispatch({ kind: 'duplicate', ids, fresh });
    } else if (mod && op === 'c' && ids.length) {
      copySteps({ ids, from: value });
    } else if (mod && op === 'v' && clipboard.current) {
      dispatch({ kind: 'duplicate', ...clipboard.current, fresh });
    } else if (!mod && op === 'a') {
      palette();
    } else if (['Delete', 'Backspace'].includes(e.key) && ids.length) {
      confirm(ids);
    } else {
      return;
    }

    e.preventDefault();
  }

  return {
    ...sessionState,
    palette,
    after,
    reason,
    duplicateReason,
    add,
    arrange,
    key,
  };
}
