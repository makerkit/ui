import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@kit/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@kit/ui/dialog";
import { Input } from "@kit/ui/input";
import { Editor, Picker, Summary } from "./options";
import {
  allowed,
  emptyQuery,
  operatorLabels,
  queryKey,
  validateCondition,
  type Schema,
  type Condition,
  type Group,
} from "./query";
import { at, groups, put, remove, type Path } from "./tree";
import type { Filters } from "./state";
type Props = { filters: Filters };
export function FilterSearch({
  filters,
  placeholder = "Search records…",
  delay = 240,
  inline = false,
}: Props & { placeholder?: string; delay?: number; inline?: boolean }) {
  const external = filters.query.search;
  const [draft, set] = useState(external);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = queryKey(filters.query);
  useEffect(() => {
    set(external);
    return () => clearTimeout(timer.current);
  }, [external, key, filters.context]);
  function search(text: string, wait: number) {
    clearTimeout(timer.current);
    set(text);
    const commit = () => filters.apply({ ...filters.query, search: text });
    if (wait) timer.current = setTimeout(commit, wait);
    else commit();
  }
  return (
    <div className={inline ? "relative min-w-36 flex-1" : "relative w-52 max-w-full"}>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-foreground/75"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="10" cy="10" r="7" />
        <path d="m15 15 6 6" />
      </svg>
      <Input
        type="search"
        maxLength={512}
        value={draft}
        aria-label={placeholder.replace(/…$/, "")}
        placeholder={placeholder}
        className={
          inline
            ? "h-7 border-none ps-8 shadow-none focus-visible:ring-0 md:text-sm"
            : "ps-8 md:text-xs"
        }
        onKeyDown={(e) => {
          if (e.key === "Enter") search(draft, 0);
          if (e.key === "Escape") search("", 0);
        }}
        onChange={(e) => search(e.target.value, delay)}
      />
    </div>
  );
}
function fieldIcon(field: Schema) {
  if (["number", "percentage", "currency"].includes(field.type))
    return { number: "#", percentage: "%", currency: "$" }[
      field.type as "number" | "percentage" | "currency"
    ];
  if (field.type.startsWith("date")) return "▦";
  if (["user", "relation"].includes(field.type)) return "@";
  return field.type === "text" ? "T" : "◉";
}
function RuleLabel({ filters, rule }: Props & { rule: Condition }) {
  const field = filters.fields.find((f) => f.id === rule.field);
  if (!field) return <>Unavailable field</>;
  return (
    <>
      <span className="font-medium">{field.label}</span>{" "}
      <span className="opacity-75">{operatorLabels[rule.operator]}</span>{" "}
      <Summary field={field} rule={rule} />
    </>
  );
}
function Fields({
  filters,
  choose,
  shortcut,
}: Props & { choose: (field: Schema) => void; shortcut: (rule: Condition) => void }) {
  const [term, set] = useState("");
  const list = filters.fields.filter((f) =>
    f.label.toLowerCase().includes(term.toLowerCase().trim()),
  );
  const categories = new Map<string, Schema[]>();
  for (const f of list) {
    const key = f.frequent ? "Frequently used" : (f.group ?? "Properties");
    const fields = categories.get(key) ?? [];
    fields.push(f);
    categories.set(key, fields);
  }
  return (
    <div
      className="grid min-h-0 gap-2"
      onKeyDown={(event) => {
        const buttons = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"),
        );
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
          event.preventDefault();
          buttons[0]?.click();
        }
        if (["ArrowDown", "ArrowUp"].includes(event.key)) {
          event.preventDefault();
          let index = buttons.indexOf(event.target as HTMLButtonElement);
          if (index < 0 && event.key === "ArrowUp") index = 0;
          buttons[
            (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length
          ]?.focus();
        }
      }}
    >
      <Input
        autoFocus
        placeholder="Search properties…"
        aria-label="Search properties"
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      <div className="max-h-[48dvh] overflow-y-auto">
        {!term && !!filters.shortcuts?.length && (
          <div className="flex flex-wrap gap-1 pt-1">
            {filters.shortcuts.map((item) => (
              <Button
                key={item.label}
                size="sm"
                type="button"
                variant="outline"
                onClick={() => shortcut(item.rule)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}
        {Array.from(categories)
          .sort(([a], [b]) => Number(b === "Frequently used") - Number(a === "Frequently used"))
          .map(([name, fields]) => (
            <div key={name}>
              <p className="px-2 pt-3 pb-1 text-xs font-medium text-foreground/75">{name}</p>
              {fields?.map((f) => (
                <button
                  type="button"
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-start text-sm hover:bg-muted focus-visible:bg-muted disabled:opacity-60"
                  disabled={!!f.disabled}
                  key={f.id}
                  onClick={() => choose(f)}
                >
                  <span aria-hidden className="w-4 shrink-0 text-center text-foreground/75">
                    {filters.decorators?.icon?.(f) ?? fieldIcon(f)}
                  </span>
                  <span className="min-w-0 truncate" title={f.label}>
                    {f.label}
                  </span>
                  <span className="ms-auto text-xs text-foreground/75" aria-hidden={!f.disabled}>
                    {f.disabled ?? "›"}
                  </span>
                </button>
              ))}
            </div>
          ))}
        {!list.length && (
          <p role="status" className="p-5 text-center text-sm">
            No matching properties
          </p>
        )}
      </div>
    </div>
  );
}
function groupName(path: Path) {
  return path.length ? "Group " + path.map((i) => i + 1).join(".") : "Main group";
}
function GroupEditor({
  filters,
  draft,
  change,
  edit,
  path = [],
}: Props & {
  draft: Group;
  change: (operation: (next: Group) => void) => void;
  edit: (path: Path, rule?: Condition) => void;
  path?: Path;
}) {
  const group = at(draft, path);
  const locations = groups(draft);
  const nested = !filters.limits?.flat;
  return (
    <section
      className={path.length ? "min-w-0 rounded-lg border bg-muted/30 p-2" : "min-w-0"}
      aria-label={groupName(path)}
    >
      <div className="flex flex-wrap items-center gap-2 pb-2 text-xs">
        <span className="font-medium">{groupName(path)}</span>
        {nested && (
          <Picker
            label={"Match " + groupName(path)}
            value={group.match}
            items={[
              { value: "all", label: "Match all · AND" },
              { value: "any", label: "Match any · OR" },
            ]}
            change={(v) =>
              change((root) => {
                at(root, path).match = v === "all" ? "all" : "any";
              })
            }
          />
        )}
        {!!path.length && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ms-auto"
            onClick={() => change((root) => remove(root, path))}
          >
            Remove group
          </Button>
        )}
      </div>
      <div className="grid gap-2">
        {group.rules.map((rule, i) => {
          const location = [...path, i];
          return "rules" in rule ? (
            <GroupEditor
              key={i}
              filters={filters}
              draft={draft}
              change={change}
              edit={edit}
              path={location}
            />
          ) : (
            <div
              key={i}
              className="flex min-w-0 flex-wrap items-center gap-1 rounded-md border bg-background p-1 text-xs"
            >
              <button
                type="button"
                className="min-w-0 flex-1 basis-36 truncate rounded p-2 text-start hover:bg-muted"
                onClick={() => edit(location, rule)}
              >
                <RuleLabel filters={filters} rule={rule} />
              </button>
              {locations.length > 1 && (
                <Picker
                  label="Move condition to group"
                  items={locations.map((p) => ({ label: groupName(p), value: JSON.stringify(p) }))}
                  value={JSON.stringify(path)}
                  change={(v) =>
                    change((root) => {
                      at(root, JSON.parse(v)).rules.push(rule);
                      remove(root, location);
                    })
                  }
                />
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  change((root) => at(root, path).rules.splice(i + 1, 0, structuredClone(rule)))
                }
              >
                Duplicate
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Remove condition"
                onClick={() => change((root) => remove(root, location))}
              >
                ×
              </Button>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => edit([...path, group.rules.length])}
        >
          + Condition
        </Button>
        {nested && path.length < (filters.limits?.depth ?? 3) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => change((root) => at(root, path).rules.push({ match: "any", rules: [] }))}
          >
            + Group
          </Button>
        )}
      </div>
    </section>
  );
}
interface Session {
  draft: Group;
  advanced: boolean;
  path?: Path;
  rule?: Condition;
  original: string;
}
const activeFilterSize = "h-7 rounded-md";

function Builder({
  filters,
  children,
  path,
  rule,
  advanced = false,
  chip = false,
}: Props & {
  children: ReactNode;
  path?: Path;
  rule?: Condition;
  advanced?: boolean;
  chip?: boolean;
}) {
  const [session, set] = useState<Session>();
  const [error, fail] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const active = session?.rule;
  const field = filters.fields.find((f) => f.id === active?.field);
  const editing = !!session?.path;
  const complex = session?.advanced && !editing;
  const triggerSize = advanced ? activeFilterSize : "h-8 rounded-lg";
  function close() {
    set(undefined);
    fail("");
    requestAnimationFrame(() => trigger.current?.focus());
  }
  function overview(draft: Group) {
    set({ draft, advanced: true, original: session?.original ?? queryKey(filters.query) });
    fail("");
  }
  function changeOperator(value: string) {
    if (!session || !field) return;
    const operator = allowed(field).find((op) => op === value);
    if (!operator) return;
    set({ ...session, rule: { field: field.id, operator, values: [] } });
    fail("");
  }
  function submit() {
    if (!session) return;
    try {
      if (session.original !== queryKey(filters.query))
        throw Error("Filters changed. Reopen this editor.");
      const draft = structuredClone(session.draft);
      if (session.path) {
        put(draft, session.path, validateCondition(active, filters.fields));
        if (session.advanced) return overview(draft);
      }
      filters.apply({ ...filters.query, where: draft });
      close();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check the values");
    }
  }
  return (
    <>
      <button
        ref={trigger}
        data-filter-trigger=""
        type="button"
        className={
          "cursor-pointer transition-colors duration-100 hover:bg-foreground/10 active:bg-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-expanded:bg-primary aria-expanded:text-primary-foreground motion-reduce:transition-none " +
          (chip
            ? "min-w-0 truncate rounded-s-md px-2.5 text-start"
            : "inline-flex shrink-0 items-center gap-1.5 border bg-background px-2.5 text-xs font-medium shadow-xs " +
              triggerSize)
        }
        aria-haspopup="dialog"
        aria-expanded={!!session}
        onClick={() => {
          const draft = structuredClone(filters.query.where);
          set({
            draft,
            advanced,
            original: queryKey(filters.query),
            ...(advanced ? {} : { path: path ?? [draft.rules.length] }),
            ...(rule ? { rule } : {}),
          });
        }}
      >
        {children}
      </button>
      <Dialog
        open={!!session}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        {session && (
          <DialogContent
            showCloseButton={!field}
            className={
              "max-h-[90dvh] max-w-[calc(100vw-1.5rem)] gap-4 overflow-y-auto p-4 " +
              (complex ? "sm:max-w-2xl" : "sm:max-w-sm")
            }
          >
            {field && active ? (
              <div className="flex min-w-0 items-center gap-2">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="-ms-1 size-8 self-start"
                  aria-label="Change field"
                  title="Change field"
                  onClick={() => {
                    const { rule, ...rest } = session;
                    void rule;
                    set(rest);
                    fail("");
                  }}
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-[18px] rtl:rotate-180"
                  >
                    <path d="M20 12H4m7-7-7 7 7 7" />
                  </svg>
                </Button>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <DialogTitle
                    className="line-clamp-2 min-w-0 text-base leading-tight wrap-anywhere"
                    title={field.label}
                  >
                    {field.label}
                  </DialogTitle>

                  <Picker
                    inline
                    label="Operator"
                    value={active.operator}
                    items={allowed(field).map((value) => ({
                      value,
                      label: operatorLabels[value],
                    }))}
                    change={changeOperator}
                  />
                </div>
              </div>
            ) : (
              <DialogTitle className="truncate pe-8 text-base">
                {complex ? "Advanced filter" : active ? "Unavailable field" : "Filter by"}
              </DialogTitle>
            )}
            <form
              className="grid min-w-0 gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {complex ? (
                <GroupEditor
                  filters={filters}
                  draft={session.draft}
                  change={(fn) => {
                    const copy = structuredClone(session.draft);
                    fn(copy);
                    overview(copy);
                  }}
                  edit={(path, rule) => set({ ...session, path, ...(rule ? { rule } : {}) })}
                />
              ) : field && active ? (
                <>
                  {active.operator === "during" && (
                    <div className="flex gap-2 empty:hidden">
                      {(["on", "between"] as const).map((op) =>
                        allowed(field).includes(op) ? (
                          <Button
                            key={op}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 flex-1 gap-1.5"
                            onClick={() => changeOperator(op)}
                          >
                            <svg
                              aria-hidden
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              className="size-4"
                            >
                              <rect x="3" y="5" width="18" height="16" rx="3" />
                              <path d="M7 3v4m10-4v4M3 10h18" />
                              <path d={op === "on" ? "M8 15h1" : "M8 15h8"} strokeWidth="3" />
                            </svg>
                            {op === "on" ? "Custom date" : "Custom range"}
                          </Button>
                        ) : null,
                      )}
                    </div>
                  )}
                  <Editor
                    key={field.id + active.operator}
                    field={field}
                    condition={active}
                    decorators={filters.decorators ?? {}}
                    change={(values) => {
                      set({ ...session, rule: { ...active, values } });
                      fail("");
                    }}
                  />
                </>
              ) : (
                <Fields
                  filters={filters}
                  shortcut={(rule) => {
                    const draft = structuredClone(session.draft);
                    put(draft, session.path!, rule);
                    if (session.advanced) return overview(draft);
                    try {
                      filters.apply({ ...filters.query, where: draft });
                      close();
                    } catch {
                      fail("This shortcut is unavailable.");
                    }
                  }}
                  choose={(f) => {
                    set({
                      ...session,
                      rule: { field: f.id, operator: allowed(f)[0]!, values: [] },
                    });
                    fail("");
                  }}
                />
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 border-t pt-3">
                {!active && !session.advanced && !filters.limits?.flat && (
                  <Button
                    type="button"
                    className="me-auto"
                    variant="ghost"
                    size="sm"
                    onClick={() => overview(session.draft)}
                  >
                    Advanced filter
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => (session.advanced && editing ? overview(session.draft) : close())}
                >
                  Cancel
                </Button>
                {(active || complex) && (
                  <Button type="submit" size="sm">
                    {session.advanced && editing ? "Done" : "Apply"}
                  </Button>
                )}
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
export function FilterBuilder({ filters, label = "Filter" }: Props & { label?: string }) {
  return (
    <Builder key={filters.context} filters={filters}>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        className="size-4"
      >
        <path d="M2 5h16M5 10h10M8 15h4" />
      </svg>
      {label}
    </Builder>
  );
}
export function QuickFilter({
  filters,
  rule,
  children,
}: Props & { rule: Condition; children: ReactNode }) {
  const { query } = filters;
  const full = query.where.rules.length >= (filters.limits?.conditions ?? 30);
  const index = query.where.rules.findIndex(
    (r) =>
      !("rules" in r) &&
      r.field === rule.field &&
      r.operator === rule.operator &&
      JSON.stringify(r.values) === JSON.stringify(rule.values),
  );
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-xs aria-pressed:bg-muted"
      aria-pressed={index !== -1}
      disabled={query.where.match === "any" || (full && index < 0)}
      onClick={() => {
        const where = structuredClone(query.where);
        if (index === -1) where.rules.push(rule);
        else remove(where, [index]);
        filters.apply({ ...query, where });
      }}
    >
      {children}
    </Button>
  );
}
export function ActiveFilters({
  filters,
  inline = false,
  chipsOnly = false,
}: Props & { inline?: boolean; chipsOnly?: boolean }) {
  const { query } = filters;
  if (!query.where.rules.length) return null;
  if (!chipsOnly && inline && query.where.rules.length > 2)
    return (
      <Builder key={filters.context} filters={filters} advanced>
        {query.where.rules.length} filters · {query.where.match === "all" ? "AND" : "OR"}
      </Builder>
    );
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
      {query.where.rules.map((rule, index) => (
        <div
          key={JSON.stringify([filters.context, index])}
          className="flex min-w-0 max-w-full items-center gap-1"
        >
          {index > 0 && query.where.match === "any" && (
            <span className="text-foreground/75">or</span>
          )}
          <div className={"flex min-w-0 max-w-64 items-stretch bg-muted " + activeFilterSize}>
            {"rules" in rule ? (
              <Builder filters={filters} advanced chip>
                {rule.match === "any" ? "Any" : "All"} of {rule.rules.length} conditions
              </Builder>
            ) : (
              <Builder filters={filters} path={[index]} rule={rule} chip>
                <RuleLabel filters={filters} rule={rule} />
              </Builder>
            )}
            <button
              type="button"
              className="grid min-w-6 cursor-pointer place-items-center rounded-e-md text-foreground/70 transition-colors duration-100 hover:bg-destructive/10 hover:text-destructive active:bg-destructive/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
              aria-label={
                "Remove " +
                ("rules" in rule
                  ? "group"
                  : (filters.fields.find((f) => f.id === rule.field)?.label ?? "condition"))
              }
              onClick={() => {
                const where = structuredClone(query.where);
                remove(where, [index]);
                filters.apply({ ...query, where });
              }}
            >
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="size-3.5"
              >
                <path d="m4 4 8 8m0-8-8 8" />
              </svg>
            </button>
          </div>
        </div>
      ))}
      {!chipsOnly && !inline && (
        <Builder filters={filters} advanced>
          Edit filters
        </Builder>
      )}
      {!chipsOnly && (!inline || query.where.rules.length > 1) && (
        <Button
          size="sm"
          variant="ghost"
          className={"text-xs text-foreground/75 " + activeFilterSize}
          onClick={() => filters.apply({ ...query, where: emptyQuery().where })}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
