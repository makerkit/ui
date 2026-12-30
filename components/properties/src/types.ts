import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';

import type { MoneyInputProps as AmountProps } from '@kit/money-input';
import type { PopoverTrigger } from '@kit/ui/popover';
import type { SelectTrigger } from '@kit/ui/select';

export interface PropertyOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  group?: string;
  icon?: ReactNode;
  color?: 'gray' | 'blue' | 'green' | 'amber' | 'red' | 'purple';
}
export interface Policy {
  hidden?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  fixedAfterCreate?: boolean;
  locked?: boolean;
  required?: boolean;
}
export interface Appearance extends Policy {
  translate?: Translate;
  label: string;
  description?: ReactNode;
  icon?: ReactNode;
  placeholder?: string;
  locale?: string;
}
export interface Control {
  id?: string;
  name?: string;
  autoFocus?: boolean;
  error?: string | undefined;
  onDraftError?: (message: string | undefined) => void;
}
export interface EditorContext<V> extends Appearance, Control {
  value: V;
  onChange: (next: V) => void;
  id: string;
  describedBy?: string;
}
export type Money = Pick<
  AmountProps,
  | 'formatDisplay'
  | 'normalizeDraft'
  | 'renderControl'
  | 'onKeyDown'
  | 'onFocus'
  | 'onBlur'
> & { currency: string; units?: 'major' | 'minor' };
export type Bounds = { min?: number; max?: number; integer?: boolean };
export type DateField = (
  | { type: 'date' }
  | { type: 'dateTime'; zone: string }
) & {
  min?: string;
  max?: string;
  calendarTriggerRender?: ComponentProps<typeof PopoverTrigger>['render'];
};
type ChoiceOptions = {
  options: ReadonlyArray<PropertyOption>;
  renderOption?: (option: PropertyOption) => ReactNode;
};
export type Choices = ChoiceOptions & {
  selectTriggerRender?: ComponentProps<typeof SelectTrigger>['render'];
};
export interface Multiple extends ChoiceOptions {
  pickerTriggerRender?: ComponentProps<typeof PopoverTrigger>['render'];
  matchOption?: (
    option: PropertyOption,
    query: string,
    matches: boolean,
  ) => boolean | undefined;
  /** False hides Create. A reason disables it and describes what must change. */
  canCreate?: (context: {
    query: string;
    items: ReadonlyArray<PropertyOption>;
    selected: ReadonlyArray<string>;
  }) => boolean | string | undefined;
  maxSelections?: number;
  limit?: number;
  loading?: boolean;
  loadError?: string;
  onCreate?: (name: string) => Promise<PropertyOption>;
}
export type Kind =
  | {
      type: 'text' | 'multiline' | 'email' | 'url' | 'phone';
      minLength?: number;
      maxLength?: number;
      allowed?: ReadonlyArray<string>;
    }
  | (Bounds &
      ({ type: 'number' | 'percentage' } | ({ type: 'currency' } & Money)))
  | { type: 'boolean'; yes?: string; no?: string }
  | DateField
  | ({ type: 'status' | 'select' } & Choices)
  | ({ type: 'tags' | 'multiSelect' } & Multiple);
export type ValueOf<F> = F extends {
  type: 'number' | 'percentage' | 'currency';
}
  ? number
  : F extends { type: 'boolean' }
    ? boolean
    : F extends { type: 'tags' | 'multiSelect' }
      ? Array<string>
      : string;
type Extensions<V> = {
  validate?: (value: V) => string | undefined | Promise<string | undefined>;
  renderValue?: (value: V) => ReactNode;
  renderEditor?: (input: EditorContext<V>) => ReactNode;
  equals?: (before: V, after: V) => boolean;
};

type Compatible<V, F = Kind> = F extends Kind
  ? [NonNullable<V>] extends [ValueOf<F>]
    ? F
    : never
  : never;

type Custom<V> = {
  type: 'custom';
  renderEditor: (input: EditorContext<V>) => ReactNode;
};
export type PropertyDefinition<V> = Appearance &
  Extensions<V> &
  (
    | (Compatible<V> &
        (null extends V ? { clearable?: boolean } : { clearable?: false }))
    | Custom<V>
  );
export type Properties<T extends object> = {
  [K in keyof T]?: PropertyDefinition<T[K]>;
};
export function defineProperties<T extends object>() {
  return <F extends Properties<T>>(
    fields: F & Record<Exclude<keyof F, keyof T>, never>,
  ) => fields;
}
export type WithValue<V> = Appearance & Extensions<V> & { value: V };
export type BuiltIn<F = Kind> = F extends Kind
  ? F &
      (
        | (WithValue<ValueOf<F>> & { clearable?: false })
        | (WithValue<ValueOf<F> | null> & { clearable: true })
      )
  : never;
export type FieldProps<V> = BuiltIn | (WithValue<V> & Custom<V>);
export type WriteContext = {
  version: string | number | undefined;
  requestId: string;
};
export type Failure<K extends string = string> = {
  ok: false;
  reason?: 'invalid' | 'denied' | 'conflict' | 'unknown' | 'failed';
  message?: string;
  fields?: Partial<Record<K, string>>;
};
export type SaveResult<V, K extends string = string> =
  | void
  | { ok: true; value?: V; version?: string | number }
  | Failure<K>;
export type Save<P, V = P, K extends string = string> = (
  value: P,
  context: WriteContext,
) => SaveResult<V, K> | Promise<SaveResult<V, K>>;
export type Translate = (label: string, count?: number) => string;
export type Editing = {
  /** Runs after nested editors consume their keys. Prevent default to replace a shortcut. */
  onEditKeyDown?: (
    event: KeyboardEvent<HTMLDivElement>,
    actions: { save: () => void; cancel: () => void },
  ) => void;
  translate?: Translate;
  scopeKey?: string;
  version?: string | number | undefined;
  onReload?: () => void | Promise<void>;
  /** Check this exact uncertain write and refresh the record before returning 'resolved'. */
  onReconcile?: (
    request: Readonly<WriteContext>,
  ) => 'resolved' | 'unknown' | Promise<'resolved' | 'unknown'>;
  onPendingChange?: (pending: boolean) => void;
  labels?: Partial<
    Record<
      | 'edit'
      | 'save'
      | 'cancel'
      | 'saving'
      | 'reset'
      | 'reload'
      | 'review'
      | 'confirm'
      | 'back'
      | 'retry'
      | 'conflict'
      | 'unknown'
      | 'failed',
      string
    >
  >;
};
// Record iteration erases the key/value correlation at one internal boundary.
export type RuntimeField = Appearance &
  Extensions<unknown> &
  (Kind | { type: 'custom' }) & { clearable?: boolean };
type Settings<K, F = Kind> = F extends Kind
  ? K extends F['type']
    ? Omit<F, 'type'>
    : never
  : never;
export type InputValue<K, C> =
  | ValueOf<{ type: K }>
  | (C extends true ? null : never);
export type BuiltInProps<K extends Kind['type'], C extends boolean> = {
  type: K;
  clearable?: C;
} & Settings<NoInfer<K>> &
  WithValue<InputValue<NoInfer<K>, NoInfer<C>>>;
