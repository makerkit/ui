import { useState, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import { TableSelect } from './table-select';
export interface EditProps {
  label: string;
  value: string;
  version?: string | number;
  /** Change when reusing an editor across records or access sessions. */
  scopeKey?: string;
  /** Set false for multiline or composite inputs that handle Enter themselves. */
  submitOnEnter?: boolean;
  translate?: (label: string) => string;
  type?: 'number' | 'text';
  options?: ReadonlyArray<string>;
  children?: ReactNode;
  readOnly?: boolean;
  presentation?: 'inline' | 'popover';
  renderInput?: (value: string, change: (next: string) => void) => ReactNode;
  validate?: (draft: string) => string | undefined;
  commit: (
    draft: string,
    version: string | number | undefined,
  ) => Promise<void>;
}
const editableStyle =
  'cursor-pointer rounded-md ring-inset outline-hidden transition-colors group-hover:bg-background group-hover:ring-1 group-hover:ring-border hover:ring-ring! focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-background data-popup-open:ring-1 data-popup-open:ring-ring';

export function EditableCell(props: EditProps) {
  if (props.readOnly) {
    return props.children ?? (props.value || '—');
  }

  return <EditSession key={props.scopeKey} {...props} />;
}

function EditSession(props: EditProps) {
  const t = props.translate ?? ((text: string) => text);
  const button = useRef<HTMLButtonElement>(null);
  const { currentSession, activate } = useEditSession();

  const [edit, setEdit] = useState<{
    draft: string;
    original: string;
    version: EditProps['version'];
    session: object;
  }>();

  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const changed =
    edit && (edit.original !== props.value || edit.version !== props.version);

  const display = props.children ?? (props.value || '—');
  const floating = props.presentation === 'popover';

  function open() {
    const token = {};
    activate(token);

    setEdit({
      session: token,
      draft: props.value,
      original: props.value,
      version: props.version,
    });
  }

  function close() {
    activate(null);
    setEdit(undefined);
    setError('');

    if (!floating) {
      requestAnimationFrame(() => button.current?.focus());
    }
  }

  const name = t('Edit') + ' ' + props.label + ' ' + props.value;

  if (!floating && !edit) {
    return (
      <button
        type="button"
        className={editableStyle + ' max-w-full truncate px-1 text-inherit'}
        aria-label={name}
        ref={button}
        onClick={open}
      >
        {display}
      </button>
    );
  }

  const change = (draft: string) => {
    if (!edit || edit.session !== currentSession() || pending) {
      return;
    }

    setError('');
    setEdit({ ...edit, draft });
  };

  async function submit() {
    if (
      !edit ||
      edit.session !== currentSession() ||
      pending ||
      changed ||
      (floating && edit.draft === edit.original)
    ) {
      return;
    }

    const validation = props.validate?.(edit.draft);

    if (validation) {
      setError(validation);
      return;
    }

    setPending(true);
    activate(null);

    try {
      await props.commit(edit.draft, edit.version);
      close();
    } catch (reason) {
      activate(edit.session);

      setError(
        reason instanceof Error
          ? reason.message
          : t('Could not save. Try again.'),
      );
    } finally {
      setPending(false);
    }
  }

  const input = {
    autoFocus: true,
    'aria-label': props.label,
    className: floating
      ? 'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'
      : 'w-full min-w-0 rounded border bg-background px-1 py-1',
    value: edit?.draft ?? props.value,
  };

  const editor = edit && (
    <fieldset
      disabled={pending}
      data-interactive=""
      className="min-w-0 text-start disabled:pointer-events-none"
      onKeyDown={(e) => {
        if (
          pending ||
          e.nativeEvent.isComposing ||
          e.nativeEvent.keyCode === 229 ||
          e.defaultPrevented ||
          !e.currentTarget.contains(e.target as Node)
        ) {
          return;
        }

        if (
          e.key === 'Enter' &&
          (props.submitOnEnter === false ||
            (e.target as Element).closest('button'))
        ) {
          return;
        }

        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();

          if (e.key === 'Escape') {
            close();
          } else {
            void submit();
          }
        }
      }}
    >
      {props.renderInput?.(edit.draft, change) ??
        (props.options ? (
          <TableSelect
            label={props.label}
            className="w-full"
            autoFocus
            disabled={pending}
            value={edit.draft}
            onChange={change}
            options={props.options}
          />
        ) : (
          <input
            {...input}
            type={props.type ?? 'text'}
            onChange={(e) => change(e.target.value)}
          />
        ))}
      {(changed || error) && (
        <span className="text-destructive block text-xs" role="alert">
          {changed ? t('Record changed. Cancel to reload.') : error}
        </span>
      )}
      {floating ? (
        <div className="mt-2 flex items-center justify-end gap-2 border-t pt-2">
          <Button type="button" size="sm" variant="ghost" onClick={close}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!!changed || edit.draft === edit.original}
            onClick={() => void submit()}
          >
            {pending ? t('Saving…') : t('Save')}
          </Button>
        </div>
      ) : (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground grow px-1 text-xs"
            onClick={close}
          >
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!!changed}
            className="grow basis-10 px-1 text-xs"
            onClick={() => void submit()}
          >
            {pending ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"
                />
                <span className="sr-only">{t('Saving…')}</span>
              </>
            ) : (
              t('Save')
            )}
          </Button>
        </div>
      )}
    </fieldset>
  );

  if (!floating) {
    return editor;
  }

  const wide = props.renderInput && props.type !== 'number';

  return (
    <Popover
      open={!!edit}
      onOpenChange={(next) => {
        if (pending) {
          return;
        }

        if (next) {
          open();
        } else {
          close();
        }
      }}
    >
      <PopoverTrigger
        type="button"
        aria-label={props.type === 'number' ? name : undefined}
        data-value={props.value}
        className={
          editableStyle +
          ' group/editor flex w-full min-w-0 items-center gap-1 px-1.5 py-1 text-start'
        }
      >
        <span className="sr-only">
          {t('Edit')} {props.label}{' '}
        </span>
        <span className="min-w-0 flex-1 truncate">{display}</span>
        <svg
          aria-hidden="true"
          className="text-muted-foreground size-3.5 shrink-0 group-hover:opacity-100 group-focus-visible/editor:opacity-100 group-data-popup-open/editor:opacity-100 pointer-fine:opacity-0"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t('Edit') + ' ' + props.label}
        className={
          'max-h-[min(80dvh,var(--available-height))] max-w-[calc(100vw-2rem)] overflow-y-auto p-3 ' +
          (wide ? 'w-96' : 'w-64')
        }
      >
        {!wide && (
          <span className="block text-sm font-medium">{props.label}</span>
        )}
        {editor}
      </PopoverContent>
    </Popover>
  );
}

function useEditSession() {
  const active = useRef<object | null>(null);

  return {
    currentSession: () => active.current,
    activate: (session: object | null) => {
      active.current = session;
    },
  };
}
