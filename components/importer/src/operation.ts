'use client';
import { useEffect, useRef, useState } from 'react';

import { useLabels } from './controls';
import type { Context, Result } from './model';

interface Transport<T> {
  requestId: () => string;
  lookup?: (id: string, signal: AbortSignal) => Promise<T | null>;
  status?: (id: string, signal: AbortSignal) => Promise<T>;
  subscribe?: (id: string, invalidate: () => void) => () => void;
}
export function useOperation<T extends { id: string }>(
  adapter: Transport<T>,
  initial: T | undefined,
  active: (run: T) => boolean,
  pollMs: number,
) {
  const t = useLabels();
  const [run, setRun] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [unknown, setUnknown] = useState('');
  const pollingRequest = useRef(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [],
  );
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }
  async function perform<V>(
    task: (context: Context) => Promise<V>,
    accept: (v: V) => void,
    write = false,
    silent = false,
  ) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    pollingRequest.current = silent;
    if (!silent) setBusy(true);
    setError('');
    let id = '';
    try {
      id = adapter.requestId();
      if (!id) throw Error('Missing request ID');
      const result = await task({ requestId: id, signal: controller.signal });
      if (!controller.signal.aborted) {
        // Allow the next phase (e.g. an exact mapping) to start immediately.
        pending.current = null;
        setBusy(false);
        accept(result);
      }
    } catch {
      if (!controller.signal.aborted) {
        if (write && id) setUnknown(id);
        setError(
          write
            ? t(
                'Outcome unknown. Check the original request before trying again.',
              )
            : t(
                'Could not complete this check. Review the input or refresh access and try again.',
              ),
        );
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  function submit(
    task: (context: Context) => Promise<Result<T>>,
    onStale?: () => void,
  ) {
    if (unknown) return;
    if (pollingRequest.current && pending.current) cancel();
    void perform(
      task,
      (result) => {
        if (result.ok) setRun(result.value);
        else {
          if (result.reason === 'stale-preview') onStale?.();
          setError(result.message);
        }
      },
      true,
    );
  }
  function recover() {
    if (!adapter.lookup || !unknown) return;
    void perform(
      ({ signal }) => adapter.lookup!(unknown, signal),
      (result) => {
        if (result) setRun(result);
        setUnknown('');
        setError(
          result
            ? ''
            : t('The application confirmed no write. You can try again.'),
        );
      },
    );
  }
  function refresh(silent = false) {
    if (!run || !adapter.status || unknown) return;
    void perform(
      ({ signal }) => adapter.status!(run.id, signal),
      (next) => {
        if (next.id === run.id) setRun(next);
      },
      false,
      silent,
    );
  }
  useEffect(() => {
    if (!run || !adapter.status || !adapter.subscribe || busy || unknown)
      return;
    // A cache/SSE notification invalidates a read. Never trust an event payload as a receipt.
    let live = true;
    const unsubscribe = adapter.subscribe(run.id, () => {
      if (!live) return;
      if (pollingRequest.current && pending.current) cancel();
      refresh(true);
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [run, adapter.subscribe, adapter.status, busy, unknown]);
  const polling = !!(
    run &&
    active(run) &&
    adapter.status &&
    !unknown &&
    !busy &&
    !error &&
    pollMs > 0
  );
  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => refresh(true), pollMs);
    return () => clearInterval(timer);
  }, [polling, run, pollMs, adapter.status]);
  return {
    run,
    busy,
    error,
    unknown,
    perform,
    submit,
    refresh,
    recover,
    cancel,
    reset() {
      cancel();
      setRun(undefined);
      setError('');
    },
  };
}
