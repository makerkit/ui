import { ActiveFilters, FilterBuilder, FilterSearch } from "./builder";
import type { Filters } from "./state";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@kit/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@kit/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@kit/ui/dropdown-menu";
import { Input } from "@kit/ui/input";
import { modified, ViewError, type Definition, type SavedView, type Write } from "./views";
import type { Query } from "./query";
export interface LayoutOption<K extends string> {
  value: K;
  label: string;
  icon?: ReactNode;
  disabled?: string;
}
export function ViewSwitcher<K extends string>({
  options,
  value,
  onChange,
  compact = false,
  label = "Layout",
}: {
  options: readonly LayoutOption<K>[];
  value: K;
  onChange: (value: K) => void;
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.disabled ?? option.label}
          aria-label={option.label}
          aria-description={option.disabled}
          aria-pressed={option.value === value}
          disabled={!!option.disabled}
          onClick={() => onChange(option.value)}
          className="flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-foreground/75 hover:text-foreground disabled:opacity-60 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
        >
          {option.icon}
          {!compact || !option.icon ? option.label : null}
        </button>
      ))}
    </div>
  );
}
export interface SavedViewsProps<P> {
  views: readonly SavedView<P>[];
  activeId: string;
  query: Query;
  presentation?: P;
  onSelect: (view: SavedView<P>) => void;
  onWrite?: (request: Write<P>) => Promise<void>;
  canCreate?: boolean;
  canShare?: boolean;
  limit?: number;
  renderIcon?: (view: SavedView<P>, placement: "tab" | "manager") => ReactNode;
  label?: string;
  filters?: Filters;
  placeholder?: string;
  searchAction?: ReactNode;
}
const sections = [
  ["personal", "My views"],
  ["team", "Shared with team"],
  ["system", "Built-in views"],
] as const;
const verbs = {
  create: "Create view",
  update: "Save changes",
  delete: "Delete",
  duplicate: "Duplicate",
  rename: "Rename",
  share: "Change visibility",
  default: "Set as default",
  pin: "Toggle favorite",
  earlier: "Move earlier",
  later: "Move later",
  manage: "Manage views",
  switch: "Discard changes?",
};
type Screen = keyof typeof verbs;
export function SavedViews<P>({
  views,
  activeId,
  query,
  presentation,
  onSelect,
  onWrite,
  canCreate = false,
  canShare = false,
  limit = 50,
  label = "Saved views",
  renderIcon,
  filters,
  placeholder = "Search records…",
  searchAction,
}: SavedViewsProps<P>) {
  const active = views.find((v) => v.id === activeId);
  const dirty = active && !active.unavailable && modified(active.definition, query, presentation);
  const [screen, set] = useState<Screen>();
  const [target, choose] = useState<SavedView<P>>();
  const [name, rename] = useState("");
  const [term, search] = useState("");
  const [busy, pending] = useState(false);
  const [error, fail] = useState("");
  const [includeSearch, include] = useState(false);
  const [includeLayout, layout] = useState(true);
  const [shared, share] = useState(false);
  const manager = useRef<HTMLButtonElement>(null);
  const create = canCreate && !!onWrite;
  function open(action: Screen, view?: SavedView<P>) {
    set(action);
    choose(view);
    search("");
    fail("");
    rename(action === "duplicate" ? view?.name + " copy" : (view?.name ?? ""));
    include(view?.definition?.includeSearch ?? false);
    layout(action === "create" || view?.definition?.presentation !== undefined);
    share(view?.visibility === "team" && action !== "duplicate");
  }
  function close() {
    set(undefined);
    requestAnimationFrame(() => manager.current?.focus());
  }
  function select(view: SavedView<P>) {
    if (view.unavailable) return;
    if (dirty) {
      open("switch", view);
      return;
    }
    expand(false);
    onSelect(view);
    if (screen) close();
  }
  async function submit() {
    if (busy || !screen || screen === "manage") return;
    if (screen === "switch") {
      if (target) onSelect(target);
      expand(false);
      close();
      return;
    }
    if (!onWrite) return;
    const adding = screen === "create" || screen === "duplicate";
    const named = adding || screen === "rename";
    if (named && (!name.trim() || name.trim().length > 80))
      return fail("Enter a name of 1 to 80 characters.");
    if (
      named &&
      views.some(
        (v) =>
          (adding || v.id !== target?.id) && v.name.toLowerCase() === name.trim().toLowerCase(),
      )
    )
      return fail("That name is already in use.");
    if (adding && views.filter((v) => v.visibility !== "system").length >= limit)
      return fail("View limit reached.");
    const current: Definition<P> = {
      version: 1,
      includeSearch,
      query: { ...query, search: includeSearch ? query.search : "" },
      ...(includeLayout && presentation !== undefined ? { presentation } : {}),
    };
    pending(true);
    fail("");
    try {
      await onWrite({
        action: screen,
        ...(target ? { source: target } : {}),
        definition: screen === "update" || screen === "create" ? current : target!.definition,
        name: name.trim(),
        visibility: shared ? "team" : "personal",
      });
      expand(false);
      close();
    } catch (e) {
      fail(e instanceof ViewError ? e.message : "Could not save. Your changes are still here.");
    } finally {
      pending(false);
    }
  }
  const tabs = views
    .filter((v) => v.pinned)
    .concat(views.filter((v) => !v.pinned))
    .slice(0, 5);
  if (active && !tabs.slice(0, 4).includes(active)) tabs.splice(3, 1, active);
  function actions(view: SavedView<P>) {
    return view.actions
      .filter((action) => !view.unavailable || action === "delete" || action === "duplicate")
      .filter((action) => action !== "update" || (view.id === activeId && dirty));
  }
  const matches = views.filter((v) => v.name.toLowerCase().includes(term.trim().toLowerCase()));
  const [searching, expand] = useState(false);
  const editing =
    !!filters && (searching || dirty || !!query.search || query.where.rules.length > 0);
  const bar = useRef<HTMLDivElement>(null);
  function startSearch() {
    expand(true);
    requestAnimationFrame(() =>
      bar.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus(),
    );
  }
  const readOnly = active?.visibility === "team" && !active.actions.includes("update");
  const tab = !editing && active ? tabs.indexOf(active) : -1;
  let hideName = "";
  if (tab >= 0 && tab < 4) hideName = tab < 2 ? "@xl:hidden" : "@3xl:hidden";
  const naming = screen === "create" || screen === "duplicate" || screen === "rename";
  const submitLabel = screen === "switch" ? "Discard changes" : screen && verbs[screen];
  return (
    <div ref={bar} className="@container min-w-0 flex-1 basis-60">
      <nav aria-label={label} className="flex min-w-0 flex-wrap items-center gap-1.5">
        {!editing && (
          <div className="hidden min-w-0 items-center gap-0.5 @xl:flex">
            {tabs.slice(0, 4).map((v, i) => (
              <button
                type="button"
                className={
                  "h-8 max-w-48 truncate rounded-lg px-3 text-[13px] font-medium text-foreground/75 hover:bg-muted/70 hover:text-foreground disabled:opacity-60 aria-[current=page]:bg-muted aria-[current=page]:text-foreground " +
                  (i >= 2 ? "hidden @3xl:block" : "")
                }
                key={v.id}
                aria-current={v.id === activeId ? "page" : undefined}
                onClick={() => select(v)}
                disabled={!!v.unavailable}
                title={v.unavailable ?? v.description ?? v.name}
              >
                {renderIcon?.(v, "tab") ?? v.icon}
                {v.name}
                {v.pinned && " ★"}
              </button>
            ))}
          </div>
        )}
        <span
          className={
            "relative flex h-8 max-w-48 min-w-0 items-center gap-1.5 rounded-lg ps-2.5 pe-8 text-[13px] font-medium hover:bg-muted " +
            (editing ? "bg-muted" : "bg-muted @xl:bg-transparent")
          }
        >
          <span className={"truncate " + hideName}>
            {active?.name ?? "Choose view"}
          </span>
          {dirty && (
            <span
              role="status"
              aria-label="Modified"
              title="Modified"
              className="size-1.5 shrink-0 rounded-full bg-foreground"
            />
          )}
          <button
            ref={manager}
            type="button"
            aria-label="Manage views"
            aria-description={active?.name ?? "Choose view"}
            title="Manage views"
            aria-haspopup="dialog"
            className="absolute inset-0 flex items-center justify-end rounded-lg pe-2.5"
            onClick={() => open("manage")}
          >
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="m4 6 4 4 4-4" />
            </svg>
          </button>
        </span>
        {readOnly && <span className="text-xs text-foreground/75">Team · Read only</span>}
        {(!editing || (!!query.search && !dirty)) && create && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Create view"
            onClick={() => open("create")}
          >
            ＋
          </Button>
        )}
        {filters &&
          (editing ? (
            <div
              className="order-last flex min-w-0 flex-1 basis-full flex-wrap items-center gap-1 rounded-lg border bg-background px-1 py-px focus-within:border-ring [&_[data-filter-trigger]]:h-6 [&_[data-filter-trigger]]:border-0 [&_[data-filter-trigger]]:py-0 [&_[data-filter-trigger]]:shadow-none @2xl:order-none @2xl:basis-64"
              onKeyDown={(e) => {
                if (
                  e.key === "Escape" &&
                  !e.defaultPrevented &&
                  e.target instanceof HTMLInputElement
                )
                  expand(false);
              }}
            >
              <FilterSearch filters={filters} placeholder={placeholder} inline />
              <ActiveFilters filters={filters} inline />
              <FilterBuilder filters={filters} label="Add filter" />
            </div>
          ) : (
            <Button
              type="button"
              className="ms-auto gap-1.5 text-xs"
              size="sm"
              variant="outline"
              onClick={startSearch}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
              Search and filter
            </Button>
          ))}
        {searchAction}
        {editing && !dirty && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              expand(false);
              filters?.apply({ ...query, search: "", where: { match: "all", rules: [] } });
            }}
          >
            {query.search || query.where.rules.length ? "Clear" : "Cancel"}
          </Button>
        )}
        {dirty && active && (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                expand(false);
                onSelect(active);
              }}
            >
              Reset
            </Button>
            {create && (
              <Button
                size="sm"
                variant={active.actions.includes("update") ? "outline" : "default"}
                onClick={() => open("create")}
              >
                Save as
              </Button>
            )}
            {onWrite && active.actions.includes("update") && (
              <Button size="sm" onClick={() => open("update", active)}>
                Save
              </Button>
            )}
          </>
        )}
      </nav>
      {(!active || active.unavailable) && (
        <p role="alert" className="text-sm">
          {active?.unavailable ?? "View no longer available"}
        </p>
      )}
      <Dialog
        open={!!screen}
        onOpenChange={(show) => {
          if (!show && !busy) close();
        }}
      >
        {screen && (
          <DialogContent
            className={
              screen === "manage"
                ? "max-h-[min(85dvh,36rem)] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-md"
                : "max-h-[90dvh] overflow-y-auto p-5 sm:max-w-lg"
            }
          >
            <DialogTitle className={screen === "manage" ? "px-4 py-3 text-base" : "pe-6"}>
              {verbs[screen]}
            </DialogTitle>
            {screen === "manage" ? (
              <>
                <div className="relative mx-4">
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  >
                    <circle cx="10.5" cy="10.5" r="7" />
                    <path d="m16 16 5 5" />
                  </svg>
                  <Input
                    autoFocus
                    type="search"
                    className="h-9 bg-muted/40 ps-9 focus-visible:ring-1"
                    placeholder="Find a view…"
                    aria-label="Find a view"
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
                <div className="min-h-0 space-y-3 overflow-y-auto px-2.5 py-3">
                  {sections.map(([visibility, heading]) => {
                    const list = matches.filter((view) => view.visibility === visibility);
                    if (!list.length) return null;
                    return (
                      <section key={visibility} aria-label={heading}>
                        <h3 className="flex items-center gap-2 px-2 pb-1.5 text-xs font-medium text-muted-foreground">
                          {heading}
                          <span className="rounded-md bg-muted px-1.5 text-[11px] tabular-nums text-foreground/75">
                            {list.length}
                          </span>
                        </h3>
                        {list.map((view) => {
                          const current = view.id === activeId;
                          const commands = actions(view);
                          const favorite = view.pinned ? "Remove favorite" : "Add to favorites";
                          return (
                            <div
                              key={view.id}
                              className={
                                "group/view flex items-center rounded-lg pe-1 " +
                                (current
                                  ? "bg-muted"
                                  : "hover:bg-muted/60 focus-within:bg-muted/60")
                              }
                            >
                              <button
                                type="button"
                                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm font-medium disabled:opacity-65"
                                disabled={!!view.unavailable}
                                aria-current={current ? "page" : undefined}
                                onClick={() => select(view)}
                              >
                                <span aria-hidden className="shrink-0">
                                  {renderIcon?.(view, "manager") ?? view.icon ?? (
                                    <span className="grid size-7 place-items-center rounded-lg border bg-background text-xs font-semibold uppercase text-foreground/75">
                                      {view.name.slice(0, 1)}
                                    </span>
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate" title={view.name}>
                                    {view.name}
                                  </span>
                                  {(view.unavailable || view.description) && (
                                    <span className="block text-xs font-normal text-muted-foreground">
                                      {view.unavailable ?? view.description}
                                    </span>
                                  )}
                                </span>
                                {view.pinned && (
                                  <span
                                    aria-label="Favorite"
                                    className="text-amber-600 dark:text-amber-400"
                                  >
                                    ★
                                  </span>
                                )}
                                {view.isDefault && (
                                  <span className="text-xs text-muted-foreground">Default</span>
                                )}
                                {current && (
                                  <svg
                                    aria-hidden
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="size-4 shrink-0"
                                  >
                                    <path d="m5 12 4 4 10-10" />
                                  </svg>
                                )}
                              </button>
                              {onWrite && commands.length > 0 && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    aria-label={"Manage " + view.name}
                                    className={
                                      "grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground aria-expanded:bg-background aria-expanded:text-foreground " +
                                      (current
                                        ? ""
                                        : "pointer-fine:opacity-0 group-hover/view:opacity-100 group-focus-within/view:opacity-100 aria-expanded:opacity-100")
                                    }
                                  >
                                    <svg
                                      aria-hidden
                                      className="size-4"
                                      viewBox="0 0 16 16"
                                      fill="currentColor"
                                    >
                                      <circle cx="2.5" cy="8" r="1.4" />
                                      <circle cx="8" cy="8" r="1.4" />
                                      <circle cx="13.5" cy="8" r="1.4" />
                                    </svg>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-44">
                                    {commands.map((action) => (
                                      <DropdownMenuItem
                                        key={action}
                                        variant={action === "delete" ? "destructive" : "default"}
                                        onClick={() => open(action, view)}
                                      >
                                        {action === "pin" ? favorite : verbs[action]}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          );
                        })}
                      </section>
                    );
                  })}
                  {!matches.length && (
                    <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                      No matching views
                    </p>
                  )}
                </div>
                {create && (
                  <div className="border-t p-2">
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-2.5"
                      onClick={() => open("create")}
                    >
                      <svg
                        aria-hidden
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        className="size-4"
                      >
                        <path d="M8 2v12M2 8h12" />
                      </svg>
                      Create view
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <form
                className="grid gap-4 text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                {screen === "switch" && (
                  <p>Discard your changes and open {name}?</p>
                )}
                {naming && (
                  <label className="grid gap-1.5 font-medium">
                    Name
                    <Input
                      autoFocus
                      value={name}
                      placeholder="High-value opportunities"
                      maxLength={80}
                      onChange={(e) => rename(e.target.value)}
                    />
                  </label>
                )}
                {!naming && screen !== "switch" && (
                  <p className="break-words">
                    {verbs[screen]} · {name}
                    {target?.visibility === "team" ? " · Shared with your team" : ""}
                  </p>
                )}
                {(screen === "create" || screen === "update") && (
                  <fieldset className="grid gap-3 rounded-lg bg-muted/50 p-3">
                    <p className="font-medium">Filters and sorting</p>
                    {presentation !== undefined && (
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={includeLayout}
                          onChange={(e) => layout(e.target.checked)}
                        />
                        Include layout and display settings
                      </label>
                    )}
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeSearch}
                        onChange={(e) => include(e.target.checked)}
                      />
                      Include search text
                    </label>
                  </fieldset>
                )}
                {(screen === "share" || (canShare && screen === "create")) && (
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={shared}
                      onChange={(e) => share(e.target.checked)}
                    />
                    Share with my team
                  </label>
                )}
                {error && (
                  <p role="alert" className="text-destructive">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" disabled={busy} variant="outline" onClick={close}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={busy}
                    variant={screen === "delete" ? "destructive" : "default"}
                  >
                    {busy ? "Saving…" : submitLabel}
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
