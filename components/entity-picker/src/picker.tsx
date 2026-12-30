import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { EntityGroup, EntityDisplay } from './display';
import { type Source, toggle, messages } from './model';
import { useSelection } from './picker-selection';
import { EntitySearch, displayOf, type SearchProps } from './search';

type Common<T> = Omit<
  SearchProps<T>,
  | 'matches'
  | 'locked'
  | 'multiple'
  | 'selected'
  | 'onSelect'
  | 'actions'
  | 'loadOptions'
  | 'options'
  | 'scopeKey'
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
    /** Host Base UI render prop. Forward all trigger props, children and the button ref. */
    triggerRender?: ComponentProps<typeof PopoverTrigger>['render'];
    renderTrigger?: (
      content: ReactNode,
      ids: ReadonlyArray<string>,
    ) => ReactNode;
    renderValue?: (item: T) => ReactNode;
  };

export type PickerProps<T> = Common<T> &
  (
    | {
        required: true;
        value?: string | null;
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
  value?: ReadonlyArray<string>;
  defaultValue?: ReadonlyArray<string>;
  onChange: (ids: Array<string>) => void;
  min?: number;
  max?: number;
  locked?: ReadonlyArray<string>;
  /** Override removal for selected IDs only. Undefined keeps getDisabled. */
  canRemove?: (id: string, item: T | undefined) => boolean | undefined;
  confirm?: boolean;
  /** For confirmation drafts within min/max. Return a message to block Apply. */
  validateDraft?: (ids: ReadonlyArray<string>) => string | undefined;
  closeOnSelect?: boolean;
  limit?: number;
};

type SessionProps<T> = Common<T> & {
  ids: Array<string>;
  change: (next: Array<string>) => void;
  reset: () => void;
  multiple: boolean;
  minimum: number;
  maximum: number;
  locked: ReadonlyArray<string>;
  canRemove?: MultiProps<T>['canRemove'];
  confirm: boolean;
  validateDraft?: MultiProps<T>['validateDraft'];
  closeOnSelect: boolean;
  limit: number;
  self?: T | undefined;
};

export type AssigneeProps<T> = PickerProps<T> & { eligibleSelf?: T };

export function AssigneePicker<T>(props: AssigneeProps<T>) {
  return (
    <Single
      key={props.scopeKey}
      placeholder={messages(props.translate)('Unassigned')}
      {...props}
    />
  );
}

export function EntityPicker<T>(props: PickerProps<T>) {
  return <Single key={props.scopeKey} {...props} />;
}

function Single<T>(props: AssigneeProps<T>) {
  const [local, set] = useState(props.defaultValue ?? null);
  const value = props.value === undefined ? local : props.value;

  return (
    <Session
      {...props}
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
        if (props.value === undefined) {
          set(ids[0] ?? null);
        }

        if (props.required) {
          if (ids[0] !== undefined) {
            props.onChange(ids[0]);
          }
        } else {
          props.onChange(ids[0] ?? null);
        }
      }}
    />
  );
}

export function EntityMultiPicker<T>(props: MultiProps<T>) {
  return <Multi key={props.scopeKey} {...props} />;
}

