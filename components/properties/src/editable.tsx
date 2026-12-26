import { useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import { Button } from "@kit/ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "@kit/ui/popover";
import type { FieldProps, Save, RuntimeField, Editing } from "./types";
import { editable, equalValue, validateProperty } from "./model";
import { useSession, useCanonical, defaults } from "./session";
import { Property } from "./layout";
import { DisplayValue } from "./value";
import { Editor } from "./editor";

type Writer<P> = P extends { value: infer T }
  ? P & {
      onSave: Save<T>;
      commit?: P extends { type: "select" | "status" | "boolean" }
        ? "immediate" | "explicit"
        : "explicit";
    }
  : never;
type Options = Editing & { presentation?: "inline" | "popover"; actions?: ReactNode };
export type EditablePropertyProps<V> = Writer<FieldProps<V>> & Options;
type Props = RuntimeField &
  Options & { value: unknown; onSave: Save<unknown>; commit?: "immediate" | "explicit" };
import type { BuiltInProps, InputValue, Kind } from "./types";
export function EditableProperty<K extends Kind["type"], C extends boolean = false>(
  props: BuiltInProps<K, C> &
    Options & {
      onSave: Save<InputValue<NoInfer<K>, NoInfer<C>>>;
      commit?: K extends "status" | "select" | "boolean" ? "immediate" | "explicit" : "explicit";
    },
): React.ReactElement | null;
export function EditableProperty<V>(
  props: Extract<EditablePropertyProps<V>, { type: "custom" }>,
): React.ReactElement | null;
export function EditableProperty(props: unknown) {
  if ((props as Props).hidden) return null;
  const p = props as unknown as Props;
  if (!editable(p))
    return (
      <Property {...p}>
        <DisplayValue {...p} />
      </Property>
    );
  return <Inline key={JSON.stringify([p.scopeKey, p.type])} field={p} />;
}
type Snapshot = { value: unknown; version: Editing["version"] };
function Inline({ field: p }: { field: Props }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, toggle] = useState(false);
  const equal = p.equals ?? ((a, b) => equalValue(p.type, a, b));
  const { current, accept } = useCanonical(p.value, p.version, equal);
  function close() {
    toggle(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const edit = (p.labels?.edit ?? defaults.edit) + " " + p.label;
  const form = open ? (
    <InlineDraft
      field={p}
      snapshot={current}
      equal={equal}
      close={close}
      accept={(next) => {
        accept(next);
        close();
      }}
    />
  ) : null;
  const button = (
    <Button
      ref={trigger}
      variant="ghost"
      size="sm"
      type="button"
      aria-label={edit}
      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
      onClick={() => toggle(true)}
    >
      <svg
        aria-hidden
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      >
        <path d="M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4" />
      </svg>
    </Button>
  );
  const popover = p.presentation === "popover";
  return (
    <Property {...p} description={open ? undefined : p.description}>
      {open && !popover ? (
        form
      ) : (
        <div className="-mx-1 flex min-h-8 min-w-0 items-center rounded-md ps-1 hover:bg-muted/60 focus-within:bg-muted/60">
          <div className="min-w-0 flex-1">
            <DisplayValue {...p} value={current.value} />
          </div>
          {popover ? (
            <Popover
              open={open}
              onOpenChange={(next) => {
                if (next) toggle(true);
              }}
            >
              <PopoverTrigger render={button} />
              <PopoverContent
                aria-label={edit}
                align="end"
                className="w-80 max-w-[calc(100vw-1.5rem)] p-3"
              >
                {form}
              </PopoverContent>
            </Popover>
          ) : (
            button
          )}
        </div>
      )}
    </Property>
  );
}
export function editKeys(event: KeyboardEvent, save: () => void, cancel: () => void) {
  if (
    event.nativeEvent.isComposing ||
    event.nativeEvent.keyCode === 229 ||
    event.defaultPrevented ||
    !event.currentTarget.contains(event.target as Node)
  )
    return;
  const target = event.target as HTMLElement;
  if (
    event.key === "Escape" ||
    (event.key === "Enter" && target.matches('input:not([type="checkbox"]):not([role="combobox"])'))
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") cancel();
    else save();
  }
}
function InlineDraft({
  field: p,
  snapshot,
  close,
  equal,
  accept,
}: {
  field: Props;
  snapshot: Snapshot;
  close: () => void;
  equal: (a: unknown, b: unknown) => boolean;
  accept: (next: Snapshot) => void;
}) {
  const [draft, set] = useState(snapshot.value);
  const [parseError, invalid] = useState<string>();
  const session = useSession({
    ...p,
    ...snapshot,
    equal,
    accept,
    validate: async (next) => {
      const message =
        parseError || validateProperty(p, next, snapshot.value) || (await p.validate?.(next));
      if (message) return { ok: false, message };
    },
    write: async (next, context) => p.onSave(next, context),
  });
  const { labels, pending, blocked, message } = session;
  function submit(next: unknown) {
    if (pending || blocked) return;
    if (equal(next, session.original) && !parseError) {
      close();
      return;
    }
    void session.save(next);
  }
  const error = message || (session.failure ? labels.failed : undefined);
  return (
    <div
      ref={session.root}
      data-interactive=""
      data-no-drag=""
      className="grid min-w-0 gap-2"
      aria-busy={pending}
      onKeyDown={(e) =>
        editKeys(
          e,
          () => submit(draft),
          () => {
            if (!pending) close();
          },
        )
      }
    >
      <fieldset className="min-w-0" disabled={pending} inert={pending}>
        <Editor
          {...p}
          value={draft}
          autoFocus
          error={blocked ? undefined : error}
          onDraftError={(message) => {
            invalid(message);
            session.edit();
          }}
          onChange={(next) => {
            if (pending) return;
            set(next);
            session.edit();
            if (p.commit === "immediate") submit(next);
          }}
        />
      </fieldset>
      {blocked && (
        <p tabIndex={-1} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-1">
        {blocked ? (
          <Button type="button" size="sm" disabled={pending} onClick={() => void session.reload()}>
            {labels.reload}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={pending || !!parseError}
            onClick={() => submit(draft)}
          >
            {pending ? labels.saving : session.failure ? labels.retry : labels.save}
          </Button>
        )}
        <Button variant="ghost" size="sm" type="button" disabled={pending} onClick={close}>
          {labels.cancel}
        </Button>
      </div>
    </div>
  );
}
