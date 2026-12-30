import { lazy, Suspense, useSyncExternalStore } from 'react';

import type { RichTextEditorProps, ComposerProps, SurfaceProps } from './types';
const Runtime = lazy(() => import('./runtime'));

const subscribe = () => () => {};

function Lazy(props: SurfaceProps) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const fallback = (
    <div
      data-slot={props.onSubmit ? 'composer' : 'rich-text-editor'}
      aria-busy
      aria-label={
        props.label ??
        props.placeholder ??
        props.translate?.('Editor') ??
        'Editor'
      }
      style={{ minHeight: props.minHeight ?? (props.onSubmit ? 88 : 128) }}
      className={
        'border-input bg-muted/20 rounded-lg border ' + (props.className ?? '')
      }
    />
  );

  return ready ? (
    <Suspense fallback={fallback}>
      <Runtime
        key={JSON.stringify([props.scopeKey, props.resetKey])}
        {...props}
      />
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