function Multi<T>(props: MultiProps<T>) {
  const [local, set] = useState(props.defaultValue ?? []);

  return (
    <Session
      {...props}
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
        if (props.value === undefined) {
          set(ids);
        }

        props.onChange(ids);
      }}
    />
  );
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

  const t = messages(props.translate);
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const [submitted, validate] = useState(false);
  const [open, show] = useState(false);
  const [draft, edit] = useState<{ base: string; ids: Array<string> }>();
  const base = JSON.stringify(ids);
  const changed = !!draft && draft.base !== base;
  const active = draft && !changed ? draft.ids : ids;
  // With an exact count, a private draft needs room to replace one ID.
  // Keep the committed minimum in force at the Apply boundary.
  const removalMinimum =
    draft && minimum === maximum ? Math.max(0, minimum - 1) : minimum;
  // A removed ID still needs its original record for a live removal check.
  const { records, loading, failed, retry, pick } = useSelection(
    props,
    draft ? [...new Set([...ids, ...active])] : ids,
  );

  const blocked = !!(props.pending || props.disabled || props.readOnly);

  const stale =
    changed ||
    (!!draft &&
      (ids.some(
        (id) => !active.includes(id) && !!removalBlock(id, records.get(id)),
      ) ||
        active.some((id) => {
          if (ids.includes(id)) {
            return false;
          }

          const record = records.get(id);
          return record === undefined || !!getDisabled?.(record);
        })));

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

    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  });

  if (blocked && (open || draft)) {
    show(false);
    edit(undefined);
  }

  function update(next: ReadonlyArray<string>) {
    if (blocked || stale || next === active) {
      return;
    }

    if (draft) {
      edit({ ...draft, ids: [...next] });
    } else {
      change([...next]);
    }

    if (props.closeOnSelect) {
      visibility(false);
    }
  }

  function removalBlock(id: string, item: T | undefined) {
    if (locked.includes(id)) {
      return t('Locked');
    }

    const allowed = props.canRemove?.(id, item);

    if (allowed !== undefined) {
      return allowed ? undefined : t('Locked');
    }

    return item === undefined ? undefined : getDisabled?.(item);
  }

  function reason(item: T) {
    const id = getId(item);

    if (!multiple) {
      return getDisabled?.(item);
    }

    if (active.includes(id)) {
      return (
        removalBlock(id, item) ??
        (active.length <= removalMinimum ? t('Minimum reached') : undefined)
      );
    }

    return (
      getDisabled?.(item) ??
      (active.length >= maximum ? t('Maximum reached') : undefined)
    );
  }

  function choose(item: T) {
    if (reason(item)) {
      return;
    }

    pick(item);

    update(
      multiple
        ? toggle(active, getId(item), {
            locked,
            min: removalMinimum,
            max: maximum,
          })
        : [getId(item)],
    );
  }

  const first = records.get(ids[0] ?? '');

  const fallback = (id: string) => {
    if (loading) {
      return t('Loading…');
    }

    if (failed) {
      return t('Could not load');
    }

    return props.missingLabel?.(id) ?? t('Unavailable');
  };

  let content;

  if (!ids.length) {
    content = (
      <span className="text-muted-foreground truncate">
        {props.placeholder ?? t('Select…')}
      </span>
    );
  } else if (multiple) {
    content = t('{count} selected', ids.length);
  } else if (first) {
    content = props.renderValue?.(first) ?? (
      <EntityDisplay
        label={props.getLabel(first)}
        avatar={props.getAvatar?.(first)}
        size="compact"
      />
    );
  } else {
    content = fallback(ids[0]!);
  }

  const protectedIds = multiple
    ? active.filter((id) => removalBlock(id, records.get(id)))
    : [];

  const clear = multiple ? protectedIds : [];

  function chips(values: Array<string>) {
    return (
      <EntityGroup
        limit={props.limit}
        translate={props.translate}
        items={values.map((id) => {
          const item = records.get(id);

          return {
            id,
            ...(item
              ? displayOf(props, item)
              : { label: fallback(id), unavailable: true }),
            locked: protectedIds.includes(id),
            disabled: blocked || values.length <= removalMinimum,
            onRemove: props.readOnly
              ? undefined
              : () =>
                  update(
                    toggle(values, id, {
                      locked,
                      min: removalMinimum,
                      max: maximum,
                    }),
                  ),
          };
        })}
      />
    );
  }

  const invalid = ids.length < minimum || ids.length > maximum;

  const selectionError = () => {
    if (invalid && submitted) {
      if (ids.length < minimum) {
        return t('Select at least {count}', minimum);
      }

      return t('Select at most {count}', maximum);
    }

    return undefined;
  };

  const message = props.error || selectionError();
  const outsideLimits = active.length < minimum || active.length > maximum;

  const draftError =
    draft && !stale && !outsideLimits
      ? props.validateDraft?.(active)
      : undefined;

  const cannotApply =
    blocked || stale || outsideLimits || draftError !== undefined;

  return (
    <div
      data-interactive=""
      data-slot="entity-picker"
      className="min-w-0 text-sm"
      aria-busy={props.pending}
    >
      {props.name &&
        !props.disabled &&
        ids.map((id) => (
          <input key={id} type="hidden" name={props.name} value={id} />
        ))}
      {!blocked && invalid && (
        <input
          tabIndex={-1}
          aria-label={t('{label} required').replace('{label}', () => label)}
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
      {multiple && !confirm && ids.length > 0 && (
        <div className="mb-1.5">{chips(ids)}</div>
      )}
      <Popover open={open && !blocked} onOpenChange={visibility}>
        <PopoverTrigger
          ref={trigger}
          type="button"
          id={props.id}
          autoFocus={props.autoFocus}
          disabled={blocked}
          aria-label={label}
          aria-invalid={!!message}
          aria-describedby={
            [props.describedBy, message && errorId].filter(Boolean).join(' ') ||
            undefined
          }
          render={
            props.triggerRender ?? (
              <Button
                type="button"
                variant="outline"
                className={
                  props.className ??
                  'border-input w-full min-w-0 justify-between pe-2 font-normal'
                }
              />
            )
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
                className="text-muted-foreground size-4 shrink-0"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </>
          )}
          {props.pending && <span role="status">{t('Saving…')}</span>}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={label}
          className="max-h-[min(80dvh,var(--available-height))] w-[clamp(20rem,var(--anchor-width),28rem)] max-w-[calc(100vw-2rem)] gap-2 overflow-auto p-3 motion-reduce:animate-none"
        >
          {open &&
            (stale ? (
              <div role="alert">
                {t('Selection changed.')}{' '}
                <Button type="button" onClick={() => visibility(true)}>
                  {t('Reload')}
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
                      {self &&
                        !reason(self) &&
                        !active.includes(getId(self)) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="px-2 text-xs"
                            onClick={() => choose(self)}
                          >
                            {t('Assign to me')}
                          </Button>
                        )}
                      {(props.clearable ?? multiple) &&
                        active.length > clear.length &&
                        clear.length >= minimum && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground ms-auto px-2 text-xs"
                            onClick={() => update(clear)}
                          >
                            {multiple ? t('Clear all') : t('Clear selection')}
                          </Button>
                        )}
                    </div>
                  }
                />
                {draftError && (
                  <p
                    role="alert"
                    data-slot="entity-draft-error"
                    className="text-destructive px-2 py-1 text-sm"
                  >
                    {draftError}
                  </p>
                )}
                {confirm && (
                  <div className="flex items-center justify-end gap-2 border-t pt-2">
                    <span className="me-auto text-xs">
                      {t('{count} selected', active.length)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => visibility(false)}
                    >
                      {t('Cancel')}
                    </Button>
                    <Button
                      type="button"
                      disabled={cannotApply}
                      onClick={() => {
                        if (cannotApply) {
                          return;
                        }

                        change(active);
                        visibility(false);
                      }}
                    >
                      {t('Apply')}
                    </Button>
                  </div>
                )}
              </>
            ))}
        </PopoverContent>
      </Popover>
      {failed && (
        <button type="button" className="mt-1 block" onClick={retry}>
          {t('Retry selected records')}
        </button>
      )}
      {message && (
        <p role="alert" id={errorId} className="text-destructive mt-1">
          {message}
        </p>
      )}
    </div>
  );
}
