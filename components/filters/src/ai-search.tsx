import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@kit/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@kit/ui/dialog";
import { Input } from "@kit/ui/input";
import { ActiveFilters } from "./builder";
import { queryKey, validateFilters, type Group, type Query } from "./query";
import type { Filters } from "./state";

export interface AiSearchProps {
  filters: Filters;
  suggestions?: readonly string[];
  placeholder?: string;
  description?: string;
  /** Return the proposed filter group, or null for a prompt that needs clarification. */
  onSearch: (request: {
    prompt: string;
    current: Group;
    signal: AbortSignal;
  }) => Promise<Group | null>;
}

export function AiSearch(props: AiSearchProps) {
  const { filters } = props;
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <SearchSession
      trigger={trigger}
      key={JSON.stringify([filters.context, queryKey(filters.query)])}
      {...props}
    />
  );
}

function SearchSession({
  trigger,
  filters,
  suggestions,
  placeholder = "Describe the records you want…",
  description,
  onSearch,
}: AiSearchProps & { trigger: RefObject<HTMLButtonElement | null> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Query>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  function reset(value: string) {
    request.current?.abort();
    setBusy(false);
    setText(value);
    setError("");
    setPreview(undefined);
  }
  function close() {
    reset("");
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  async function search(value: string) {
    const prompt = value.trim();
    if (!prompt) return;
    reset(prompt);
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setBusy(true);
    try {
      const where = await onSearch({
        prompt,
        current: structuredClone(filters.query.where),
        signal,
      });
      if (signal.aborted) return;
      if (!where) {
        setError("No matching filters. Try a different description.");
        return;
      }
      const next = validateFilters({ ...filters.query, where }, filters.fields, filters.limits);
      if (!next.where.rules.length) throw Error("Empty result");
      setPreview(next);
    } catch {
      if (!signal.aborted) setError("Couldn’t build valid filters. Try again.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        size="sm"
        variant="ghost"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="gap-1.5 px-2 text-xs hover:bg-violet-500/10 aria-expanded:bg-violet-500/10"
        onClick={() => setOpen(true)}
      >
        <svg
          aria-hidden
          className="size-4 text-violet-600 dark:text-violet-400"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3M19 0Q19.5 4.5 24 5Q19.5 5.5 19 10Q18.5 5.5 14 5Q18.5 4.5 19 0" />
        </svg>
        Ask AI
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) close();
        }}
      >
        <DialogContent className="max-h-[90dvh] gap-4 overflow-y-auto p-5 sm:max-w-lg">
          <DialogTitle className="text-base">Ask AI</DialogTitle>
          <div className="flex min-w-0 items-center gap-1 rounded-xl border bg-background p-1 shadow-xs focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/15">
            <Input
              autoFocus
              ref={input}
              aria-label="Describe filters"
              placeholder={placeholder}
              value={text}
              maxLength={512}
              className="min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
              onChange={(event) => reset(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (!busy) void search(text);
                }
              }}
            />
            <Button
              type="button"
              size="icon-sm"
              aria-label="Generate filters"
              disabled={busy || !text.trim()}
              onClick={() => void search(text)}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-4"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              >
                <path d="M12 20V4m-7 7 7-7 7 7" />
              </svg>
            </Button>
          </div>
          {busy && (
            <p role="status" className="text-sm text-muted-foreground motion-safe:animate-pulse">
              Building filters…
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {preview ? (
            <>
              <div className="grid gap-2">
                <p role="status" className="text-xs font-medium text-muted-foreground">
                  Match {preview.where.match}
                </p>
                <ActiveFilters
                  chipsOnly
                  filters={{
                    ...filters,
                    query: preview,
                    apply: (next) => setPreview(next.where.rules.length ? next : undefined),
                  }}
                />
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <Button type="button" size="sm" variant="ghost" onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    filters.apply(preview);
                    close();
                  }}
                >
                  Apply filters
                </Button>
              </div>
            </>
          ) : (
            !busy &&
            !!suggestions?.length && (
              <div className="grid gap-0.5">
                <p className="mb-1 text-xs font-medium text-muted-foreground">Try asking</p>
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted"
                    onClick={() => {
                      input.current?.focus();
                      void search(item);
                    }}
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 16 16"
                      className="size-4 shrink-0 text-muted-foreground"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      fill="none"
                    >
                      <path d="M3 13 13 3M4 3h9v9" />
                    </svg>
                    {item}
                  </button>
                ))}
              </div>
            )
          )}
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
