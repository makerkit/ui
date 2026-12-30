'use client';
import { useEffect, useRef, useLayoutEffect } from 'react';

import type { SaveRequest, SaveResult, Save, BuilderProps } from './builder';
import {
  advance,
  applyCommand,
  StepCreationError,
  type Command,
} from './model';
import { fresh } from './workflow-inspector';
import { useWorkflowState, type Submitted } from './workflow-state';

export function useWorkflowActions(props: BuilderProps) {
  const sessionState = useWorkflowState(props);

  const {
    value,
    registry,
    scopeKey,
    onSelectionChange,
    onSave,
    autosaveMs,
    t,
    w,
    root,
    setActive,
    folded,
    fold,
    acknowledge,
    returnTo,
    origin,
    setOrigin,
    ids,
    panel,
    open,
    afterRemoval,
    queueFocus,
    announce,
    pending,
    busy,
    writing,
    markWriting,
    restored,
    awaitingReceipt,
    setReceipt,
    uncertain,
    hold,
    setSaved,
    revision,
    recordRevision,
    publish,
    failure,
    fail,
    setStack,
    inspector,
    lastEdit,
    recordEdit,
    live,
    readOnly,
    invalid,
    dirty,
    unchanged,
    current,
  } = sessionState;

  function focusTarget(id?: string) {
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
      '[data-slot="workflow-toolbar"] button:not(:disabled)',
    );

    return (
      match ?? (el?.isConnected && el.getClientRects().length ? el : fallback)
    );
  }

  function removalFocus() {
    const target = afterRemoval.current;
    queueFocus(null);

    if (!target) {
      return true;
    }
    // Respect a user who already moved to another control during dismissal.
    if (root.current?.contains(document.activeElement)) {
      return false;
    }

    return focusTarget(target.id) ?? true;
  }

  function close() {
    if (
      panel === 'palette' &&
      returnTo.current?.isConnected &&
      returnTo.current.closest('[data-wire], [data-slot="workflow-toolbar"]')
    ) {
      const el = returnTo.current;
      open(origin.current);
      setOrigin(undefined);
      requestAnimationFrame(() => el.focus({ preventScroll: true }));
      return;
    }

    if (panel === 'palette' && origin.current === 'inspect' && ids.length) {
      open('inspect');
      setOrigin(undefined);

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
              '[data-slot="workflow-step-name"]',
            ));

        target?.focus({ preventScroll: true });
      });

      return;
    }

    const id = ids[0];

    const opener =
      panel !== 'inspect' &&
      returnTo.current?.closest('[data-slot="workflow-toolbar"]');

    choose([]);

    requestAnimationFrame(() =>
      focusTarget(opener ? undefined : id)?.focus({ preventScroll: true }),
    );
  }

  function choose(next: Array<string>, show = true) {
    setActive(next);
    onSelectionChange?.(next);

    if (show) {
      open(next.length ? 'inspect' : undefined);
    }
  }

  function dispatch(cmd: Command | 'undo' | 'redo', group?: string) {
    if (readOnly || !live.current) {
      return;
    }

    try {
      const time = Date.now();

      const next = advance(
        time - lastEdit.current < 750 ? current : { ...current, group: '' },
        typeof cmd === 'string'
          ? cmd
          : applyCommand(value, registry, cmd, props.creationPolicy),
        group ? ids.join(',') + group : undefined,
      );

      if (next === current) {
        return;
      }

      recordEdit(time);

      if (
        folded.length &&
        (typeof cmd === 'string' || !['move', 'edit'].includes(cmd.kind))
      ) {
        fold([]);
      }

      setStack(next);
      props.onChange?.(next.present);
      announce(typeof cmd === 'string' ? cmd : '');

      if (
        typeof cmd === 'string' ||
        cmd.kind === 'delete' ||
        cmd.kind === 'replace'
      ) {
        choose([]);

        if (typeof cmd !== 'string' && cmd.kind === 'delete') {
          const removed = new Set(cmd.ids);
          const deleted = w.nodes.findIndex((node) => removed.has(node.id));

          const neighbor =
            next.present.definition.nodes[Math.max(0, deleted - 1)];

          queueFocus({ id: neighbor?.id });
        }
      }

      if (typeof cmd !== 'string' && cmd.kind === 'duplicate') {
        choose(
          next.present.definition.nodes.slice(w.nodes.length).map((n) => n.id),
        );
      }

      return true;
    } catch (error) {
      announce(
        error instanceof StepCreationError
          ? t(error.message)
          : t('Change unavailable. Check the selected ports and routes.'),
      );
    }
  }

  async function submit(
    submitted: Submitted,
    send: () => Promise<SaveResult | { status: 'not-saved' }>,
  ) {
    if (
      writing.current ||
      !live.current ||
      (awaitingReceipt.current && awaitingReceipt.current !== submitted)
    ) {
      return;
    }

    markWriting(true);
    busy(true);

    try {
      if (!awaitingReceipt.current && props.onPendingWrite) {
        try {
          props.onPendingWrite(
            structuredClone(submitted.intent),
            submitted.intent.requestId,
          );
        } catch {
          fail(t('Could not record this request. Nothing was sent.'));
          return;
        }
      }

      const result = await send();

      if (!live.current) {
        return;
      }

      if (result.status !== 'unknown') {
        props.onPendingWrite?.(null, submitted.intent.requestId);
      }

      // A timer scheduled before this response can fire before React commits.
      setReceipt(result.status === 'unknown' ? submitted : undefined);

      hold(awaitingReceipt.current);

      if (result.status !== 'saved') {
        fail(
          result.status === 'not-saved'
            ? t('No write occurred. Review your draft before saving again.')
            : result.message || t('Check the saved revision before retrying.'),
        );

        return;
      }

      fail('');
      // The host may already have loaded a newer revision during navigation.
      if (
        submitted === restored &&
        revision.current !== submitted.intent.expectedRevision &&
        revision.current !== result.revision
      ) {
        return;
      }

      recordRevision(result.revision);
      setSaved(submitted.base);
      acknowledge(true);

      if (submitted.intent.operation === 'publish') {
        const { draft } = submitted.intent;

        publish({
          ...draft,
          definition: { ...draft.definition, revision: result.revision },
        });
      }
    } catch {
      if (live.current) {
        setReceipt(submitted);
        hold(submitted);
        fail(t('Save outcome unknown. Refresh the revision before retrying.'));
      }
    } finally {
      markWriting(false);

      if (live.current) {
        busy(false);
      }
    }
  }

  function write(save: Save, release = false) {
    if (
      pending ||
      uncertain ||
      readOnly ||
      (release && (invalid || unchanged))
    ) {
      return;
    }

    const request: SaveRequest = {
      draft: structuredClone(value),
      scopeKey,
      expectedRevision: revision.current,
      requestId: fresh(),
    };

    return submit(
      {
        base: value,
        intent: { ...request, operation: release ? 'publish' : 'save' },
      },
      () => save(structuredClone(request)),
    );
  }

  const autosave = useRef(write);

  useLayoutEffect(() => {
    autosave.current = write;
  });

  useEffect(() => {
    if (
      !autosaveMs ||
      !onSave ||
      !dirty ||
      pending ||
      uncertain ||
      failure ||
      readOnly
    ) {
      return;
    }

    const timer = setTimeout(() => void autosave.current(onSave), autosaveMs);
    return () => clearTimeout(timer);
  }, [autosaveMs, onSave, dirty, pending, uncertain, failure, readOnly, value]);

  return {
    ...sessionState,
    removalFocus,
    close,
    choose,
    dispatch,
    submit,
    write,
  };
}
