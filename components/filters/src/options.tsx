import { useEffect, useState, useMemo, type ReactNode } from "react";
import { Button } from "@kit/ui/button";
import { Input } from "@kit/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kit/ui/select";
import { Calendar } from "@kit/ui/calendar";
import { arity, isNumeric, type Condition, type Schema, type Option } from "./query";
import { isDay, presets } from "./dates";
export function Picker({
  label,
  items,
  value,
  change,
  inline = false,
}: {
  inline?: boolean;
  label: string;
  items: readonly Option[];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        if (v !== null) change(v);
      }}
    >
      <SelectTrigger
        aria-label={label}
        size={inline ? "sm" : "default"}
        className={
          inline
            ? "min-w-0 max-w-full gap-1 rounded-md border-transparent bg-muted px-2 text-[13px] font-medium shadow-none hover:bg-foreground/10 aria-expanded:bg-foreground/10 dark:bg-muted dark:hover:bg-foreground/10"
            : "min-w-0 max-w-full text-sm"
        }
      >
        <SelectValue>
          <span className="truncate">{items.find((o) => o.value === value)?.label ?? value}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={!!o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export interface EditorProps {
  field: Schema;
  condition: Condition;
  change: (values: string[]) => void;
}
export interface Decorators {
  icon?: (field: Schema) => ReactNode;
  option?: (field: Schema, option: Option) => ReactNode;
  editor?: (props: EditorProps) => ReactNode;
}
function optionsOf(field: Schema, op: Condition["operator"]): readonly Option[] {
  if (op !== "during") return field.options ?? [];
  return [
    ...Object.entries(presets).map(([value, label]) => ({ value, label })),
    ...Object.entries(field.presets ?? {}).map(([value, preset]) => ({
      value,
      label: preset.label,
    })),
  ];
}
function useResolved(field: Schema, values: string[]) {
  const key = JSON.stringify([field.id, values]);
  const [state, set] = useState<{ key: string; items: Option[] }>();
  const resolve = field.resolve;
  useEffect(() => {
    if (!resolve || !values.length) return;
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => resolve(JSON.parse(key)[1], controller.signal))
      .then(
        (items) => {
          if (!controller.signal.aborted) set({ key, items });
        },
        () => {
          if (!controller.signal.aborted) set({ key, items: [] });
        },
      );
    return () => controller.abort();
  }, [key, resolve]);
  return state?.key === key ? state.items : undefined;
}
export function Summary({ field, rule }: { field: Schema; rule: Condition }) {
  const items = optionsOf(field, rule.operator);
  const resolved = useResolved(field, rule.values);
  return (
    <>
      {rule.values
        .map(
          (v) =>
            items.find((o) => o.value === v)?.label ??
            (field.resolve
              ? resolved
                ? (resolved.find((o) => o.value === v)?.label ?? "Unavailable")
                : "Loading…"
              : (field.format?.(v) ?? v)),
        )
        .join(rule.operator === "between" ? " – " : ", ")}
    </>
  );
}
function Choices({
  field,
  condition,
  change,
  render,
}: { render: Decorators["option"] } & EditorProps) {
  const [search, find] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, retry] = useState(0);
  const [remote, set] = useState<{
    status: "loading" | "ready" | "failed";
    options: Option[];
    more?: boolean;
  }>({ status: "loading", options: [] });
  const load = field.loadOptions;
  // Never share names across mount or permission boundaries.
  const cache = useMemo(() => new Map<string, { options: Option[]; more?: boolean }>(), [load]);
  const { values, operator } = condition;
  const multiple = arity(operator) === "many";
  const selected = useResolved(field, values);
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const cacheKey = JSON.stringify([search, page]);
    const cached = cache.get(cacheKey);
    if (cached) {
      set({ status: "ready", ...cached });
      return;
    }
    set((current) => ({ status: "loading", options: page === 1 ? [] : current.options }));
    const timer = setTimeout(async () => {
      try {
        const result = await load({ search, page, signal });
        if (signal.aborted) return;
        const prior =
          page > 1 ? (cache.get(JSON.stringify([search, page - 1]))?.options ?? []) : [];
        const merged = [
          ...new Map([...prior, ...result.options].map((o) => [o.value, o])).values(),
        ];
        const response = { options: merged.slice(-1000), more: !!result.more };
        if (cache.size >= 8) cache.delete(cache.keys().next().value!);
        cache.set(cacheKey, response);
        set({ status: "ready", ...response });
      } catch {
        if (!signal.aborted) set((current) => ({ ...current, status: "failed", more: false }));
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load, search, page, attempt, cache]);
  const filtered = load
    ? remote.options
    : optionsOf(field, operator).filter((o) =>
        o.label.toLowerCase().includes(search.trim().toLowerCase()),
      );
  const options = load ? filtered : filtered.slice(0, page * 60);
  const more = load ? remote.more : filtered.length > options.length;
  function toggle(value: string) {
    if (values.includes(value)) change(values.filter((v) => v !== value));
    else change(multiple ? [...values, value] : [value]);
  }
  return (
    <div className="grid min-w-0 gap-2">
      {(load || optionsOf(field, operator).length > 7) && (
        <Input
          aria-label="Search options"
          placeholder={
            operator === "during"
              ? "Search date ranges…"
              : "Search " + field.label.toLowerCase() + "…"
          }
          value={search}
          onChange={(e) => {
            find(e.target.value);
            setPage(1);
          }}
        />
      )}
      {!!values.length && (multiple || !options.some((o) => values.includes(o.value))) && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {values.map((v) => (
            <button
              key={v}
              type="button"
              className="max-w-full truncate rounded bg-muted px-2 py-1.5"
              onClick={() => toggle(v)}
            >
              {filtered.find((o) => o.value === v)?.label ??
                selected?.find((o) => o.value === v)?.label ??
                optionsOf(field, operator).find((o) => o.value === v)?.label ??
                (selected ? "Unavailable" : "Selected")}{" "}
              ×
            </button>
          ))}
          <button
            type="button"
            className="ms-auto p-1.5 text-muted-foreground"
            onClick={() => change([])}
          >
            Clear selection
          </button>
        </div>
      )}
      <div
        role="group"
        aria-label={field.label + " options"}
        className="max-h-[min(36dvh,18rem)] space-y-0.5 overflow-y-auto"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            disabled={!!o.disabled}
            title={o.disabled}
            aria-pressed={values.includes(o.value)}
            className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-start text-sm hover:bg-muted disabled:opacity-60 aria-pressed:bg-muted"
            onClick={() => toggle(o.value)}
          >
            {multiple && (
              <span
                aria-hidden
                className="grid size-4 shrink-0 place-items-center rounded-sm border bg-background text-xs"
              >
                {values.includes(o.value) ? "✓" : ""}
              </span>
            )}
            <span className="min-w-0 truncate">{render?.(field, o) ?? o.label}</span>
            {!multiple && values.includes(o.value) && (
              <span className="ms-auto" aria-hidden>
                ✓
              </span>
            )}
          </button>
        ))}
        {load && remote.status === "loading" ? (
          <p role="status" className="p-3 text-sm">
            Loading options…
          </p>
        ) : load && remote.status === "failed" ? (
          <div role="alert">
            Options unavailable.{" "}
            <Button type="button" variant="outline" size="sm" onClick={() => retry((n) => n + 1)}>
              Retry
            </Button>
          </div>
        ) : !options.length ? (
          <p role="status" className="p-3 text-sm">
            No matching options
          </p>
        ) : more ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => setPage((n) => n + 1)}>
            Load more
          </Button>
        ) : null}
      </div>
    </div>
  );
}
function calendarDay(value?: string) {
  return value && isDay(value) ? new Date(value + "T12:00:00") : undefined;
}

