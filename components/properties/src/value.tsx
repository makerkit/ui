import type { ReactNode } from "react";
import { empty, formatProperty, webLink } from "./model";
import type { Kind, PropertyOption, ValueOf } from "./types";
const colors = {
  gray: "bg-muted-foreground",
  blue: "bg-blue-500 dark:bg-blue-400",
  green: "bg-emerald-600 dark:bg-emerald-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  red: "bg-destructive",
  purple: "bg-violet-500 dark:bg-violet-400",
};
export function OptionLabel({
  option,
  chip = false,
}: {
  option: PropertyOption | undefined;
  chip?: boolean;
}) {
  return (
    <span
      className={
        "inline-flex min-w-0 max-w-full items-center gap-1.5 align-middle " +
        (chip ? "rounded-md bg-muted px-2 py-0.5 text-xs font-medium" : "")
      }
    >
      {option?.icon ?? (
        <span
          aria-hidden
          className={"size-2 shrink-0 rounded-full " + colors[option?.color ?? "gray"]}
        />
      )}
      <span className="truncate">{option?.label ?? "Unavailable"}</span>
    </span>
  );
}
type Display<F = Kind> = F extends Kind
  ? F & { value: ValueOf<F> | null | undefined; renderValue?: (value: ValueOf<F>) => ReactNode }
  : never;
export type PropertyValueProps<V> = {
  locale?: string;
  hidden?: boolean;
  placeholder?: ReactNode;
} & (Display | { type: "custom"; value: V; renderValue: (value: V) => ReactNode });
export function PropertyValue<V>(props: PropertyValueProps<V>) {
  return <DisplayValue {...(props as unknown as DisplayProps)} />;
}
type DisplayProps = (Kind | { type: "custom" }) & {
  value: unknown;
  hidden?: boolean;
  locale?: string;
  placeholder?: ReactNode;
  renderValue?: (value: unknown) => ReactNode;
};
export function DisplayValue(props: DisplayProps) {
  if (props.hidden) return null;
  const { value } = props;
  if (props.renderValue && (value != null || props.type === "custom"))
    return <>{props.renderValue(value)}</>;
  if (empty(value))
    return <span className="text-muted-foreground">{props.placeholder ?? "—"}</span>;
  if (props.type === "status")
    return <OptionLabel option={props.options.find((o) => o.value === value)} />;
  if ((props.type === "tags" || props.type === "multiSelect") && Array.isArray(value))
    return (
      <span className="inline-flex max-w-full flex-wrap gap-1">
        {value.map((id) => (
          <OptionLabel key={id} chip option={props.options.find((o) => o.value === id)} />
        ))}
      </span>
    );
  const text = formatProperty(props, value) ?? "";
  const href =
    props.type === "url"
      ? webLink(text)
      : props.type === "email"
        ? "mailto:" + text
        : props.type === "phone"
          ? "tel:" + text
          : undefined;
  if (href)
    return (
      <a
        className="text-primary underline-offset-4 hover:underline [overflow-wrap:anywhere]"
        href={href}
      >
        {text}
      </a>
    );
  return <span className="whitespace-pre-wrap tabular-nums [overflow-wrap:anywhere]">{text}</span>;
}
