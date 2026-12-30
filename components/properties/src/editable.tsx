import {
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type KeyboardEvent,
} from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { translateError } from './control';
import { Editor } from './editor';
import { Property } from './layout';
import { editable, equalValue, validateProperty } from './model';
import { useSession, useCanonical, defaults, type Unresolved } from './session';
import type { FieldProps, Save, RuntimeField, Editing } from './types';
import { DisplayValue } from './value';

type Writer<P> = P extends { value: infer T }
  ? P & {
      onSave: Save<T>;
      commit?: P extends { type: 'select' | 'status' | 'boolean' }
        ? 'immediate' | 'explicit'
        : 'explicit';
    }
  : never;

export type InlinePropertyActions = {
  pending: boolean;
  dirty: boolean;
  canSave: boolean;
  save: () => void;
  cancel: () => void;
};

type Options = Editing & {
  triggerRender?: ComponentProps<typeof Button>['render'];
  triggerContent?: ReactNode;
  /** Replaces ordinary edit actions. Recovery remains available independently. */
  renderActions?: (
    actions: InlinePropertyActions,
    defaults: ReactNode,
  ) => ReactNode;
  presentation?: 'inline' | 'popover';
  actions?: ReactNode;
};
export type EditablePropertyProps<V> = Writer<FieldProps<V>> & Options;
type Props = RuntimeField &
  Options & {
    value: unknown;
    onSave: Save<unknown>;
    commit?: 'immediate' | 'explicit';
  };
import type { BuiltInProps, InputValue, Kind } from './types';
export function EditableProperty<
  K extends Kind['type'],
  C extends boolean = false,
>(
  props: BuiltInProps<K, C> &
    Options & {
      onSave: Save<InputValue<NoInfer<K>, NoInfer<C>>>;
      commit?: K extends 'status' | 'select' | 'boolean'
        ? 'immediate' | 'explicit'
        : 'explicit';
    },
): React.ReactElement | null;
export function EditableProperty<V>(
  props: Extract<EditablePropertyProps<V>, { type: 'custom' }>,
): React.ReactElement | null;
export function EditableProperty(props: unknown) {
  if ((props as Props).hidden) {
    return null;
  }

  const p = props as unknown as Props;

  if (!editable(p)) {
    return (
      <Property {...p}>
        <DisplayValue {...p} />
      </Property>
    );
  }

  return <Inline key={JSON.stringify([p.scopeKey, p.type])} field={p} />;
}
type Snapshot = { value: unknown; version: Editing['version'] };

