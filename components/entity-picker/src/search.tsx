import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Input } from "@kit/ui/input";
import { Button } from "@kit/ui/button";
import {
  createSearch,
  normalize,
  unique,
  type Results,
  type Source,
  type Accessors,
} from "./model";
import { EntityDisplay, LockMark } from "./display";

export function useEntitySearch<T>(source: Source<T>, query: string, enabled = true) {
  const { loadOptions, scopeKey, minLength = 0, debounce = 220 } = source;
  const search = normalize(query);
  const active = enabled && search.length >= minLength;
  const identity = useRef(source.getId);
  useEffect(() => {
    identity.current = source.getId;
  });
  const [remote, setRemote] = useState<Results<T> & { token: object }>();
  const session = useMemo(() => {
    if (!active || !loadOptions) return;
    const token = {};
    const engine = createSearch(
      loadOptions,
      (item) => identity.current(item),
      (state) => setRemote({ ...state, token }),
    );
    return { engine, token };
  }, [active, search, scopeKey, loadOptions, debounce]);
  useEffect(() => {
    if (!session) return;
    session.engine.search(search, search ? debounce : 0);
    return session.engine.cancel;
  }, [session, search, debounce]);
  const [page, setPage] = useState({ search, scopeKey, count: 50 });
  useEffect(() => {
    if (page.count > 50) setPage({ search, scopeKey, count: 50 });
  }, [search, scopeKey]);
  const count = page.search === search && page.scopeKey === scopeKey ? page.count : 50;
  const local = useMemo(() => {
    if (!active || !source.options) return [];
    const term = search.toLowerCase();
    return unique(
      source.options.filter(
        (item) =>
          !term ||
          [source.getLabel(item), source.getDescription?.(item)].some((text) =>
            text?.toLowerCase().includes(term),
          ),
      ),
      source.getId,
    );
  }, [active, source.options, source.getId, source.getLabel, source.getDescription, search]);
  const result: Results<T> = session
    ? remote?.token === session.token
      ? remote
      : { items: [], more: false, status: "loading" }
    : { items: local.slice(0, count), more: local.length > count, status: "ready" };
  const suggestions = enabled && !search ? (source.suggestions ?? []) : [];
  return {
    ...result,
    items: suggestions.length
      ? unique([...suggestions, ...result.items], source.getId)
      : result.items,
    tooShort: !active,
    retry: () => session?.engine.retry(),
    loadMore: () =>
      session ? session.engine.loadMore() : setPage({ search, scopeKey, count: count + 50 }),
  };
}
export function displayOf<T>(source: Accessors<T>, item: T) {
  return {
    label: source.getLabel(item),
    avatar: source.getAvatar?.(item),
    description: source.getDescription?.(item),
  };
}
export type SearchProps<T> = Source<T> & {
  label: string;
  selected?: readonly string[];
  multiple?: boolean;
  onSelect: (item: T) => void;
  renderOption?: (item: T, selected: boolean) => ReactNode;
  empty?: ReactNode;
  onCreate?: (search: string) => Promise<T | null>;
  createLabel?: (search: string) => string;
  disabled?: boolean | undefined;
  actions?: ReactNode;
};
export function EntitySearch<T>(props: SearchProps<T>) {
  return <SearchPanel key={props.scopeKey} {...props} />;
}
function SearchPanel<T>(props: SearchProps<T>) {
  const { label, selected = [], onSelect, onCreate, getId, getDisabled, disabled } = props;
  const [query, setQuery] = useState("");
  const [active, highlight] = useState(-1);
  const [creating, busy] = useState(false);
  const [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const list = useId();
  const { items, status, more, retry, loadMore, tooShort } = useEntitySearch(props, query);
  const loading = status === "loading" || status === "more";
  const selectedIds = new Set(selected);
  const current = items[active];
  const search = normalize(query);
  useEffect(() => {
    highlight(-1);
  }, [search, props.loadOptions]);
  useEffect(() => {
    if (active >= 0)
      document.getElementById(list + "-" + active)?.scrollIntoView({ block: "nearest" });
  }, [active, list]);
  function choose(item: T) {
    if (!disabled && !creating && !getDisabled?.(item)) {
      onSelect(item);
      input.current?.focus();
    }
  }
  // Creation may outlive the selection that launched it. Recheck the latest
  // eligibility and never replace a newer selection with the old draft.
  const selectionKey = JSON.stringify(selected);
  const latest = useRef({ selectionKey, onSelect, getDisabled, disabled });
  useEffect(() => {
    latest.current = { selectionKey, onSelect, getDisabled, disabled };
  });
  async function create() {
    if (!onCreate || creating || disabled) return;
    busy(true);
    fail("");
    try {
      const item = await onCreate(search);
      if (mounted.current && item) {
        const now = latest.current;
        if (now.selectionKey !== selectionKey || now.disabled)
          fail("Selection changed. Review before adding.");
        else {
          const reason = now.getDisabled?.(item);
          if (reason) fail(reason);
          else now.onSelect(item);
        }
      }
    } catch (reason) {
      if (mounted.current) fail(reason instanceof Error ? reason.message : "Creation failed");
    } finally {
      if (mounted.current) {
        busy(false);
        requestAnimationFrame(() => input.current?.focus());
      }
    }
  }
  const message = tooShort
    ? "Type at least " + props.minLength + " characters"
    : loading
      ? status === "more"
        ? "Loading more…"
        : "Searching…"
      : status === "failed"
        ? "Search failed"
        : items.length + " results";
  return (
    <div className="flex min-h-0 flex-col gap-1 text-sm" data-interactive="">
      <Input
        ref={input}
        autoFocus
        role="combobox"
        aria-autocomplete="list"
        aria-label={"Search " + label}
        aria-expanded
        aria-controls={list}
        aria-activedescendant={current ? list + "-" + active : undefined}
        className="shrink-0"
        placeholder={"Search " + label.toLowerCase() + "…"}
        value={query}
        readOnly={creating || disabled}
        onChange={(e) => {
          setQuery(e.target.value);
          fail("");
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            if (current) choose(current);
            return;
          }
          if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) || !items.length) return;
          e.preventDefault();
          e.stopPropagation();
          const direction = e.key === "ArrowUp" || e.key === "End" ? -1 : 1;
          let index =
            e.key === "Home"
              ? -1
              : e.key === "End" || (active < 0 && direction < 0)
                ? items.length
                : active;
          for (let n = 0; n < items.length; n++) {
            index = (index + direction + items.length) % items.length;
            if (!getDisabled?.(items[index]!)) {
              highlight(index);
              break;
            }
          }
        }}
      />
      {!search && props.actions}
      <div
        role="listbox"
        aria-label={label}
        aria-multiselectable={props.multiple}
        id={list}
        className="max-h-64 min-h-0 overflow-y-auto overscroll-contain"
      >
        {items.map((item, i) => {
          const id = getId(item);
          const checked = selectedIds.has(id);
          const reason = getDisabled?.(item);
          const group = props.getGroup?.(item);
          return (
            <div key={id} role="presentation">
              {group && (!i || group !== props.getGroup?.(items[i - 1]!)) && (
                <div className="px-2 pt-2 text-xs text-muted-foreground">{group}</div>
              )}
              <div
                role="option"
                id={list + "-" + i}
                aria-selected={checked}
                aria-disabled={!!reason || creating || !!disabled}
                className={
                  "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md p-2 aria-disabled:cursor-default " +
                  (active === i ? "bg-accent text-accent-foreground" : "hover:bg-muted")
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
              >
                <div className="min-w-0">
                  {props.renderOption?.(item, checked) ?? (
                    <EntityDisplay {...displayOf(props, item)} />
                  )}
                </div>
                {checked && reason === "Locked" ? (
                  <LockMark />
                ) : (
                  <span className="flex max-w-[45%] items-center gap-1 text-end text-xs text-muted-foreground">
                    {reason}
                    {checked && (
                      <svg
                        aria-hidden="true"
                        className="size-4 shrink-0 text-foreground"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                    )}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div
        role="status"
        className={
          items.length && status === "ready" ? "sr-only" : "p-2 text-xs text-muted-foreground"
        }
      >
        {message}
      </div>
      {!items.length && !tooShort && status === "ready" && props.empty}
      {status === "failed" && (
        <Button type="button" variant="outline" onClick={retry}>
          Retry
        </Button>
      )}
      {more && (
        <Button type="button" variant="ghost" onClick={loadMore}>
          Load more
        </Button>
      )}
      {onCreate && search && status === "ready" && !tooShort && (
        <Button
          type="button"
          variant="outline"
          disabled={creating || disabled}
          onClick={() => void create()}
        >
          <span className="truncate">
            {creating ? "Creating…" : (props.createLabel?.(search) ?? "Create “" + search + "”")}
          </span>
        </Button>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
