'use client';
import { useState, useLayoutEffect, useRef } from 'react';

import { mergeNotices, type Notice, type Page } from './model';

export interface RequestContext {
  scopeKey: string;
  requestId: string;
  signal: AbortSignal;
}
export type WriteResult = 'confirmed' | 'rejected' | 'unknown';
export type WriteState = 'pending' | 'failed' | 'uncertain';
// A refresh can explicitly attest that this exact write is reflected on the server.
export type Refresh = (request: RequestContext) => Promise<void | 'confirmed'>;
export type Writer<T> = {
  write: (value: T, request: RequestContext) => Promise<WriteResult>;
  refresh: Refresh;
};
interface Attempt {
  identity: string;
  state: WriteState;
  requestId: string;
}

// The app owns the cache. Only keep transient attempts and never restore an old snapshot.
export function useNotificationWrites(scopeKey: string) {
  const [scope, setScope] = useState({ scopeKey });
  const live = useRef<typeof scope | null>(null);
  const [attempts, set] = useState(() => new Map<string, Attempt>());
  const latest = useRef(attempts);
  const running = useRef(new Map<string, AbortController>());

  if (scope.scopeKey !== scopeKey) {
    setScope({ scopeKey });
    set(new Map());
  }

  useLayoutEffect(() => {
    const active = running.current;
    live.current = scope;
    latest.current = new Map();

    return () => {
      live.current = null;

      for (const controller of active.values()) {
        controller.abort();
      }

      active.clear();
    };
  }, [scope]);

  function clear(key: string) {
    if (live.current !== scope) {
      return;
    }

    const copy = new Map(latest.current);
    copy.delete(key);
    latest.current = copy;
    set(copy);
  }

  async function run<T>(
    key: string,
    value: T,
    ...[writer, identity = key]: [writer: Writer<T>, identity?: string]
  ) {
    if (live.current !== scope || running.current.has(key)) {
      return false;
    }

    const previous = latest.current.get(key);

    const requestId =
      previous &&
      (previous.identity === identity || previous.state === 'uncertain')
        ? previous.requestId
        : crypto.randomUUID();

    const controller = new AbortController();
    const request = { scopeKey, requestId, signal: controller.signal };
    running.current.set(key, controller);

    const update = (state: WriteState) => {
      latest.current = new Map(latest.current).set(key, {
        requestId,
        state,
        identity:
          previous?.state === 'uncertain' ? previous.identity : identity,
      });

      set(latest.current);
    };

    update('pending');

    try {
      if (previous?.state !== 'uncertain') {
        let result: WriteResult;

        try {
          result = await writer.write(value, request);
        } catch {
          result = 'unknown';
        }

        if (request.signal.aborted) {
          return false;
        }

        if (result === 'confirmed') {
          clear(key);
          return true;
        }

        if (result === 'rejected') {
          update('failed');
          return false;
        }
      }
      // A lost acknowledgement may have committed. Retry reconciliation before another write.
      try {
        const outcome = await writer.refresh(request);

        if (request.signal.aborted) {
          return false;
        }

        if (outcome === 'confirmed') {
          clear(key);
          // A refresh can attest only to the original command. A changed
          // draft still needs an explicit submission with its own request ID.
          return (
            previous?.state !== 'uncertain' || previous.identity === identity
          );
        }

        update('failed');
      } catch {
        if (!request.signal.aborted) {
          update('uncertain');
        }
      }

      return false;
    } finally {
      if (!request.signal.aborted) {
        running.current.delete(key);
      }
    }
  }

  return { run, clear, state: (key: string) => attempts.get(key)?.state };
}
export interface Pagination<T> {
  cursor: string | null;
  /** Change when replacing the query or invalidating its pages. */
  revision: string | number;
  load: (cursor: string, request: RequestContext) => Promise<Page<T>>;
  onPage: (page: Page<T>, cursor: string) => void;
  infinite?: boolean;
}
export interface CenterOptions<T extends Notice> {
  scopeKey: string;
  items: ReadonlyArray<T>;
  read?: Writer<T>;
  pagination?: Pagination<T>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onActivate?: (item: T) => void;
  readOnActivate?: boolean;
  /** Override readOnActivate per item. External receipts belong to another workflow. */
  readPolicy?: (item: T) => 'manual' | 'onActivate' | 'external' | undefined;
}

function receiptPolicy<T extends Notice>(options: CenterOptions<T>, item: T) {
  return (
    options.readPolicy?.(item) ??
    (options.readOnActivate ? 'onActivate' : 'manual')
  );
}

