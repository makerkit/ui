import { useForm, useStore } from '@tanstack/react-form';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { translateError } from './control';
import { editKeys } from './editable';
import { Editor } from './editor';
import {
  editable,
  entries,
  equalValue,
  propertyPatch,
  validateProperty,
} from './model';
import { useCanonical, useSession } from './session';
import type {
  Editing,
  Properties,
  Save,
  Failure,
  PropertyOption,
  Translate,
} from './types';
import { DisplayValue } from './value';
export {
  type PropertyChange,
  type ChangesProps,
  PropertyChanges,
} from './changes';
import { type ChangesProps, PropertyChanges } from './changes';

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
    options?: NonNullable<T[K]> extends string | ReadonlyArray<string>
      ? ReadonlyArray<PropertyOption>
      : never;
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
  derivePresentation?: (
    draft: PropertyDraft<NoInfer<T>>,
  ) => PropertyPresentation<NoInfer<T>>;
  fields: Properties<NoInfer<T>>;
  value: T;
  creating?: boolean;
  review?: boolean;
  reviewEquals?: ChangesProps<T>['reviewEquals'];
  renderChange?: ChangesProps<T>['renderChange'];
  /** Arrange visible, bound editors inside the existing fieldset. */
  renderFields?: (
    fields: ReadonlyArray<PropertyFormField<NoInfer<T>>>,
    defaults: ReactNode,
  ) => ReactNode;
  onCancel?: () => void;
  validate?: (
    draft: T,
  ) =>
    | Failure<keyof T & string>
    | undefined
    | Promise<Failure<keyof T & string> | undefined>;
  onSave: Save<Partial<T>, T, keyof T & string>;
  renderActions?: (actions: PropertyActions) => ReactNode;
  renderReview?: (changes: ReactNode, actions: PropertyActions) => ReactNode;
};

function present<T extends object>(
  p: PropertyFormProps<T>,
  draft: T,
): Properties<T> {
  if (!p.derivePresentation) {
    return p.fields;
  }

  const visible = entries<T>(p.fields);

  const values = Object.fromEntries(
    visible
      .filter(([key]) => Object.hasOwn(draft, key))
      .map(([key]) => {
        const value = draft[key];
        return [key, Array.isArray(value) ? Object.freeze([...value]) : value];
      }),
  );

  const presentation = p.derivePresentation(
    Object.freeze(values) as PropertyDraft<T>,
  );

  const result = { ...p.fields };

  for (const [key, field] of visible) {
    if (!Object.hasOwn(presentation, key)) {
      continue;
    }

    const overrides = presentation[key];

    if (!overrides) {
      continue;
    }
    // Never merge callbacks, policy, field type or storage units from a presentation.
    const next = { ...field };

    if (overrides.locale !== undefined) {
      next.locale = overrides.locale;
    }

    if (overrides.placeholder !== undefined) {
      next.placeholder = overrides.placeholder;
    }

    if (overrides.description !== undefined) {
      next.description = overrides.description;
    }

    if (next.type === 'currency' && overrides.currency !== undefined) {
      next.currency = overrides.currency;
    }

    if ('options' in next && overrides.options !== undefined) {
      next.options = overrides.options;
    }

    result[key] = next as Properties<T>[typeof key];
  }

  return result;
}

export function PropertyForm<T extends object>(p: PropertyFormProps<T>) {
  const policy = entries<T>(p.fields).map(([key, f]) => [
    key,
    editable(f, p.creating),
    f.type,
  ]);

  return <Group key={JSON.stringify([p.scopeKey, policy])} {...p} />;
}

