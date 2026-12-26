import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Popover, PopoverTrigger, PopoverContent } from "@kit/ui/popover";
import { Button } from "@kit/ui/button";
import { type Source, toggle } from "./model";
import { EntitySearch, displayOf, type SearchProps } from "./search";
import { EntityGroup, EntityDisplay } from "./display";

type Common<T> = Omit<
  SearchProps<T>,
  "multiple" | "selected" | "onSelect" | "actions" | "loadOptions" | "options" | "scopeKey"
> &
  Source<T> & {
    id?: string;
    name?: string;
    describedBy?: string;
    placeholder?: string;
    error?: string;
    readOnly?: boolean;
    pending?: boolean;
    clearable?: boolean;
    autoFocus?: boolean;
    className?: string;
    missingLabel?: (id: string) => string;
    renderTrigger?: (content: ReactNode, ids: readonly string[]) => ReactNode;
    renderValue?: (item: T) => ReactNode;
  };
export type PickerProps<T> = Common<T> &
  (
    | {
        required: true;
        value?: string;
        defaultValue?: string;
        onChange: (id: string) => void;
        clearable?: false;
      }
    | {
        required?: false;
        value?: string | null;
        defaultValue?: string | null;
        onChange: (id: string | null) => void;
      }
  );
export type MultiProps<T> = Common<T> & {
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange: (ids: string[]) => void;
  min?: number;
  max?: number;
  locked?: readonly string[];
  confirm?: boolean;
  closeOnSelect?: boolean;
  limit?: number;
};
type SessionProps<T> = Common<T> & {
  ids: string[];
  change: (next: string[]) => void;
  reset: () => void;
  multiple: boolean;
  minimum: number;
  maximum: number;
  locked: readonly string[];
  confirm: boolean;
  closeOnSelect: boolean;
  limit: number;
  self?: T | undefined;
};
export type AssigneeProps<T> = PickerProps<T> & { eligibleSelf?: T };
export function AssigneePicker<T>(props: AssigneeProps<T>) {
  return <Single placeholder="Unassigned" {...props} />;
}
export function EntityPicker<T>(props: PickerProps<T>) {
  return <Single {...props} />;
}
function Single<T>(props: AssigneeProps<T>) {
  const [local, set] = useState(props.defaultValue ?? null);
  const value = props.value === undefined ? local : props.value;
  return (
    <Session
      {...props}
      key={props.scopeKey}
      self={props.eligibleSelf}
      ids={value === null ? [] : [value]}
      multiple={false}
      minimum={props.required ? 1 : 0}
      maximum={1}
      locked={[]}
      confirm={false}
      closeOnSelect
      limit={1}
      reset={() => set(props.defaultValue ?? null)}
      change={(ids) => {
        if (props.value === undefined) set(ids[0] ?? null);
        if (props.required) {
          if (ids[0] !== undefined) props.onChange(ids[0]);
        } else props.onChange(ids[0] ?? null);
      }}
    />
  );
}
export function EntityMultiPicker<T>(props: MultiProps<T>) {
  const [local, set] = useState(props.defaultValue ?? []);
  return (
    <Session
      {...props}
      key={props.scopeKey}
      ids={[...new Set(props.value ?? local)]}
      multiple
      minimum={props.min ?? 0}
      maximum={props.max ?? Infinity}
      locked={props.locked ?? []}
      confirm={!!props.confirm}
      closeOnSelect={!props.confirm && !!props.closeOnSelect}
      limit={props.limit ?? 3}
      reset={() => set(props.defaultValue ?? [])}
      change={(ids) => {
        if (props.value === undefined) set(ids);
        props.onChange(ids);
      }}
    />
  );
}
function useSelection<T>(props: Source<T>, ids: string[]) {
  const { getId, resolve, options, initialItems } = props;
  const [picked, remember] = useState<T[]>([]);
  const [attempt, retry] = useState(0);
  const [response, set] = useState<{
    key: string;
    loader: typeof resolve;
    items: readonly T[];
    failed: boolean;
  }>();
  const available = useMemo(() => {
    const index = new Map<string, T>();
    for (const item of options ?? []) index.set(getId(item), item);
    return index;
  }, [options, getId]);
  const records = new Map<string, T>();
  for (const item of picked) records.set(getId(item), item);
  for (const item of initialItems ?? []) records.set(getId(item), item);
  for (const id of ids) if (available.has(id)) records.set(id, available.get(id)!);
  const missing = ids.filter((id) => !records.has(id));
  const key = JSON.stringify([attempt, missing]);
  useEffect(() => {
    if (!resolve || !missing.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return resolve(missing, signal);
      })
      .then(
        (items) => {
          if (!signal.aborted) set({ key, loader: resolve, items, failed: false });
        },
        () => {
          if (!signal.aborted) set({ key, loader: resolve, items: [], failed: true });
        },
      );
    return () => controller.abort();
  }, [key, resolve]);
  const current = response?.key === key && response.loader === resolve ? response : undefined;
  const requested = new Set(missing);
  for (const item of current?.items ?? [])
    if (requested.has(getId(item))) records.set(getId(item), item);
  // Retain only picked records still in the selection. Authoritative local
  // options and resolver responses must not become permanent snapshots.
  const selectionKey = JSON.stringify(ids);
  useEffect(() => {
    remember((previous) =>
      previous.every((item) => ids.includes(getId(item)))
        ? previous
        : previous.filter((item) => ids.includes(getId(item))),
    );
  }, [selectionKey]);
  return {
    records,
    loading: !!resolve && !current,
    failed: !!current?.failed,
    retry: () => retry((n) => n + 1),
    pick: (item: T) => {
      if (available.has(getId(item))) return;
      remember((previous) => [
        ...previous.filter((old) => ids.includes(getId(old)) && getId(old) !== getId(item)),
        item,
      ]);
    },
  };
}
function Session<T>(props: SessionProps<T>) {
  const {
    ids,
    change,
    label,
    minimum,
    maximum,
    locked,
    multiple,
    confirm,
    getId,
    getDisabled,
    self,
  } = props;
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const [open, show] = useState(false);
  const [draft, edit] = useState<{ base: string; ids: string[] }>();
  const base = JSON.stringify(ids);
  const stale = !!draft && draft.base !== base;
  const active = draft && !stale ? draft.ids : ids;
  const { records, loading, failed, retry, pick } = useSelection(props, active);
  const blocked = !!(props.pending || props.disabled || props.readOnly);
  function visibility(next: boolean) {
    show(next);
    edit(next && confirm ? { base, ids } : undefined);
  }
  useEffect(() => {
    const form = trigger.current?.form;
    const reset = () => {
      visibility(false);
      props.reset();
      validate(false);
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  });
  useEffect(() => {
    if (blocked) {
      show(false);
      edit(undefined);
    }
  }, [blocked]);
  function update(next: readonly string[]) {
    if (blocked || stale || next === active) return;
    if (draft) edit({ ...draft, ids: [...next] });
    else change([...next]);
    if (props.closeOnSelect) visibility(false);
  }
  function reason(item: T) {
    const id = getId(item);
    return (
      getDisabled?.(item) ??
      (multiple && active.includes(id)
        ? locked.includes(id)
          ? "Locked"
          : active.length <= minimum
            ? "Minimum reached"
            : undefined
        : multiple && active.length >= maximum
          ? "Maximum reached"
          : undefined)
    );
  }
  function choose(item: T) {
    if (reason(item)) return;
    pick(item);
    update(multiple ? toggle(active, getId(item), locked, minimum, maximum) : [getId(item)]);
  }
  const first = records.get(ids[0] ?? "");
  const fallback = (id: string) =>
    loading ? "Loading…" : failed ? "Could not load" : (props.missingLabel?.(id) ?? "Unavailable");
  const content = !ids.length ? (
    <span className="truncate text-muted-foreground">{props.placeholder ?? "Select…"}</span>
  ) : multiple ? (
    ids.length + " selected"
  ) : first ? (
    (props.renderValue?.(first) ?? (
      <EntityDisplay
        label={props.getLabel(first)}
        avatar={props.getAvatar?.(first)}
        size="compact"
      />
    ))
  ) : (
    fallback(ids[0]!)
  );
  const protectedIds = active.filter(
    (id) => locked.includes(id) || (records.has(id) && getDisabled?.(records.get(id)!)),
  );
  const clear = multiple ? protectedIds : [];
  function chips(values: string[]) {
    return (
      <EntityGroup
        limit={props.limit}
        items={values.map((id) => {
          const item = records.get(id);
          return {
            id,
            ...(item ? displayOf(props, item) : { label: fallback(id), unavailable: true }),
            locked: protectedIds.includes(id),
            disabled: blocked || values.length <= minimum,
            onRemove: props.readOnly
              ? undefined
              : () => update(toggle(values, id, locked, minimum, maximum)),
          };
        })}
      />
    );
  }
  const invalid = ids.length < minimum || ids.length > maximum;
  const [submitted, validate] = useState(false);
  const message =
    props.error ||
    (invalid && submitted
      ? ids.length < minimum
        ? "Select at least " + minimum
        : "Select at most " + maximum
      : undefined);
  return (
    <div data-interactive="" className="min-w-0 text-sm" aria-busy={props.pending}>
      {props.name &&
        !props.disabled &&
        ids.map((id) => <input key={id} type="hidden" name={props.name} value={id} />)}
      {!blocked && invalid && (
        <input
          tabIndex={-1}
          aria-label={label + " required"}
          required
          className="sr-only"
          value=""
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            validate(true);
            trigger.current?.focus();
            visibility(true);
          }}
        />
      )}
      {multiple && !confirm && ids.length > 0 && <div className="mb-1.5">{chips(ids)}</div>}
      <Popover open={open && !blocked} onOpenChange={visibility}>
        <PopoverTrigger
          ref={trigger}
          id={props.id}
          autoFocus={props.autoFocus}
          disabled={blocked}
          aria-label={label}
          aria-invalid={!!message}
          aria-describedby={
            [props.describedBy, message && errorId].filter(Boolean).join(" ") || undefined
          }
          render={
            <Button
              type="button"
              variant="outline"
              className={
                props.className ?? "w-full min-w-0 justify-between border-input pe-2 font-normal"
              }
            />
          }
        >
          {props.renderTrigger?.(content, ids) ?? (
            <>
              <span className="flex min-w-0 flex-1 items-center truncate text-start">
                {content}
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4 shrink-0 text-muted-foreground"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </>
          )}
          {props.pending && <span role="status">Saving…</span>}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={label}
          className="max-h-[min(80dvh,var(--available-height))] w-[clamp(20rem,var(--anchor-width),28rem)] max-w-[calc(100vw-2rem)] gap-2 overflow-auto p-3 motion-reduce:animate-none"
        >
          {open &&
            (stale ? (
              <div role="alert">
                Selection changed.{" "}
                <Button type="button" onClick={() => visibility(true)}>
                  Reload
                </Button>
              </div>
            ) : (
              <>
                {multiple && confirm && chips(active)}
                <EntitySearch
                  {...props}
                  selected={active}
                  multiple={multiple}
                  getDisabled={reason}
                  onSelect={choose}
                  actions={
                    <div className="my-1 flex flex-wrap items-center justify-between gap-2 border-b pb-1.5 empty:hidden">
                      {self && !reason(self) && !active.includes(getId(self)) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="px-2 text-xs"
                          onClick={() => choose(self)}
                        >
                          Assign to me
                        </Button>
                      )}
                      {(props.clearable ?? multiple) &&
                        active.length > clear.length &&
                        clear.length >= minimum && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="ms-auto px-2 text-xs text-muted-foreground"
                            onClick={() => update(clear)}
                          >
                            {multiple ? "Clear all" : "Clear selection"}
                          </Button>
                        )}
                    </div>
                  }
                />
                {confirm && (
                  <div className="flex items-center justify-end gap-2 border-t pt-2">
                    <span className="me-auto text-xs">{active.length} selected</span>
                    <Button type="button" variant="ghost" onClick={() => visibility(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      disabled={active.length < minimum || active.length > maximum}
                      onClick={() => {
                        change(active);
                        visibility(false);
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                )}
              </>
            ))}
        </PopoverContent>
      </Popover>
      {failed && (
        <button type="button" className="mt-1 block" onClick={retry}>
          Retry selected records
        </button>
      )}
      {message && (
        <p role="alert" id={errorId} className="mt-1 text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
