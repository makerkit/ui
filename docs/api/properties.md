# @kit/properties

Generated with pnpm api-report.

```ts
export * from './model';
export type { EditorContext, WriteContext, SaveResult, Save, Failure, Editing, Translate, } from './types';
export { PropertyValue, type PropertyValueProps } from './value';
export { MoneyInput, DateTimeInput, type MoneyInputProps, type DateTimeInputProps, } from './inputs';
export * from './choices';
export { PropertyEditor, type PropertyEditorProps } from './editor';
export * from './layout';
export { EditableProperty, type EditablePropertyProps, type InlinePropertyActions, } from './editable';
export * from './form';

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
export type Money = Pick<AmountProps, 'formatDisplay' | 'normalizeDraft' | 'renderControl' | 'onKeyDown' | 'onFocus' | 'onBlur'> & {
    currency: string;
    units?: 'major' | 'minor';
};
export type Bounds = {
    min?: number;
    max?: number;
    integer?: boolean;
};
export type DateField = ({
    type: 'date';
} | {
    type: 'dateTime';
    zone: string;
}) & {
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
    matchOption?: (option: PropertyOption, query: string, matches: boolean) => boolean | undefined;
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
export type Kind = {
    type: 'text' | 'multiline' | 'email' | 'url' | 'phone';
    minLength?: number;
    maxLength?: number;
    allowed?: ReadonlyArray<string>;
} | (Bounds & ({
    type: 'number' | 'percentage';
} | ({
    type: 'currency';
} & Money))) | {
    type: 'boolean';
    yes?: string;
    no?: string;
} | DateField | ({
    type: 'status' | 'select';
} & Choices) | ({
    type: 'tags' | 'multiSelect';
} & Multiple);
export type ValueOf<F> = F extends {
    type: 'number' | 'percentage' | 'currency';
} ? number : F extends {
    type: 'boolean';
} ? boolean : F extends {
    type: 'tags' | 'multiSelect';
} ? Array<string> : string;
type Extensions<V> = {
    validate?: (value: V) => string | undefined | Promise<string | undefined>;
    renderValue?: (value: V) => ReactNode;
    renderEditor?: (input: EditorContext<V>) => ReactNode;
    equals?: (before: V, after: V) => boolean;
};
type Compatible<V, F = Kind> = F extends Kind ? [NonNullable<V>] extends [ValueOf<F>] ? F : never : never;
type Custom<V> = {
    type: 'custom';
    renderEditor: (input: EditorContext<V>) => ReactNode;
};
export type PropertyDefinition<V> = Appearance & Extensions<V> & ((Compatible<V> & (null extends V ? {
    clearable?: boolean;
} : {
    clearable?: false;
})) | Custom<V>);
export type Properties<T extends object> = {
    [K in keyof T]?: PropertyDefinition<T[K]>;
};
export declare function defineProperties<T extends object>(): <F extends Properties<T>>(fields: F & Record<Exclude<keyof F, keyof T>, never>) => F & Record<Exclude<keyof F, keyof T>, never>;
export type WithValue<V> = Appearance & Extensions<V> & {
    value: V;
};
export type BuiltIn<F = Kind> = F extends Kind ? F & ((WithValue<ValueOf<F>> & {
    clearable?: false;
}) | (WithValue<ValueOf<F> | null> & {
    clearable: true;
})) : never;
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
export type SaveResult<V, K extends string = string> = void | {
    ok: true;
    value?: V;
    version?: string | number;
} | Failure<K>;
export type Save<P, V = P, K extends string = string> = (value: P, context: WriteContext) => SaveResult<V, K> | Promise<SaveResult<V, K>>;
export type Translate = (label: string, count?: number) => string;
export type Editing = {
    /** Runs after nested editors consume their keys. Prevent default to replace a shortcut. */
    onEditKeyDown?: (event: KeyboardEvent<HTMLDivElement>, actions: {
        save: () => void;
        cancel: () => void;
    }) => void;
    translate?: Translate;
    scopeKey?: string;
    version?: string | number | undefined;
    onReload?: () => void | Promise<void>;
    /** Check this exact uncertain write and refresh the record before returning 'resolved'. */
    onReconcile?: (request: Readonly<WriteContext>) => 'resolved' | 'unknown' | Promise<'resolved' | 'unknown'>;
    onPendingChange?: (pending: boolean) => void;
    labels?: Partial<Record<'edit' | 'save' | 'cancel' | 'saving' | 'reset' | 'reload' | 'review' | 'confirm' | 'back' | 'retry' | 'conflict' | 'unknown' | 'failed', string>>;
};
export type RuntimeField = Appearance & Extensions<unknown> & (Kind | {
    type: 'custom';
}) & {
    clearable?: boolean;
};
type Settings<K, F = Kind> = F extends Kind ? K extends F['type'] ? Omit<F, 'type'> : never : never;
export type InputValue<K, C> = ValueOf<{
    type: K;
}> | (C extends true ? null : never);
export type BuiltInProps<K extends Kind['type'], C extends boolean> = {
    type: K;
    clearable?: C;
} & Settings<NoInfer<K>> & WithValue<InputValue<NoInfer<K>, NoInfer<C>>>;
export {};

import type { Kind, Policy, Properties, RuntimeField, Translate } from './types';
export * from './money';
export * from './dates';
export { defineProperties } from './types';
export type { Properties, PropertyDefinition, PropertyOption, Kind, Policy, } from './types';
export declare function editable(field: Policy, creating?: boolean): boolean;
export declare function empty(value: unknown): boolean;
export declare function equalValue(type: Kind['type'] | 'custom', a: unknown, b: unknown): boolean;
export declare function entries<T extends object>(fields: Properties<T>): [keyof T & string, RuntimeField][];
export declare function propertyPatch<T extends object>(fields: Properties<T>, before: T, ...[after, creating]: [after: T, creating?: boolean]): Partial<T>;
export declare function webLink(value: string): string | undefined;
export declare function validateProperty(field: (Kind | {
    type: 'custom';
}) & Policy, value: unknown, original?: unknown): string | undefined;
export declare function formatProperty(field: (Kind | {
    type: 'custom';
}) & {
    locale?: string;
    hidden?: boolean;
    translate?: Translate;
}, value: unknown): string | null;

import type { Money } from './types';
export { currencyDigits, fromMinorUnits, toMinorUnits, } from '@kit/money-input/model';
export declare function parseMoney(text: string, { currency, units }: Money): number | null;
export declare function currencyOptions(locale?: string, currencies?: ReadonlyArray<string>, preferred?: ReadonlyArray<string>): {
    value: string;
    label: string;
    description: string;
}[];

export declare function isDay(day: string): boolean;
export declare function isInstant(value: string): boolean;
export declare function wallTime(value: string, zone: string): string;
export declare function parseWallTime(text: string, zone: string): string | null;

import type { ReactNode } from 'react';
import type { Kind, PropertyOption, ValueOf, Translate } from './types';
export declare function OptionLabel({ option, chip, translate: t, }: {
    option: PropertyOption | undefined;
    chip?: boolean;
    translate?: Translate | undefined;
}): import("react").JSX.Element;
type Display<F = Kind> = F extends Kind ? F & {
    value: ValueOf<F> | null | undefined;
    renderValue?: (value: ValueOf<F>) => ReactNode;
} : never;
export type PropertyValueProps<V> = {
    locale?: string;
    translate?: Translate;
    hidden?: boolean;
    placeholder?: ReactNode;
} & (Display | {
    type: 'custom';
    value: V;
    renderValue: (value: V) => ReactNode;
});
export declare function PropertyValue<V>(props: PropertyValueProps<V>): import("react").JSX.Element;
type DisplayProps = (Kind | {
    type: 'custom';
}) & {
    value: unknown;
    hidden?: boolean;
    locale?: string;
    translate?: Translate;
    placeholder?: ReactNode;
    renderValue?: (value: unknown) => ReactNode;
};
export declare function DisplayValue(props: DisplayProps): import("react").JSX.Element | null;
export {};

import { type ReactNode } from 'react';
import type { Appearance, Control } from './types';
export type Base = Appearance & Control;
export type Controlled<V> = {
    value: V;
    onChange: (next: V) => void;
};
export type Clearable<V> = ({
    clearable?: false;
} & Controlled<V>) | ({
    clearable: true;
} & Controlled<V | null>);
/** An empty translation must never clear a validation failure. */
export declare function translateError(field: Pick<Appearance, 'translate'>, problem?: string): string | undefined;
export declare function useControl(p: Base, localError?: string): {
    attrs: {
        id: string;
        'aria-label': string;
        'aria-required': boolean | undefined;
        'aria-invalid': boolean | undefined;
        'aria-describedby': string | undefined;
        autoFocus: boolean;
        disabled: boolean;
    };
    wrap: (content: ReactNode, values?: ReadonlyArray<string | number | boolean>) => import("react").JSX.Element | null;
    describedBy: string;
    message: string | undefined;
};

import { type Base, type Clearable } from './control';
import type { Bounds, DateField, Money } from './types';
type Numeric = Bounds & {
    type: 'number' | 'percentage';
};
export type MoneyInputProps = Base & Bounds & Money & Clearable<number>;
export type DateTimeInputProps = Base & DateField & Clearable<string>;
export declare function MoneyInput(props: MoneyInputProps): import("react").JSX.Element | null;
export declare function DateTimeInput(props: DateTimeInputProps): import("react").JSX.Element;
type DraftProps = Base & ((Numeric & Clearable<number>) | (DateField & Clearable<string>));
export declare function DraftInput(p: DraftProps): import("react").JSX.Element | null;
export {};

import { type Base, type Clearable, type Controlled } from './control';
import type { Choices, Multiple } from './types';
export type StatusPickerProps = Base & Choices & Clearable<string>;
export declare function StatusPicker(p: StatusPickerProps): import("react").JSX.Element | null;
export type TagPickerProps = Base & Multiple & Controlled<Array<string>>;
export type CurrencySelectProps = Base & Pick<Multiple, 'pickerTriggerRender' | 'matchOption' | 'renderOption'> & Clearable<string> & {
    currencies?: ReadonlyArray<string>;
    preferred?: ReadonlyArray<string>;
};
export declare function CurrencySelect(p: CurrencySelectProps): import("react").JSX.Element;
export declare function TagPicker(p: TagPickerProps): import("react").JSX.Element;

import { type Controlled } from './control';
import type { Control, FieldProps, RuntimeField } from './types';
type Bind<P> = P extends {
    value: infer V;
} ? P & Controlled<V> : never;
export type PropertyEditorProps<V> = Control & Bind<FieldProps<V>>;
import type { BuiltInProps, InputValue, Kind } from './types';
export declare function PropertyEditor<K extends Kind['type'], C extends boolean = false>(props: BuiltInProps<K, C> & Control & Controlled<InputValue<NoInfer<K>, NoInfer<C>>>): React.ReactElement | null;
export declare function PropertyEditor<V>(props: Extract<PropertyEditorProps<V>, {
    type: 'custom';
}>): React.ReactElement | null;
type EditorProps = RuntimeField & Control & Controlled<unknown>;
export declare function Editor(p: EditorProps): import("react").JSX.Element | null;
export {};

import { type ReactNode } from 'react';
import type { Translate } from './types';
export declare function PropertyList({ children, density, layout, labelWidth, dividers, className, }: {
    children: ReactNode;
    density?: 'compact' | 'comfortable';
    layout?: 'horizontal' | 'stacked' | 'responsive';
    labelWidth?: string;
    dividers?: boolean;
    className?: string;
}): import("react").JSX.Element;
export declare function PropertyGroup({ title, children, description, icon, actions, collapsible, expanded, defaultExpanded, onExpandedChange, }: {
    title: string;
    children: ReactNode;
    description?: ReactNode;
    icon?: ReactNode;
    actions?: ReactNode;
    collapsible?: boolean;
    expanded?: boolean;
    defaultExpanded?: boolean;
    onExpandedChange?: (open: boolean) => void;
}): import("react").JSX.Element;
export type PropertyProps = {
    translate?: Translate;
    label: string;
    icon?: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    placeholder?: ReactNode;
    actions?: ReactNode;
    copy?: string;
    readOnly?: boolean;
    disabled?: boolean;
};
export declare function Property({ label, icon, description, children, placeholder, actions, copy, translate: t, disabled, readOnly, }: PropertyProps): import("react").JSX.Element;

import { type ComponentProps, type ReactNode, type KeyboardEvent } from 'react';
import { Button } from '@kit/ui/button';
import type { FieldProps, Save, Editing } from './types';
type Writer<P> = P extends {
    value: infer T;
} ? P & {
    onSave: Save<T>;
    commit?: P extends {
        type: 'select' | 'status' | 'boolean';
    } ? 'immediate' | 'explicit' : 'explicit';
} : never;
export type InlinePropertyActions = {
    pending: boolean;
    dirty: boolean;
    canSave: boolean;
    save: () => void;
    cancel: () => void;
};
type Options = Editing & {
    triggerRender?: ComponentProps<typeof Button>['render'];
    triggerContent?: ReactNode;
    /** Replaces ordinary edit actions. Recovery remains available independently. */
    renderActions?: (actions: InlinePropertyActions, defaults: ReactNode) => ReactNode;
    presentation?: 'inline' | 'popover';
    actions?: ReactNode;
};
export type EditablePropertyProps<V> = Writer<FieldProps<V>> & Options;
import type { BuiltInProps, InputValue, Kind } from './types';
export declare function EditableProperty<K extends Kind['type'], C extends boolean = false>(props: BuiltInProps<K, C> & Options & {
    onSave: Save<InputValue<NoInfer<K>, NoInfer<C>>>;
    commit?: K extends 'status' | 'select' | 'boolean' ? 'immediate' | 'explicit' : 'explicit';
}): React.ReactElement | null;
export declare function EditableProperty<V>(props: Extract<EditablePropertyProps<V>, {
    type: 'custom';
}>): React.ReactElement | null;
export declare function editKeys(event: KeyboardEvent<HTMLDivElement>, save: () => void, { cancel, handler, }: {
    cancel: () => void;
    handler?: Editing['onEditKeyDown'] | undefined;
}): void;
export {};

import { type ReactNode } from 'react';
import type { Editing, Properties, Save, Failure, PropertyOption } from './types';
export { type PropertyChange, type ChangesProps, PropertyChanges, } from './changes';
import { type ChangesProps } from './changes';
export type PropertyActions = {
    canReload?: boolean;
    pending: boolean;
    dirty: boolean;
    reviewing: boolean;
    blocked: boolean;
    save: () => void;
    reset: () => void;
    cancel: () => void;
    reload: () => void;
    back: () => void;
};
export type PropertyPresentation<T extends object> = {
    [K in keyof T]?: {
        locale?: string;
        placeholder?: string;
        description?: ReactNode;
        currency?: NonNullable<T[K]> extends number ? string : never;
        options?: NonNullable<T[K]> extends string | ReadonlyArray<string> ? ReadonlyArray<PropertyOption> : never;
    };
};
export type PropertyDraft<T extends object> = {
    readonly [K in keyof T]?: Readonly<T[K]>;
};
export type PropertyFormField<T extends object> = {
    [K in keyof T & string]-?: {
        key: K;
        /** Last parsed value. Check error before using it in a calculation. */
        value: Readonly<T[K]>;
        /** Explicitly replace just this editor's draft. Absent while locked or pending. */
        setValue?: (value: T[K]) => void;
        label: string;
        editable: boolean;
        required: boolean;
        error: string | undefined;
        element: ReactNode;
        control: ReactNode;
    };
}[keyof T & string];
export type PropertyFormProps<T extends object> = Editing & {
    className?: string;
    /** Derive formatting and choices from visible draft fields, preserving access and identity. */
    derivePresentation?: (draft: PropertyDraft<NoInfer<T>>) => PropertyPresentation<NoInfer<T>>;
    fields: Properties<NoInfer<T>>;
    value: T;
    creating?: boolean;
    review?: boolean;
    reviewEquals?: ChangesProps<T>['reviewEquals'];
    renderChange?: ChangesProps<T>['renderChange'];
    /** Arrange visible, bound editors inside the existing fieldset. */
    renderFields?: (fields: ReadonlyArray<PropertyFormField<NoInfer<T>>>, defaults: ReactNode) => ReactNode;
    onCancel?: () => void;
    validate?: (draft: T) => Failure<keyof T & string> | undefined | Promise<Failure<keyof T & string> | undefined>;
    onSave: Save<Partial<T>, T, keyof T & string>;
    renderActions?: (actions: PropertyActions) => ReactNode;
    renderReview?: (changes: ReactNode, actions: PropertyActions) => ReactNode;
};
export declare function PropertyForm<T extends object>(p: PropertyFormProps<T>): import("react").JSX.Element;

import type { ReactNode } from 'react';
import type { Properties, RuntimeField, Translate } from './types';
export type PropertyChange<T extends object> = {
    key: keyof T & string;
    label: string;
    previous: ReactNode;
    next: ReactNode;
};
export type ChangesProps<T extends object> = {
    /** Replace the comparison within each visible row, after filtering and equality checks. */
    renderChange?: ((change: PropertyChange<NoInfer<T>>, defaults: ReactNode) => ReactNode) | undefined;
    fields: Properties<NoInfer<T>>;
    beforeFields?: Properties<NoInfer<T>>;
    before: T;
    after: T;
    /** Review only. Return undefined to use the default semantic comparison. */
    reviewEquals?: ((change: {
        key: keyof NoInfer<T> & string;
        before: unknown;
        after: unknown;
        beforeField: Readonly<RuntimeField>;
        field: Readonly<RuntimeField>;
    }) => boolean | undefined) | undefined;
    emptyLabel?: ReactNode;
    translate?: Translate | undefined;
};
export declare function PropertyChanges<T extends object>({ fields, beforeFields, before, after, reviewEquals, renderChange, translate: t, emptyLabel, }: ChangesProps<T>): import("react").JSX.Element;
```