function Group<T extends object>(p: PropertyFormProps<T>) {
  const source = entries<T>(p.fields);

  const equal = (a: T, b: T) =>
    source.every(
      ([key, f]) =>
        f.equals?.(a[key], b[key]) ?? equalValue(f.type, a[key], b[key]),
    );

  const { current, accept } = useCanonical(p.value, p.version, equal);
  const [baseFields, remember] = useState(() => present(p, current.value));

  const [initial] = useState<{ record: unknown }>(() => ({
    record: current.value,
  }));

  const form = useForm({ defaultValues: initial });
  const draft = useStore(form.store, (s) => s.values.record) as T;
  const derived = present(p, draft);
  const fields = entries<T>(derived);
  const allowed = fields.filter(([, f]) => editable(f, p.creating));
  const t: Translate = p.translate ?? ((label) => label);
  const [generation, remount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [reviewing, review] = useState(false);
  const [replacements, replace] = useState<Record<string, number>>({});
  const isCurrent = useCurrentView({});

  function reset(value: T) {
    // The session owns the accepted baseline. Replacing TanStack's defaults here
    // would cause useForm to restore the initial record on the next render.
    form.reset({ record: value }, { keepDefaultValues: true });
    setErrors({});
    review(false);
    remount((n) => n + 1);
  }

  function sanitize(failure: Failure) {
    if (
      failure.fields &&
      Object.keys(failure.fields).some(
        (name) => !allowed.some(([key]) => name === key),
      )
    ) {
      return {
        ok: false,
        reason: 'denied',
        message: t(
          'A field is no longer editable. Reload or contact your administrator.',
        ),
      } as const;
    }

    return failure;
  }

  const { attachRoot, ...session } = useSession<T>({
    ...p,
    ...current,
    draft,
    generation,
    reviewing,
    equal,
    accept: (next) => {
      remember(present(p, next.value));
      accept(next);
      reset(next.value);
    },
    validate: async (next) => {
      const issues: Record<string, string> = {};

      for (const [key, field] of allowed) {
        const problem = validateProperty(field, next[key], current.value[key]);

        const builtIn = translateError(
          { translate: field.translate ?? t },
          problem,
        );

        const message =
          errors[key] || builtIn || (await field.validate?.(next[key]));

        if (message) {
          issues[key] = message;
        }
      }

      if (Object.keys(issues).length) {
        return { ok: false, fields: issues };
      }

      const failure = await p.validate?.(next);
      return failure && sanitize(failure);
    },
    write: async (next, context) => {
      const result = await p.onSave(
        propertyPatch(p.fields, current.value, next, p.creating),
        context,
      );

      return result && !result.ok ? sanitize(result) : result;
    },
  });

  const { pending, labels, blocked, original } = session;

  const dirty =
    Object.keys(propertyPatch(p.fields, original, draft, p.creating)).length >
      0 || Object.values(errors).some(Boolean);
  // Follow live data until the first actual edit. Never reset a partial input or a failed write.
  const [incoming, sync] = useState<{ value: T }>();

  if (session.external && !dirty && !pending && !session.failure) {
    session.follow();
    remember(present(p, current.value));
    sync({ value: current.value });
    setErrors({});
    review(false);
    remount((n) => n + 1);
  }

  const applied = useRef<typeof incoming>(undefined);

  useLayoutEffect(() => {
    if (incoming && incoming !== applied.current) {
      applied.current = incoming;
      form.reset({ record: incoming.value }, { keepDefaultValues: true });
    }
  }, [incoming, form]);

  const showReview = reviewing && !session.failure && !blocked;

  const actions: PropertyActions = {
    canReload: session.canReload,
    pending,
    dirty,
    blocked,
    reviewing: showReview,
    save: () => {
      if (dirty && !blocked) {
        void session.save(
          draft,
          !showReview && (p.review || p.renderReview)
            ? () => review(true)
            : undefined,
        );
      }
    },
    back: () => {
      if (session.isCurrent()) {
        review(false);
      }
    },
    reset: () => {
      if (session.isCurrent() && !blocked) {
        session.reset();
        reset(original);
      }
    },
    cancel: () => {
      if (session.isCurrent()) {
        if (!blocked) {
          session.reset();
          reset(original);
        }

        p.onCancel?.();
      }
    },
    reload: () => void session.reload(),
  };

  const changes = (
    <PropertyChanges
      fields={derived}
      translate={t}
      beforeFields={baseFields}
      reviewEquals={p.reviewEquals}
      renderChange={p.renderChange}
      before={original}
      after={draft}
    />
  );

  function renderFields() {
    const rows = fields.map(([key, field]) => {
      const writable = editable(field, p.creating);
      const value = writable ? draft[key] : current.value[key];

      function setValue(next: T[typeof key]) {
        if (!writable || !isCurrent() || !session.edit()) {
          return;
        }

        review(false);

        form.setFieldValue('record', (previous: unknown) => ({
          ...(previous as T),
          [key]: next,
        }));

        setErrors((previous) => ({ ...previous, [key]: undefined }));
        // A preset may intentionally restore the last valid amount over rejected text.
        replace((previous) => ({
          ...previous,
          [key]: (previous[key] ?? 0) + 1,
        }));
      }

      const control = writable ? (
        <Editor
          {...field}
          key={replacements[key] ?? 0}
          translate={field.translate ?? t}
          fixedAfterCreate={false}
          value={draft[key]}
          error={session.failure?.fields?.[key]}
          onDraftError={(error) => {
            if (!session.edit()) {
              return;
            }

            review(false);
            setErrors((old) => ({ ...old, [key]: error }));
          }}
          onChange={(value) => {
            if (!session.edit()) {
              return;
            }

            review(false);
            form.setFieldValue('record', { ...draft, [key]: value });
          }}
        />
      ) : (
        <div className="text-muted-foreground text-sm">
          <DisplayValue
            {...field}
            translate={field.translate ?? t}
            value={current.value[key]}
          />
        </div>
      );

      const element = (
        <div
          key={key}
          data-slot="property-field"
          data-field={key}
          className="grid min-w-0 gap-1.5"
        >
          <div className="text-sm font-medium">
            {field.label}
            {field.required && <span aria-hidden> *</span>}
          </div>
          {control}
        </div>
      );

      // entries() keeps each field paired with its record key at runtime.
      return {
        key,
        value: Array.isArray(value) ? Object.freeze([...value]) : value,
        ...(writable && !pending && !blocked && { setValue }),
        label: field.label,
        editable: writable,
        required: !!field.required,
        error: errors[key] || session.failure?.fields?.[key],
        element,
        control,
      } as PropertyFormField<T>;
    });

    const defaults = rows.map((row) => row.element);
    const layout = p.renderFields?.(rows, defaults);
    return layout === undefined ? defaults : layout;
  }

  const submitLabel = () => {
    if (pending) {
      return labels.saving;
    }

    if (showReview) {
      return labels.confirm;
    }

    if (p.review || p.renderReview) {
      return labels.review;
    }

    return labels.save;
  };

  return (
    <div
      role="group"
      data-slot="property-form"
      ref={attachRoot}
      aria-busy={pending}
      className={'grid min-w-0 gap-4 ' + (p.className ?? '')}
      onKeyDown={(e) =>
        editKeys(e, actions.save, {
          cancel: showReview ? actions.back : actions.cancel,
          handler: p.onEditKeyDown,
        })
      }
    >
      {session.message && (
        <div tabIndex={-1} role="alert" className="text-destructive text-sm">
          {session.message}
        </div>
      )}
      {showReview ? (
        (p.renderReview?.(changes, actions) ?? changes)
      ) : (
        <fieldset
          key={generation}
          data-slot="property-fields"
          inert={pending || blocked}
          disabled={pending}
          className="grid min-w-0 gap-4"
        >
          {renderFields()}
        </fieldset>
      )}
      {p.renderActions ? (
        p.renderActions(actions)
      ) : (
        <div
          data-slot="property-actions"
          className="flex flex-wrap justify-end gap-2"
        >
          {!showReview && !blocked && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="me-auto"
              disabled={!dirty || pending}
              onClick={actions.reset}
            >
              {labels.reset}
            </Button>
          )}
          {(!blocked || p.onCancel) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={showReview ? actions.back : actions.cancel}
            >
              {showReview ? labels.back : labels.cancel}
            </Button>
          )}
          {blocked ? (
            <Button
              type="button"
              size="sm"
              disabled={pending || !session.canReload}
              onClick={actions.reload}
            >
              {labels.reload}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={!dirty || pending}
              onClick={actions.save}
            >
              {submitLabel()}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
