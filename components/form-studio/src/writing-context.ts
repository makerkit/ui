'use client';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useSyncExternalStore,
} from 'react';

import type { StudioState } from './store';
import type { WritingSession } from './writing-session';

export const WritingContext = createContext<WritingSession | null>(null);

export function useWriting() {
  const session = useContext(WritingContext);

  if (!session) {
    throw Error('Writing blocks need a writing surface.');
  }

  return session;
}

/** Read one value from the store and render only when that value changes, so a
 * keystroke in one question leaves the other ninety-nine alone. */
export function useStoreValue<T>(read: (state: StudioState) => T): T {
  const { store } = useWriting();

  const last = useRef<{ state: StudioState; text: string; value: T }>(
    undefined,
  );

  const get = useCallback(() => {
    const state = store.get();

    if (last.current?.state === state) {
      return last.current.value;
    }

    const value = read(state);
    const text = JSON.stringify(value) ?? '';

    last.current =
      last.current?.text === text
        ? { ...last.current, state }
        : { state, text, value };

    return last.current.value;
  }, [store, read]);

  return useSyncExternalStore(store.subscribe, get, get);
}

/** Collapse, pending text and other state the session keeps to itself. */
export function useSessionRevision() {
  const session = useWriting();

  return useSyncExternalStore(
    session.subscribe,
    session.revision,
    session.revision,
  );
}
