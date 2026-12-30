import type { TableView } from './preferences';
export interface ViewStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  subscribe?: (key: string, refresh: () => void) => () => void;
}

export function createTableViewStore({
  key,
  defaults,
  storage,
}: {
  key?: string | undefined;
  storage?: ViewStorage | undefined;
  defaults: TableView | null;
}) {
  let snapshot: unknown = defaults;
  let loaded = false;
  const listeners = new Set<() => void>();
  const storageKey = key ? `kit.data-table.v1:${key}` : null;

  function read() {
    if (!storageKey) {
      return defaults;
    }

    try {
      const stored = (storage ?? window.localStorage).getItem(storageKey);

      if (!stored) {
        return defaults;
      }

      const data: unknown = JSON.parse(stored);

      if (!data || typeof data !== 'object') {
        return defaults;
      }

      const record = data as Record<string, unknown>;

      return record.version === 1 ? record.view : defaults;
    } catch {
      return defaults;
    }
  }

  function notify() {
    for (const listener of listeners) {
      listener();
    }
  }

  function getSnapshot() {
    if (!loaded) {
      snapshot = read();
      loaded = true;
    }

    return snapshot;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);

    if (!storageKey) {
      return () => {
        listeners.delete(listener);
      };
    }

    function onStorage(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) {
        return;
      }

      snapshot = read();
      notify();
    }

    if (storage) {
      const stop = storage.subscribe?.(storageKey, () => {
        snapshot = read();
        notify();
      });

      return () => {
        listeners.delete(listener);
        stop?.();
      };
    }

    window.addEventListener('storage', onStorage);

    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }

  function set(view: TableView) {
    loaded = true;
    snapshot = view;

    if (storageKey) {
      try {
        (storage ?? window.localStorage).setItem(
          storageKey,
          JSON.stringify({ version: 1, view }),
        );
      } catch {
        // Presentation remains usable when browser storage is unavailable.
      }
    }

    notify();
  }

  return { getServerSnapshot: () => defaults, getSnapshot, subscribe, set };
}
