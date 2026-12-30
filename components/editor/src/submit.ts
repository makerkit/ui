import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import type { useDraft } from './draft';
import type { FileHandle } from './files';
import { composerValue, fromText } from './model';
import type { SurfaceProps } from './types';

export function useSubmit(
  p: SurfaceProps,
  draft: ReturnType<typeof useDraft>,
  {
    files,
    fileKeys,
    blocked,
  }: {
    files: RefObject<FileHandle | null>;
    fileKeys: string;
    blocked: boolean;
  },
) {
  const [pending, busy] = useState(false);
  const [status, report] = useState<'failed' | 'unknown'>();
  const lock = useRef<AbortController | null>(null);

  const attempt = useRef<{
    revision: number;
    files: string;
    id: string;
  } | null>(null);

  // A host confirmation can retain a submit callback after the editor changed.
  // Bind it to the reviewed draft and resolve capabilities from the committed view.
  const revision = draft.revision.current;
  const disabled = blocked || pending || status === 'unknown';
  const view = { p, fileKeys, disabled };
  const live = useRef<typeof view | null>(null);

  useLayoutEffect(() => {
    live.current = view;
  });

  useLayoutEffect(
    () => () => {
      live.current = null;
      lock.current?.abort();
    },
    [],
  );

  async function submit() {
    const current = live.current;

    if (
      disabled ||
      !current?.p.onSubmit ||
      current.disabled ||
      lock.current ||
      revision !== draft.revision.current ||
      fileKeys !== current.fileKeys
    ) {
      return;
    }

    const controller = new AbortController();
    lock.current = controller;
    busy(true);
    report(undefined);
    const tray = files.current;

    try {
      const refs = (await tray?.prepare()) ?? [];

      if (
        controller.signal.aborted ||
        !live.current?.p.onSubmit ||
        live.current.p.disabled ||
        live.current.p.readOnly ||
        live.current.p.error ||
        live.current.fileKeys !== fileKeys
      ) {
        return;
      }

      const signature = JSON.stringify(refs);

      if (
        attempt.current?.revision !== revision ||
        attempt.current.files !== signature
      ) {
        attempt.current = {
          revision,
          files: signature,
          id: crypto.randomUUID(),
        };
      }

      const result = await current.p.onSubmit(
        composerValue(draft.doc, refs, current.p),
        {
          requestId: attempt.current.id,
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) {
        return;
      }

      if (result === 'unknown') {
        report('unknown');
        return;
      }

      tray?.confirm();

      if (draft.revision.current === revision) {
        draft.replace(fromText(''));
      }

      attempt.current = null;
    } catch {
      if (!controller.signal.aborted) {
        report('failed');
      }
    } finally {
      lock.current = null;

      if (!controller.signal.aborted) {
        busy(false);
      }
    }
  }

  return {
    pending,
    status,
    submit,
    disabled,
  };
}
