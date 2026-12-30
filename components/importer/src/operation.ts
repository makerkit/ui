'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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
  {
    active,
    pollMs,
    initialRequest = '',
    onPendingRequest,
  }: {
    active: (run: T) => boolean;
    pollMs: number;
    initialRequest?: string | undefined;
    onPendingRequest?: ((id: string | null) => void) | undefined;
  },
) {
  const t = useLabels();

  const [run, setRun] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [unknown, setUnknown] = useState(initialRequest);

  const pollingRequest = useRef(false);
  const submitted = useRef(initialRequest);
  const pending = useRef<AbortController | null>(null);

  useLayoutEffect(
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
    {
      write = false,
      silent = false,
    }: { write?: boolean | undefined; silent?: boolean | undefined } = {},
  ) {
    if (pending.current) {
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    pollingRequest.current = silent;

    if (!silent) {
      setBusy(true);
    }

    setError('');
    let sent = '';

    try {
      const id = adapter.requestId();

      if (!id) {
        throw Error('Missing request ID');
      }

      if (write) {
        onPendingRequest?.(id);
        submitted.current = id;
        sent = id;
      }

      const result = await task({ requestId: id, signal: controller.signal });

      if (!controller.signal.aborted) {
        // Allow the next phase (e.g. an exact mapping) to start immediately.
        pending.current = null;
        setBusy(false);
        accept(result);

        if (write) {
          onPendingRequest?.(null);
          submitted.current = '';
        }
      }
    } catch {
      if (!controller.signal.aborted) {
        if (sent) {
          setUnknown(sent);
        }

        setError(
          sent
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
    if (unknown || submitted.current) {
      return;
    }

    if (pollingRequest.current && pending.current) {
      cancel();
    }

    void perform(
      task,
      (result) => {
        if (result.ok) {
          setRun(result.value);
        } else {
          if (result.reason === 'stale-preview') {
            onStale?.();
          }

          setError(result.message);
        }
      },
      { write: true },
    );
  }

  function recover() {
    if (!adapter.lookup || !unknown) {
      return;
    }

    void perform(
      ({ signal }) => adapter.lookup!(unknown, signal),
      (result) => {
        onPendingRequest?.(null);
        submitted.current = '';

        if (result) {
          setRun(result);
        }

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
    if (!run || !adapter.status || unknown) {
      return;
    }

    void perform(
      ({ signal }) => adapter.status!(run.id, signal),
      (next) => {
        if (next.id === run.id) {
          setRun(next);
        }
      },
      { write: false, silent },
    );
  }

  const latestRefresh = useRef(refresh);

  useLayoutEffect(() => {
    latestRefresh.current = refresh;
  });

  const subscribe = adapter.subscribe;

  useEffect(() => {
    if (!run || !adapter.status || !subscribe || busy || unknown) {
      return;
    }
    // A cache/SSE notification invalidates a read. Never trust an event payload as a receipt.
    let live = true;

    const unsubscribe = subscribe(run.id, () => {
      if (!live) {
        return;
      }

      if (pollingRequest.current && pending.current) {
        cancel();
      }

      latestRefresh.current(true);
    });

    return () => {
      live = false;
      unsubscribe();
    };
  }, [run, subscribe, adapter.status, busy, unknown]);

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
    if (!polling) {
      return;
    }

    const timer = setInterval(() => latestRefresh.current(true), pollMs);
    return () => clearInterval(timer);
  }, [polling, run, pollMs, adapter.status]);

  return {
    run,
    busy,
    error,
    unknown,
    hasPendingRequest: () => !!submitted.current,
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
