import { useEffect, useMemo, useState } from 'react';

import type { Source } from './model';

export function useSelection<T>(props: Source<T>, ids: Array<string>) {
  const { getId, resolve, options, initialItems } = props;
  const [picked, remember] = useState<Array<T>>([]);
  const [attempt, retry] = useState(0);

  const [response, set] = useState<{
    key: string;
    loader: typeof resolve;
    items: ReadonlyArray<T>;
    failed: boolean;
  }>();

  const available = useMemo(() => {
    const index = new Map<string, T>();

    for (const item of options ?? []) {
      index.set(getId(item), item);
    }

    return index;
  }, [options, getId]);

  const records = new Map<string, T>();

  for (const item of picked) {
    records.set(getId(item), item);
  }

  for (const item of initialItems ?? []) {
    records.set(getId(item), item);
  }

  for (const id of ids) {
    if (available.has(id)) {
      records.set(id, available.get(id)!);
    }
  }

  const missing = ids.filter((id) => !records.has(id));
  const key = JSON.stringify([attempt, missing]);

  useEffect(() => {
    const [, missing] = JSON.parse(key) as [number, Array<string>];

    if (!resolve || !missing.length) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return resolve(missing, signal);
      })
      .then(
        (items) => {
          if (!signal.aborted) {
            set({ key, loader: resolve, items, failed: false });
          }
        },
        () => {
          if (!signal.aborted) {
            set({ key, loader: resolve, items: [], failed: true });
          }
        },
      );

    return () => controller.abort();
  }, [key, resolve]);

  const current =
    response?.key === key && response.loader === resolve ? response : undefined;

  const requested = new Set(missing);

  for (const item of current?.items ?? []) {
    if (requested.has(getId(item))) {
      records.set(getId(item), item);
    }
  }
  // Retain only picked records still in the selection. Authoritative local
  // options and resolver responses must not become permanent snapshots.
  const selectionKey = JSON.stringify(ids);

  const [last, select] = useState(selectionKey);

  if (last !== selectionKey) {
    select(selectionKey);
    remember(picked.filter((item) => ids.includes(getId(item))));
  }

  return {
    records,
    loading: !!resolve && !current,
    failed: !!current?.failed,
    retry: () => retry((n) => n + 1),
    pick: (item: T) => {
      if (available.has(getId(item))) {
        return;
      }

      remember((previous) => [
        ...previous.filter(
          (old) => ids.includes(getId(old)) && getId(old) !== getId(item),
        ),
        item,
      ]);
    },
  };
}
