import { useEffect, useRef, useState, type RefObject } from "react";
import type { SurfaceProps } from "./types";
import type { useDraft } from "./draft";
import type { FileHandle } from "./files";
import { composerValue, fromText } from "./model";

export function useSubmit(
  p: SurfaceProps,
  draft: ReturnType<typeof useDraft>,
  files: RefObject<FileHandle | null>,
  blocked: boolean,
) {
  const [pending, busy] = useState(false);
  const [status, report] = useState<"failed" | "unknown">();
  const lock = useRef<AbortController | null>(null);
  const attempt = useRef<{ revision: number; files: string; id: string } | null>(null);
  useEffect(() => () => lock.current?.abort(), []);
  async function submit() {
    if (blocked || lock.current || !p.onSubmit || status === "unknown") return;
    const controller = new AbortController();
    lock.current = controller;
    busy(true);
    report(undefined);
    const revision = draft.revision.current;
    const tray = files.current;
    try {
      const refs = (await tray?.prepare()) ?? [];
      if (controller.signal.aborted) return;
      const signature = JSON.stringify(refs);
      if (attempt.current?.revision !== revision || attempt.current.files !== signature)
        attempt.current = { revision, files: signature, id: crypto.randomUUID() };
      const result = await p.onSubmit(composerValue(draft.doc, refs, p), {
        requestId: attempt.current.id,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (result === "unknown") {
        report("unknown");
        return;
      }
      tray?.confirm();
      if (draft.revision.current === revision) draft.replace(fromText(""));
      attempt.current = null;
    } catch {
      if (!controller.signal.aborted) report("failed");
    } finally {
      lock.current = null;
      if (!controller.signal.aborted) busy(false);
    }
  }
  return { pending, status, submit, disabled: blocked || pending || status === "unknown" };
}
