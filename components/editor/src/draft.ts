import { CLEAR_HISTORY_COMMAND, type LexicalEditor } from 'lexical';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
} from 'react';

import {
  inspectDocument,
  validateDocument,
  type EditorDocument,
} from './model';
import type { SurfaceProps } from './types';

export function useDraft(
  editor: LexicalEditor,
  p: SurfaceProps & { initial: EditorDocument },
) {
  const [doc, set] = useState(p.initial);
  const [invalid, fail] = useState(false);
  const [remote, conflict] = useState<EditorDocument>();
  const initial = useMemo(() => JSON.stringify(p.initial), [p.initial]);
  const base = useRef(initial);
  const current = useRef(initial);
  const incoming = useRef(initial);
  const dirty = useRef(false);
  const revision = useRef(0);
  const latest = useRef(p);

  useLayoutEffect(() => {
    latest.current = p;
  });

  function mark(flag: boolean) {
    if (dirty.current === flag) {
      return;
    }

    dirty.current = flag;
    latest.current.onDirtyChange?.(flag);
  }

  const replace = useCallback(
    (next: EditorDocument) => {
      try {
        validateDocument(next, latest.current);
        const state = editor.parseEditorState(next.state);
        base.current = current.current = JSON.stringify(next);
        revision.current++;
        editor.setEditorState(state, { tag: 'external' });
        editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
        mark(false);
        set(next);
        fail(false);
        conflict(undefined);
        latest.current.onChange?.(next);
      } catch {
        fail(true);
      }
    },
    [editor],
  );

  useEffect(
    () =>
      editor.registerUpdateListener(
        ({ dirtyElements, dirtyLeaves, editorState, tags }) => {
          if (
            tags.has('external') ||
            (!dirtyElements.size && !dirtyLeaves.size)
          ) {
            return;
          }

          const next: EditorDocument = {
            version: 1,
            state: editorState.toJSON(),
          };

          const json = JSON.stringify(next);

          if (json === current.current) {
            return;
          }

          current.current = json;
          revision.current++;
          mark(json !== base.current);

          try {
            validateDocument(next, latest.current);
          } catch {
            fail(true);
            return;
          }

          fail(false);
          set(next);
          latest.current.onChange?.(next);
        },
      ),
    [editor],
  );

  useEffect(() => {
    if (!p.value) {
      return;
    }

    const key = JSON.stringify(p.value);

    if (key === incoming.current) {
      return;
    }

    incoming.current = key;

    if (key === current.current) {
      return;
    }

    if (dirty.current || editor.isComposing()) {
      conflict(p.value);
    } else {
      replace(p.value);
    }
  }, [p.value, editor, replace]);

  const info = useMemo(() => inspectDocument(doc, p), [doc, p]);

  return {
    doc,
    invalid,
    remote,
    keep: () => {
      conflict(undefined);
      latest.current.onChange?.(doc);
    },
    replace,
    revision,
    empty: info.empty,
    length: p.count?.(doc) ?? info.length,
  };
}
