import { useLayoutEffect, useRef, useState } from 'react';

import type { Editing, Failure, SaveResult, WriteContext } from './types';

export const defaults = {
  edit: 'Edit',
  save: 'Save',
  cancel: 'Cancel',
  saving: 'Saving…',
  reset: 'Reset',
  reload: 'Reload',
  review: 'Review changes',
  confirm: 'Confirm changes',
  back: 'Back',
  retry: 'Retry',
  conflict:
    'Record changed. Reload to discard your draft and use the latest version.',
  unknown: 'Save outcome unknown. Refresh the record before trying again.',
  failed: 'Could not save. Try again.',
};
type Snapshot<T> = { value: T; version: Editing['version'] };
export type Unresolved<T> = { request: WriteContext; base: Snapshot<T> };
export function changed<T>(
  base: Snapshot<T>,
  current: Snapshot<T>,
  equal: (a: T, b: T) => boolean,
) {
  return base.version !== current.version || !equal(base.value, current.value);
}
type Session<T> = Editing & {
  value: T;
  draft: T;
  reviewing?: boolean;
  generation?: number;
  unresolved?: Unresolved<T> | undefined;
  onUnresolvedChange?: (context: Unresolved<T> | undefined) => void;
  equal: (a: T, b: T) => boolean;
  validate: (draft: T) => Promise<Failure | undefined>;
  write: (draft: T, context: WriteContext) => Promise<SaveResult<T>>;
  accept: (snapshot: Snapshot<T>) => void;
};
export function useSession<T>(props: Session<T>) {
  const labels = { ...defaults };

  if (props.translate) {
    for (const key of Object.keys(defaults) as Array<keyof typeof defaults>) {
      labels[key] = props.translate(defaults[key]);
    }
  }

  Object.assign(labels, props.labels);

  const [base, setBase] = useState<Snapshot<T>>(
    props.unresolved?.base ?? {
      value: props.value,
      version: props.version,
    },
  );

  const [phase, setPhase] = useState<
    'editing' | 'validating' | 'saving' | 'reloading'
  >('editing');

  const [failure, fail] = useState<Failure | undefined>(
    props.unresolved ? { ok: false, reason: 'unknown' } : undefined,
  );

  const request = useRef<WriteContext | undefined>(props.unresolved?.request);
  const busy = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      if (busy.current) {
        latest.current.onPendingChange?.(false);
      }
    };
  }, []);

  const pending = phase !== 'editing';

  const external = changed(
    base,
    { value: props.value, version: props.version },
    props.equal,
  );

  const uncertain = failure?.reason === 'unknown';
  const conflict = external || failure?.reason === 'conflict';
  const blocked = conflict || uncertain || failure?.reason === 'denied';

  const canReload =
    !uncertain || !!props.onReload || !!props.onReconcile || external;

  const committed = useRef({ base, phase, failure, blocked });

  useLayoutEffect(() => {
    latest.current = props;
    committed.current = { base, phase, failure, blocked };
  });

  // A dialog may retain an action while the record, draft or review changes.
  function isCurrent() {
    const live = committed.current;
    const current = latest.current;

    return (
      mounted.current &&
      !busy.current &&
      !pending &&
      live.base === base &&
      live.phase === phase &&
      live.failure === failure &&
      live.blocked === blocked &&
      current.version === props.version &&
      current.equal(current.value, props.value) &&
      Object.is(current.draft, props.draft) &&
      current.generation === props.generation &&
      current.reviewing === props.reviewing
    );
  }

  let message;

  if (uncertain) {
    message = labels.unknown;
  } else if (conflict && !pending) {
    message = labels.conflict;
  } else {
    message = failure?.message;
  }

  useLayoutEffect(() => {
    if (pending || !failure) {
      return;
    }

    const el = root.current;

    const invalid = el?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not([disabled])',
    );

    const alert = el?.querySelector<HTMLElement>('[role="alert"][tabindex]');
    (invalid ?? alert)?.focus();
  }, [pending, failure]);

  function begin() {
    busy.current = true;
    props.onPendingChange?.(true);
    fail(undefined);
  }

  function finish() {
    if (!mounted.current) {
      return;
    }

    busy.current = false;
    setPhase('editing');
    latest.current.onPendingChange?.(false);
  }

  function reset() {
    if (busy.current || blocked) {
      return;
    }

    request.current = undefined;
    fail(undefined);
  }

  function edit() {
    if (blocked || !isCurrent()) {
      return false;
    }

    if (failure) {
      fail(undefined);
    }

    request.current = undefined;
    return true;
  }

  async function reload() {
    if (!isCurrent() || !canReload) {
      return;
    }

    const { onReconcile, onReload } = latest.current;

    if (uncertain && !onReconcile && !onReload && !external) {
      return;
    }

    begin();
    setPhase('reloading');

    try {
      if (uncertain && request.current && onReconcile) {
        if ((await onReconcile({ ...request.current })) !== 'resolved') {
          if (mounted.current) {
            fail(failure);
          }

          return;
        }
      } else {
        await onReload?.();
      }

      if (!mounted.current) {
        return;
      }

      const { value, version } = latest.current;

      if (uncertain) {
        latest.current.onUnresolvedChange?.(undefined);
      }

      request.current = undefined;
      setBase({ value, version });
      latest.current.accept({ value, version });
    } catch {
      if (mounted.current) {
        fail(failure ?? { ok: false, reason: 'conflict' });
      }
    } finally {
      finish();
    }
  }

  async function save(draft: T, review?: () => void) {
    if (blocked || !isCurrent()) {
      return;
    }

    begin();
    setPhase('validating');

    const stale = () =>
      changed(
        base,
        { value: latest.current.value, version: latest.current.version },
        latest.current.equal,
      );

    try {
      const invalid = await latest.current.validate(draft);

      if (!mounted.current) {
        return;
      }

      if (stale()) {
        fail({ ok: false, reason: 'conflict' });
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

      setPhase('saving');

      request.current ??= {
        version: base.version,
        requestId: crypto.randomUUID(),
      };

      let result: SaveResult<T>;

      try {
        result = await latest.current.write(draft, { ...request.current });
      } catch {
        result = { ok: false, reason: 'unknown' };
      }

      if (!mounted.current) {
        return;
      }

      if (result && !result.ok) {
        if (result.reason === 'unknown') {
          latest.current.onUnresolvedChange?.({
            request: request.current,
            base,
          });
        }

        fail({
          ...result,
          message: result.message ?? (result.fields ? '' : labels.failed),
        });

        return;
      }

      const value = result && 'value' in result ? (result.value as T) : draft;
      const version = result?.version ?? base.version;
      const current = latest.current;

      if (
        stale() &&
        (!current.equal(current.value, value) ||
          (result?.version !== undefined && result.version !== current.version))
      ) {
        fail({ ok: false, reason: 'conflict' });
        return;
      }

      const accepted = { value, version: stale() ? current.version : version };
      setBase(accepted);
      request.current = undefined;
      current.accept(accepted);
    } catch {
      if (mounted.current) {
        fail({ ok: false, message: labels.failed });
      }
    } finally {
      finish();
    }
  }

  return {
    attachRoot: (node: HTMLDivElement | null) => {
      root.current = node;
    },
    original: base.value,
    labels,
    pending,
    blocked,
    isCurrent,
    canReload,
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
  version: Editing['version'],
  equal: (a: T, b: T) => boolean,
) {
  const [bridge, set] = useState<{ from: Snapshot<T>; to: Snapshot<T> }>();
  const source = { value, version };
  const valid = bridge && !changed(bridge.from, source, equal);

  if (bridge && !valid) {
    set(undefined);
  }

  return {
    current: valid ? bridge.to : source,
    accept: (next: Snapshot<T>) => set({ from: source, to: next }),
  };
}
