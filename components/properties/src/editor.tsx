import { Input } from "@kit/ui/input";
import { TagPicker, StatusPicker } from "./choices";
import { DraftInput, MoneyInput } from "./inputs";
import { type Controlled, useControl } from "./control";
import type { Control, FieldProps, RuntimeField } from "./types";
import { DisplayValue } from "./value";

type Bind<P> = P extends { value: infer V } ? P & Controlled<V> : never;
export type PropertyEditorProps<V> = Control & Bind<FieldProps<V>>;
import type { BuiltInProps, InputValue, Kind } from "./types";
export function PropertyEditor<K extends Kind["type"], C extends boolean = false>(
  props: BuiltInProps<K, C> & Control & Controlled<InputValue<NoInfer<K>, NoInfer<C>>>,
): React.ReactElement | null;
export function PropertyEditor<V>(
  props: Extract<PropertyEditorProps<V>, { type: "custom" }>,
): React.ReactElement | null;
export function PropertyEditor(props: unknown) {
  return <Editor {...(props as EditorProps)} />;
}
type EditorProps = RuntimeField & Control & Controlled<unknown>;
export function Editor(p: EditorProps) {
  const { attrs, wrap, describedBy } = useControl(p);
  if (p.hidden) return null;
  if (p.readOnly || p.locked || p.fixedAfterCreate) return wrap(<DisplayValue {...p} />);
  const { value, onChange } = p;
  if (p.renderEditor) return wrap(p.renderEditor({ ...p, id: attrs.id, describedBy }));
  switch (p.type) {
    case "custom":
      return null;
    case "currency":
    case "number":
    case "percentage": {
      const numeric = p.clearable
        ? { clearable: true as const, value: typeof value === "number" ? value : null, onChange }
        : { clearable: false as const, value: Number(value), onChange };
      return p.type === "currency" ? (
        <MoneyInput {...p} {...numeric} />
      ) : (
        <DraftInput {...p} {...numeric} />
      );
    }
    case "date":
    case "dateTime":
      return (
        <DraftInput
          {...p}
          {...(p.clearable
            ? { clearable: true, value: typeof value === "string" ? value : null }
            : { clearable: false, value: typeof value === "string" ? value : "" })}
          onChange={onChange}
        />
      );
    case "tags":
    case "multiSelect":
      return <TagPicker {...p} value={Array.isArray(value) ? value : []} onChange={onChange} />;
    case "select":
    case "status":
      return (
        <StatusPicker
          {...p}
          {...(p.clearable
            ? { clearable: true, value: typeof value === "string" ? value : null }
            : { clearable: false, value: typeof value === "string" ? value : "" })}
          onChange={onChange}
        />
      );
    case "boolean":
      return wrap(
        <div className="flex items-center gap-2">
          <input
            {...attrs}
            aria-required={undefined}
            type="checkbox"
            className="size-4 accent-primary"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>{value ? (p.yes ?? "Yes") : (p.no ?? "No")}</span>
          {p.clearable && !p.required && (
            <button type="button" disabled={p.disabled} onClick={() => onChange(null)}>
              Clear
            </button>
          )}
        </div>,
        value == null ? [] : [!!value],
      );
    default: {
      const text = typeof value === "string" ? value : "";
      const common = {
        ...attrs,
        name: p.name,
        required: p.required,
        placeholder: p.placeholder,
        value: text,
        onChange: (e: { currentTarget: { value: string } }) =>
          onChange(p.clearable && e.currentTarget.value === "" ? null : e.currentTarget.value),
      };
      return wrap(
        <>
          {p.type === "multiline" ? (
            <textarea
              {...common}
              rows={4}
              className="w-full min-w-0 rounded-lg border border-input bg-transparent p-2 outline-ring"
            />
          ) : (
            <Input {...common} type={p.type === "phone" ? "tel" : p.type} />
          )}
          {p.maxLength !== undefined && (
            <span className="justify-self-end text-xs tabular-nums text-muted-foreground">
              {Array.from(text).length} / {p.maxLength}
            </span>
          )}
        </>,
      );
    }
  }
}
