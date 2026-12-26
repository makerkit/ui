import { useLayoutEffect, useState, type ReactNode } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { Button } from "@kit/ui/button";
import { type Editing, type Properties, type Save, type Failure } from "./types";
import { editable, entries, equalValue, propertyPatch, validateProperty, empty } from "./model";
import { useCanonical, useSession } from "./session";
import { editKeys } from "./editable";
import { Editor } from "./editor";
import { DisplayValue } from "./value";

export type ChangesProps<T extends object> = {
  fields: Properties<NoInfer<T>>;
  beforeFields?: Properties<NoInfer<T>>;
  before: T;
  after: T;
  emptyLabel?: ReactNode;
};
export function PropertyChanges<T extends object>({
  fields,
  beforeFields,
  before,
  after,
  emptyLabel = "No changes",
}: ChangesProps<T>) {
  const prior = new Map(entries<T>(beforeFields ?? {}));
  const differences = entries<T>(fields).filter(
    ([key, field]) =>
      !beforeFields?.[key]?.hidden &&
      Object.hasOwn(after, key) &&
      !(field.equals?.(before[key], after[key]) ?? equalValue(field.type, before[key], after[key])),
  );
  if (!differences.length)
    return <span className="text-sm text-muted-foreground">{emptyLabel}</span>;
  return (
    <dl className="divide-y text-sm">
      {differences.map(([key, field]) => (
        <div key={key} className="grid min-w-0 gap-1.5 py-3">
          <dt className="text-xs font-medium text-muted-foreground">{field.label}</dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
            <div className="min-w-0 max-w-full text-muted-foreground">
              <span className="sr-only">Previous </span>
              <DisplayValue
                {...(prior.get(key) ?? field)}
                value={before[key]}
                placeholder="Empty"
              />
            </div>
            <span aria-hidden className="text-muted-foreground">
              →
            </span>
            <div className="min-w-0 max-w-full font-medium">
              <span className="sr-only">New </span>
              <DisplayValue
                {...field}
                value={after[key]}
                placeholder={empty(after[key]) ? "Cleared" : "—"}
              />
            </div>
          </dd>
        </div>
      ))}
    </dl>
  );
}
export type PropertyActions = {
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
export type PropertyFormProps<T extends object> = Editing & {
  fields: Properties<NoInfer<T>>;
  value: T;
  creating?: boolean;
  review?: boolean;
  onCancel?: () => void;
  validate?: (
    draft: T,
  ) => Failure<keyof T & string> | undefined | Promise<Failure<keyof T & string> | undefined>;
  onSave: Save<Partial<T>, T, keyof T & string>;
  renderActions?: (actions: PropertyActions) => ReactNode;
  renderReview?: (changes: ReactNode, actions: PropertyActions) => ReactNode;
};
export function PropertyForm<T extends object>(p: PropertyFormProps<T>) {
  const policy = entries<T>(p.fields).map(([key, f]) => [key, editable(f, p.creating), f.type]);
  return <Group key={JSON.stringify([p.scopeKey, policy])} {...p} />;
}
function Group<T extends object>(p: PropertyFormProps<T>) {
  const fields = entries<T>(p.fields);
  const allowed = fields.filter(([, f]) => editable(f, p.creating));
  const equal = (a: T, b: T) =>
    fields.every(([key, f]) => f.equals?.(a[key], b[key]) ?? equalValue(f.type, a[key], b[key]));
  const { current, accept } = useCanonical(p.value, p.version, equal);
  const [baseFields, remember] = useState(p.fields);
  const [initial] = useState<{ record: unknown }>(() => ({ record: current.value }));
  const form = useForm({ defaultValues: initial });
  const draft = useStore(form.store, (s) => s.values.record) as T;
  const [generation, remount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [reviewing, review] = useState(false);
  function reset(value: T) {
    form.reset({ record: value });
    setErrors({});
    review(false);
    remount((n) => n + 1);
  }
  function sanitize(failure: Failure) {
    if (
      failure.fields &&
      Object.keys(failure.fields).some((name) => !allowed.some(([key]) => name === key))
    )
      return {
        ok: false,
        reason: "denied",
        message: "A field is no longer editable. Reload or contact your administrator.",
      } as const;
    return failure;
  }
  const session = useSession<T>({
    ...p,
    ...current,
    equal,
    accept: (next) => {
      remember(p.fields);
      accept(next);
      reset(next.value);
    },
    validate: async (next) => {
      const issues: Record<string, string> = {};
      for (const [key, field] of allowed) {
        const message =
          errors[key] ||
          validateProperty(field, next[key], current.value[key]) ||
          (await field.validate?.(next[key]));
        if (message) issues[key] = message;
      }
      if (Object.keys(issues).length) return { ok: false, fields: issues };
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
    Object.keys(propertyPatch(p.fields, original, draft, p.creating)).length > 0 ||
    Object.values(errors).some(Boolean);
  // Follow live data until the first actual edit. Never reset a partial input or a failed write.
  useLayoutEffect(() => {
    if (session.external && !dirty && !pending && !session.failure) {
      session.follow();
      remember(p.fields);
      reset(current.value);
    }
  });
  const showReview = reviewing && !session.failure && !blocked;
  const actions: PropertyActions = {
    pending,
    dirty,
    blocked,
    reviewing: showReview,
    save: () => {
      if (dirty && !blocked)
        void session.save(
          draft,
          !showReview && (p.review || p.renderReview) ? () => review(true) : undefined,
        );
    },
    back: () => {
      if (!pending) review(false);
    },
    reset: () => {
      if (!pending && !blocked) {
        session.reset();
        reset(original);
      }
    },
    cancel: () => {
      if (!pending) {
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
    <PropertyChanges fields={p.fields} beforeFields={baseFields} before={original} after={draft} />
  );
  return (
    <div
      role="group"
      ref={session.root}
      aria-busy={pending}
      className="grid min-w-0 gap-4"
      onKeyDown={(e) => editKeys(e, actions.save, showReview ? actions.back : actions.cancel)}
    >
      {session.message && (
        <div tabIndex={-1} role="alert" className="text-sm text-destructive">
          {session.message}
        </div>
      )}
      {showReview ? (
        (p.renderReview?.(changes, actions) ?? changes)
      ) : (
        <fieldset
          key={generation}
          inert={pending}
          disabled={pending}
          className="grid min-w-0 gap-4"
        >
          {fields.map(([key, field]) => (
            <div key={key} className="grid min-w-0 gap-1.5">
              <div className="text-sm font-medium">
                {field.label}
                {field.required && <span aria-hidden> *</span>}
              </div>
              {editable(field, p.creating) ? (
                <Editor
                  {...field}
                  fixedAfterCreate={false}
                  value={draft[key]}
                  error={session.failure?.fields?.[key]}
                  onDraftError={(error) => {
                    session.edit();
                    review(false);
                    setErrors((old) => ({ ...old, [key]: error }));
                  }}
                  onChange={(value) => {
                    if (pending || blocked) return;
                    session.edit();
                    review(false);
                    form.setFieldValue("record", { ...draft, [key]: value });
                  }}
                />
              ) : (
                <div className="text-sm text-muted-foreground">
                  <DisplayValue {...field} value={current.value[key]} />
                </div>
              )}
            </div>
          ))}
        </fieldset>
      )}
      {p.renderActions ? (
        p.renderActions(actions)
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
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
            <Button type="button" size="sm" disabled={pending} onClick={actions.reload}>
              {labels.reload}
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={!dirty || pending} onClick={actions.save}>
              {pending
                ? labels.saving
                : showReview
                  ? labels.confirm
                  : p.review || p.renderReview
                    ? labels.review
                    : labels.save}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