function canMarkRead<T extends Notice>(options: CenterOptions<T>, item: T) {
  return (
    !!options.read &&
    item.readAt === null &&
    receiptPolicy(options, item) !== 'external'
  );
}

export function useNotificationCenter<T extends Notice>(
  options: CenterOptions<T>,
) {
  const { items, scopeKey, pagination } = options;
  const writes = useNotificationWrites(scopeKey);

  const [session, reset] = useState({
    scopeKey,
    token: {},
    open: false,
    selectedId: '',
  });

  if (session.scopeKey !== scopeKey) {
    reset({ scopeKey, token: {}, open: false, selectedId: '' });
  }

  const cursor = pagination?.cursor;
  const pageKey = JSON.stringify([scopeKey, pagination?.revision, cursor]);
  const controller = useRef<AbortController | null>(null);
  const completed = useRef(new Set<string>());

  useLayoutEffect(() => {
    completed.current.clear();
  }, [scopeKey, pagination?.revision]);

  const [page, setPage] = useState<{
    key: string;
    status: 'loading' | 'failed' | 'done';
  }>();

  if (page && page.key !== pageKey) {
    setPage(undefined);
  }

  useLayoutEffect(() => {
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [pageKey]);

  const visible = mergeNotices(items);
  // Resolve deferred actions against the last committed view. An old handler
  // must not operate on a replacement recipient, even after switching back.
  const view = { token: session.token, visible, options, pageKey };
  const live = useRef<typeof view | null>(null);

  useLayoutEffect(() => {
    live.current = view;

    return () => {
      live.current = null;
    };
  });

  useLayoutEffect(() => {
    for (const item of visible) {
      const status = writes.state(item.id);

      if (item.readAt !== null && status && status !== 'pending') {
        writes.clear(item.id);
      }
    }
  });

  const current = page?.key === pageKey ? page.status : undefined;

  async function loadMore() {
    if (
      live.current?.token !== session.token ||
      live.current.pageKey !== pageKey ||
      !pagination ||
      cursor == null ||
      controller.current ||
      current === 'done'
    ) {
      return;
    }

    if (completed.current.has(cursor)) {
      return;
    }

    const task = new AbortController();
    controller.current = task;
    setPage({ key: pageKey, status: 'loading' });

    try {
      const next = await pagination.load(cursor, {
        scopeKey,
        signal: task.signal,
        requestId: crypto.randomUUID(),
      });

      if (task.signal.aborted) {
        return;
      }

      if (
        next.nextCursor === cursor ||
        (next.nextCursor !== null && completed.current.has(next.nextCursor))
      ) {
        throw Error('Repeated cursor');
      }

      pagination.onPage(next, cursor);
      completed.current.add(cursor);
      setPage({ key: pageKey, status: 'done' });
    } catch {
      if (!task.signal.aborted) {
        setPage({ key: pageKey, status: 'failed' });
      }
    } finally {
      if (!task.signal.aborted) {
        controller.current = null;
      }
    }
  }

  function resolve(item: T) {
    const current = live.current;

    if (current?.token !== session.token) {
      return;
    }

    const row = current.visible.find((row) => row.id === item.id);

    if (row) {
      return { row, options: current.options };
    }
  }

  function markRead(item: T) {
    const latest = resolve(item);

    if (latest?.options.read && canMarkRead(latest.options, latest.row)) {
      void writes.run(item.id, latest.row, latest.options.read);
    }
  }

  function activate(item: T) {
    const latest = resolve(item);

    if (!latest) {
      return;
    }

    reset((prev) => ({ ...prev, selectedId: item.id }));
    latest.options.onActivate?.(latest.row);

    if (receiptPolicy(latest.options, latest.row) === 'onActivate') {
      markRead(latest.row);
    }
  }

  return {
    items: visible,
    selected: visible.find((row) => row.id === session.selectedId),
    open: options.open ?? session.open,
    setOpen: (open: boolean) => {
      if (live.current?.token !== session.token) {
        return;
      }

      reset((prev) => ({ ...prev, open }));
      live.current.options.onOpenChange?.(open);
    },
    activate,
    canMarkRead: (item: T) => canMarkRead(options, item),
    markRead,
    readState: (item: T) =>
      item.readAt === null ? writes.state(item.id) : undefined,
    loadMore,
    loadingMore: current === 'loading',
    pageFailed: current === 'failed',
  };
}