function dayString(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function CalendarEditor({
  values,
  change,
  count,
}: {
  values: string[];
  change: EditorProps["change"];
  count: number;
}) {
  const start = calendarDay(values[0]);
  const end = calendarDay(values[1]);
  const [month, setMonth] = useState(() => start ?? end ?? new Date());
  const calendar = {
    className:
      "w-full min-w-0 bg-transparent p-0 [--cell-size:2rem] [&_td]:aspect-auto [&_td_button]:h-9 [&_td_button]:aspect-auto [&_:is([data-selected-single=true],[data-range-start=true],[data-range-end=true]):hover]:bg-primary! [&_:is([data-selected-single=true],[data-range-start=true],[data-range-end=true]):hover]:text-primary-foreground!",
    classNames: {
      month: "flex w-full flex-col gap-2",
      week: "mt-1 flex w-full",
      today: "[&_button]:font-semibold [&_button]:underline [&_button]:underline-offset-4",
    },
    month,
    onMonthChange: setMonth,
  };
  function enter(i: number, value: string) {
    const next = Array.from({ length: count }, (_, n) => values[n] ?? "");
    next[i] = value;
    change(next);
    const day = calendarDay(value);
    if (day) setMonth(day);
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex gap-2">
        {Array.from({ length: count }, (_, i) => (
          <label className="min-w-0 flex-1 text-xs" key={i}>
            {count === 1 ? "Date" : i ? "End date" : "Start date"}
            <Input
              className="mt-1 min-w-0 px-2 dark:scheme-dark"
              type="date"
              value={values[i] ?? ""}
              onChange={(e) => enter(i, e.target.value)}
            />
          </label>
        ))}
      </div>
      {count === 2 ? (
        <Calendar
          {...calendar}
          mode="range"
          selected={start ? { from: start, to: end } : undefined}
          onSelect={(_, date) => {
            const day = dayString(date);
            if (!start || end) change([day, ""]);
            else change([dayString(start), day].sort());
          }}
        />
      ) : (
        <Calendar
          {...calendar}
          mode="single"
          selected={start}
          onSelect={(date) => {
            if (date) enter(0, dayString(date));
          }}
        />
      )}
    </div>
  );
}
export function Editor(props: EditorProps & { decorators: Decorators }) {
  const { field, condition, change, decorators } = props;
  const count = arity(condition.operator);
  if (count === "none") return null;
  const custom = decorators.editor?.(props);
  if (custom != null) return <>{custom}</>;
  if (field.options || field.loadOptions || condition.operator === "during")
    return <Choices {...props} render={decorators.option} />;
  const size = count === "two" ? 2 : 1;
  if (["date", "dateTime"].includes(field.type))
    return <CalendarEditor values={condition.values} count={size} change={change} />;
  return (
    <div className="flex gap-2">
      {Array.from({ length: size }, (_, i) => {
        const label = size === 1 ? "Value" : i ? "Maximum" : "Minimum";
        return (
          <label className="min-w-0 flex-1 text-xs font-medium" key={i}>
            <span className={size === 1 ? "sr-only" : "mb-1 block"}>{label}</span>
            <Input
              autoFocus={!i}
              placeholder={isNumeric(field.type) ? "0.00" : "Enter text…"}
              inputMode={isNumeric(field.type) ? "decimal" : "text"}
              value={condition.values[i] ?? ""}
              onChange={(e) =>
                change(
                  Array.from({ length: size }, (_, n) =>
                    i === n ? e.target.value : (condition.values[n] ?? ""),
                  ),
                )
              }
            />
          </label>
        );
      })}
    </div>
  );
}