function Inline({ field: p }: { field: Props }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, toggle] = useState(false);
  const [unresolved, remember] = useState<Unresolved<unknown>>();
  const equal = p.equals ?? ((a, b) => equalValue(p.type, a, b));
  const { current, accept } = useCanonical(p.value, p.version, equal);

  function close() {
    toggle(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  const edit =
    (p.labels?.edit ?? p.translate?.(defaults.edit) ?? defaults.edit) +
    ' ' +
    p.label;

  const form = open ? (
    <InlineDraft
      unresolved={unresolved}
      onUnresolvedChange={remember}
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
      {...(p.triggerRender && { render: p.triggerRender })}
      ref={trigger}
      variant="ghost"
      size="sm"
      type="button"
      aria-label={edit}
      className={
        p.triggerRender || p.triggerContent !== undefined
          ? 'shrink-0'
          : 'text-muted-foreground hover:text-foreground size-8 shrink-0'
      }
      onClick={() => toggle(true)}
    >
      {p.triggerContent ?? (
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
      )}
    </Button>
  );

  const popover = p.presentation === 'popover';

  return (
    <Property {...p} description={open ? undefined : p.description}>
      {open && !popover ? (
        form
      ) : (
        <div className="hover:bg-muted/60 focus-within:bg-muted/60 -mx-1 flex min-h-8 min-w-0 items-center rounded-md ps-1">
          <div className="min-w-0 flex-1">
            <DisplayValue {...p} value={current.value} />
          </div>
          {popover ? (
            <Popover
              open={open}
              onOpenChange={(next) => {
                if (next) {
                  toggle(true);
                }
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
export function editKeys(
  event: KeyboardEvent<HTMLDivElement>,
  save: () => void,
  {
    cancel,
    handler,
  }: { cancel: () => void; handler?: Editing['onEditKeyDown'] | undefined },
) {
  if (
    event.nativeEvent.isComposing ||
    event.nativeEvent.keyCode === 229 ||
    event.defaultPrevented ||
    !event.currentTarget.contains(event.target as Node)
  ) {
    return;
  }

  handler?.(event, { save, cancel });

  if (event.defaultPrevented) {
    return;
  }

  const target = event.target as HTMLElement;

  if (
    event.key === 'Escape' ||
    (event.key === 'Enter' &&
      target.matches('input:not([type="checkbox"]):not([role="combobox"])'))
  ) {
    event.preventDefault();
    event.stopPropagation();

    if (event.key === 'Escape') {
      cancel();
    } else {
      save();
    }
  }
}
function InlineDraft({
  unresolved,
  onUnresolvedChange,
  field: p,
  snapshot,
  close,
  equal,
  accept,
}: {
  unresolved: Unresolved<unknown> | undefined;
  onUnresolvedChange: (request: Unresolved<unknown> | undefined) => void;
  field: Props;
  snapshot: Snapshot;
  close: () => void;
  equal: (a: unknown, b: unknown) => boolean;
  accept: (next: Snapshot) => void;
}) {
  const [draft, set] = useState(snapshot.value);
  const [parseError, invalid] = useState<string>();

  const { attachRoot, ...session } = useSession({
    ...p,
    ...snapshot,
    draft,
    unresolved,
    onUnresolvedChange,
    equal,
    accept,
    validate: async (next) => {
      const problem = validateProperty(p, next, snapshot.value);
      const builtIn = translateError(p, problem);
      const message = parseError || builtIn || (await p.validate?.(next));

      if (message) {
        return { ok: false, message };
      }
    },
    write: async (next, context) => p.onSave(next, context),
  });

  const { labels, pending, blocked, message } = session;

  function submit(next: unknown) {
    if (blocked || !session.isCurrent()) {
      return;
    }

    if (equal(next, session.original) && !parseError) {
      close();
      return;
    }

    void session.save(next);
  }

  const error = message || (session.failure ? labels.failed : undefined);

  const saveLabel = () => {
    if (pending) {
      return labels.saving;
    }

    if (session.failure) {
      return labels.retry;
    }

    return labels.save;
  };

  function cancel() {
    if (session.isCurrent()) {
      close();
    }
  }

  const save = () => submit(draft);

  const defaults = (
    <div data-slot="property-edit-actions" className="flex flex-wrap gap-1">
      {blocked ? (
        <Button
          type="button"
          size="sm"
          disabled={pending || !session.canReload}
          onClick={() => void session.reload()}
        >
          {labels.reload}
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled={pending || !!parseError}
          onClick={save}
        >
          {saveLabel()}
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        type="button"
        disabled={pending}
        onClick={cancel}
      >
        {labels.cancel}
      </Button>
    </div>
  );

  const custom = blocked
    ? undefined
    : p.renderActions?.(
        {
          pending,
          dirty: !!parseError || !equal(draft, session.original),
          canSave: !pending && !parseError,
          save,
          cancel,
        },
        defaults,
      );

  return (
    <div
      ref={attachRoot}
      data-interactive=""
      data-no-drag=""
      className="grid min-w-0 gap-2"
      aria-busy={pending}
      onKeyDown={(e) => editKeys(e, save, { cancel, handler: p.onEditKeyDown })}
    >
      <fieldset
        className="min-w-0"
        disabled={pending}
        inert={pending || blocked}
      >
        <Editor
          {...p}
          value={draft}
          autoFocus
          error={blocked ? undefined : error}
          onDraftError={(message) => {
            if (session.edit()) {
              invalid(message);
            }
          }}
          onChange={(next) => {
            if (!session.edit()) {
              return;
            }

            set(next);

            if (p.commit === 'immediate') {
              submit(next);
            }
          }}
        />
      </fieldset>
      {blocked && (
        <p tabIndex={-1} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
      {custom === undefined ? defaults : custom}
    </div>
  );
}
