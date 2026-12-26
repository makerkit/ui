import { useLayoutEffect, useRef, useState } from "react";
import type { Editing, Failure, SaveResult, WriteContext } from "./types";

export const defaults = {
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  reset: "Reset",
  reload: "Reload",
  review: "Review changes",
  confirm: "Confirm changes",
  back: "Back",
  retry: "Retry",
  conflict: "Record changed. Reload to discard your draft and use the latest version.",
  unknown: "Save outcome unknown. Refresh the record before trying again.",
  failed: "Could not save. Try again.",
};
type Snapshot<T> = { value: T; version: Editing["version"] };
export function changed<T>(
  base: Snapshot<T>,
  current: Snapshot<T>,
  equal: (a: T, b: T) => boolean,
) {
  return base.version !== current.version || !equal(base.value, current.value);
}
type Session<T> = Editing & {
  value: T;
  equal: (a: T, b: T) => boolean;
  validate: (draft: T) => Promise<Failure | undefined>;
  write: (draft: T, context: WriteContext) => Promise<SaveResult<T>>;
  accept: (snapshot: Snapshot<T>) => void;
};
export function useSession<T>(props: Session<T>) {
  const labels = { ...defaults, ...props.labels };
  const [base, setBase] = useState<Snapshot<T>>({ value: props.value, version: props.version });
  const [phase, setPhase] = useState<"editing" | "validating" | "saving" | "reloading">("editing");
  const [failure, fail] = useState<Failure>();
  const request = useRef<string | undefined>(undefined);
  const busy = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (busy.current) latest.current.onPendingChange?.(false);
    };
  }, []);
  const pending = phase !== "editing";
  const external = changed(base, { value: props.value, version: props.version }, props.equal);
  const uncertain = failure?.reason === "unknown";
  const conflict = external || failure?.reason === "conflict";
  const blocked = conflict || uncertain || failure?.reason === "denied";
  const message = uncertain
    ? labels.unknown
    : conflict && !pending
      ? labels.conflict
      : failure?.message;
  useLayoutEffect(() => {
    if (pending || !failure) return;
    const el = root.current;
    const invalid = el?.querySelector<HTMLElement>('[aria-invalid="true"]:not([disabled])');
    const alert = el?.querySelector<HTMLElement>('[role="alert"][tabindex]');
    (invalid ?? alert)?.focus();
  }, [pending, failure]);
  function begin() {
    busy.current = true;
    props.onPendingChange?.(true);
    fail(undefined);
  }
  function finish() {
    if (!mounted.current) return;
    busy.current = false;
    setPhase("editing");
    latest.current.onPendingChange?.(false);
  }
  function reset() {
    if (busy.current || blocked) return;
    request.current = undefined;
    fail(undefined);
  }
  function edit() {
    if (failure && !blocked) fail(undefined);
    request.current = undefined;
  }
  async function reload() {
    if (busy.current) return;
    begin();
    setPhase("reloading");
    try {
      await props.onReload?.();
      if (!mounted.current) return;
      const { value, version } = latest.current;
      request.current = undefined;
      setBase({ value, version });
      latest.current.accept({ value, version });
    } catch {
      fail({ ok: false, reason: "unknown" });
    } finally {
      finish();
    }
  }
  async function save(draft: T, review?: () => void) {
    if (busy.current || blocked || !mounted.current) return;
    begin();
    setPhase("validating");
    const stale = () =>
      changed(
        base,
        { value: latest.current.value, version: latest.current.version },
        latest.current.equal,
      );
    try {
      const invalid = await props.validate(draft);
      if (!mounted.current) return;
      if (stale()) {
        fail({ ok: false, reason: "conflict" });
        return;
      }
      if (invalid) {
        fail(invalid);
        return;
      }
      if (review) {
        review();
        return;
      }
      setPhase("saving");
      request.current ??= crypto.randomUUID();
      let result: SaveResult<T>;
      try {
        result = await props.write(draft, { version: base.version, requestId: request.current });
      } catch {
        result = { ok: false, reason: "unknown" };
      }
      if (!mounted.current) return;
      if (result && !result.ok) {
        fail({ ...result, message: result.message ?? (result.fields ? "" : labels.failed) });
        return;
      }
      const value = result && "value" in result ? (result.value as T) : draft;
      const version = result?.version ?? base.version;
      const current = latest.current;
      if (
        stale() &&
        (!current.equal(current.value, value) ||
          (result?.version !== undefined && result.version !== current.version))
      ) {
        fail({ ok: false, reason: "conflict" });
        return;
      }
      const accepted = { value, version: stale() ? current.version : version };
      setBase(accepted);
      request.current = undefined;
      current.accept(accepted);
    } catch {
      if (mounted.current) fail({ ok: false, message: labels.failed });
    } finally {
      finish();
    }
  }
  return {
    root,
    original: base.value,
    labels,
    pending,
    blocked,
    conflict,
    external,
    follow: () => setBase({ value: props.value, version: props.version }),
    failure,
    message,
    phase,
    save,
    edit,
    reset,
    reload,
  };
}

// Bridge a returned canonical value until its owner publishes a new snapshot.
export function useCanonical<T>(
  value: T,
  version: Editing["version"],
  equal: (a: T, b: T) => boolean,
) {
  const [bridge, set] = useState<{ from: Snapshot<T>; to: Snapshot<T> }>();
  const source = { value, version };
  const valid = bridge && !changed(bridge.from, source, equal);
  if (bridge && !valid) set(undefined);
  return {
    current: valid ? bridge.to : source,
    accept: (next: Snapshot<T>) => set({ from: source, to: next }),
  };
}
