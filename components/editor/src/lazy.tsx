import { lazy, Suspense, useEffect, useState } from "react";
import type { RichTextEditorProps, ComposerProps, SurfaceProps } from "./types";
const Runtime = lazy(() => import("./runtime"));
function Lazy(props: SurfaceProps) {
  const [ready, set] = useState(false);
  useEffect(() => set(true), []);
  const fallback = (
    <div
      aria-busy
      aria-label={props.label ?? props.placeholder ?? "Editor"}
      style={{ minHeight: props.minHeight ?? (props.onSubmit ? 88 : 128) }}
      className="rounded-lg border border-input bg-muted/20"
    />
  );
  return ready ? (
    <Suspense fallback={fallback}>
      <Runtime key={JSON.stringify([props.scopeKey, props.resetKey])} {...props} />
    </Suspense>
  ) : (
    fallback
  );
}
export function RichTextEditor(props: RichTextEditorProps) {
  return <Lazy {...props} />;
}
export function Composer(props: ComposerProps) {
  return <Lazy {...props} />;
}
