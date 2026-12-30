import { useId, type ReactNode } from 'react';

import { editable } from './model';
import type { Appearance, Control } from './types';
export type Base = Appearance & Control;
export type Controlled<V> = { value: V; onChange: (next: V) => void };
export type Clearable<V> =
  | ({ clearable?: false } & Controlled<V>)
  | ({ clearable: true } & Controlled<V | null>);
/** An empty translation must never clear a validation failure. */
export function translateError(
  field: Pick<Appearance, 'translate'>,
  problem?: string,
) {
  return problem ? field.translate?.(problem) || problem : undefined;
}

export function useControl(p: Base, localError?: string) {
  const generated = useId();
  const id = p.id ?? generated;
  const message = localError || p.error;

  const describedBy = [p.description && id + '-help', message && id + '-error']
    .filter(Boolean)
    .join(' ');

  const attrs = {
    id,
    'aria-label': p.label,
    'aria-required': p.required,
    'aria-invalid': message ? true : undefined,
    'aria-describedby': describedBy || undefined,
    autoFocus: !!p.autoFocus,
    disabled: !!p.disabled,
  };

  function wrap(
    content: ReactNode,
    values?: ReadonlyArray<string | number | boolean>,
  ) {
    if (p.hidden) {
      return null;
    }

    return (
      <div
        className="grid min-w-0 gap-1.5 text-sm"
        data-interactive=""
        data-no-drag=""
      >
        {content}
        {p.name &&
          editable(p) &&
          values?.map((value, i) => (
            <input key={i} type="hidden" name={p.name} value={String(value)} />
          ))}
        {p.description && (
          <div id={id + '-help'} className="text-muted-foreground text-xs">
            {p.description}
          </div>
        )}
        {message && (
          <div
            id={id + '-error'}
            role="alert"
            className="text-destructive text-xs"
          >
            {message}
          </div>
        )}
      </div>
    );
  }

  return { attrs, wrap, describedBy, message };
}
