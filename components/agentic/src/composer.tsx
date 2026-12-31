import { ArrowUp, FileCode2, LoaderCircle, Slash, Square } from 'lucide-react';
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

import {
  composerToken,
  composerShortcut,
  insertCompletion,
  recallPrompt,
  stepCompletion,
  type ComposerCursor,
  type ComposerRecall,
  type ComposerSuggestion,
  type ComposerSuggestions,
} from './completion';
import { useMatches } from './composer-search';

export type AgentComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void | Promise<void>;
  onError?: (error: unknown) => void;
  history?: ReadonlyArray<string>;
  suggestions?: ComposerSuggestions;
  renderSuggestion?: (item: ComposerSuggestion, active: boolean) => ReactNode;
  debounceMs?: number;
  pending?: boolean;
  disabled?: boolean;
  allowEmpty?: boolean;
  error?: ReactNode;
  labels?: Partial<{
    submit: string;
    stop: string;
    searching: string;
    suggestions: string;
    loadError: string;
    submitError: string;
    stopError: string;
  }>;
  className?: string;
  children?: ReactNode;
};

type Session = AgentComposerProps & {
  busy: boolean;
  canSubmit: boolean;
  stopping: boolean;
  run: () => void;
  stop: (cancel: () => void | Promise<void>) => void;
  edit: (text: string) => void;
};

const ComposerSession = createContext<Session | null>(null);

export function useAgentComposer() {
  const state = useContext(ComposerSession);

  if (!state) {
    throw new Error('Mount the composer controls inside AgentComposer');
  }

  return state;
}

export function AgentComposer(props: AgentComposerProps) {
  const {
    value,
    disabled,
    pending,
    error,
    className = '',
    children,
    labels,
  } = props;

  const request = useRef<object | null>(null);
  const stopRequest = useRef(false);
  const [sending, setSending] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [failure, setFailure] = useState<string>();
  const busy = sending || !!pending || stopping;

  const canSubmit =
    !busy && !disabled && (!!props.allowEmpty || !!value.trim());

  function edit(text: string) {
    if (busy || disabled || request.current) {
      return;
    }

    setFailure(undefined);
    props.onChange(text);
  }

  async function run() {
    if (!canSubmit || request.current || stopRequest.current) {
      return;
    }

    const ticket = {};
    request.current = ticket;
    setSending(true);
    setFailure(undefined);

    try {
      await props.onSubmit(value);
    } catch (reason) {
      if (request.current === ticket) {
        setFailure(
          labels?.submitError ??
            'Could not send. Check the run before retrying.',
        );

        props.onError?.(reason);
      }
    } finally {
      if (request.current === ticket) {
        request.current = null;
        setSending(false);
      }
    }
  }

  async function stop(cancel: () => void | Promise<void>) {
    if (stopRequest.current || disabled) {
      return;
    }

    stopRequest.current = true;
    setStopping(true);
    setFailure(undefined);

    try {
      await cancel();
      request.current = null;
      setSending(false);
    } catch (reason) {
      setFailure(labels?.stopError ?? 'Could not stop this run.');
      props.onError?.(reason);
    } finally {
      stopRequest.current = false;
      setStopping(false);
    }
  }

  const state = { ...props, busy, canSubmit, stopping, edit, run, stop };

  return (
    <ComposerSession.Provider value={state}>
      <div
        data-slot="agent-composer"
        data-pending={busy || undefined}
        className={
          'bg-background focus-within:border-foreground/25 relative min-w-0 rounded-[21px] border border-black/10 p-2.5 shadow-[0_2px_6px_rgb(0_0_0/0.04)] transition-colors dark:border-white/10 dark:bg-[#343436] dark:focus-within:border-white/20 ' +
          className
        }
      >
        {children ?? (
          <div className="flex items-end gap-2">
            <ComposerInput />
            <ComposerSubmit />
          </div>
        )}
        {(error ?? failure) && (
          <p
            role="alert"
            className="text-destructive px-2 pt-2 text-xs wrap-anywhere"
          >
            {error ?? failure}
          </p>
        )}
      </div>
    </ComposerSession.Provider>
  );
}

type MatchList = ReturnType<typeof useMatches> & {
  listId: string;
  selected: number;
  choose: (item: ComposerSuggestion) => void;
};

function CompletionList({
  listId,
  items,
  selected,
  busy,
  failed,
  choose,
}: MatchList) {
  const { labels, renderSuggestion } = useAgentComposer();
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = list.current;
    const item = root?.querySelector<HTMLElement>('[aria-selected=true]');

    if (!root || !item) {
      return;
    }

    const bottom = item.offsetTop + item.offsetHeight;

    if (item.offsetTop < root.scrollTop) {
      root.scrollTop = item.offsetTop;
    } else if (bottom > root.scrollTop + root.clientHeight) {
      root.scrollTop = bottom - root.clientHeight;
    }
  }, [selected, items]);

  return (
    <div
      data-slot="composer-suggestions"
      className="bg-popover text-popover-foreground absolute inset-x-0 bottom-full z-30 mb-2 rounded-xl border p-1 shadow-lg"
    >
      {busy && (
        <p
          role="status"
          className="text-muted-foreground flex items-center gap-2 p-2 text-xs"
        >
          <LoaderCircle
            className="size-3 motion-safe:animate-spin"
            aria-hidden
          />
          {labels?.searching ?? 'Searching…'}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-destructive p-2 text-xs">
          {labels?.loadError ??
            'Could not load suggestions. Edit the search to retry.'}
        </p>
      )}
      <div
        ref={list}
        id={listId}
        role="listbox"
        aria-label={labels?.suggestions ?? 'Suggestions'}
        aria-busy={busy}
        className="relative max-h-[min(14rem,36dvh)] overflow-y-auto overscroll-contain"
      >
        {items.map((item, i) => {
          const current = selected === i;
          const custom = renderSuggestion?.(item, current);
          const Icon = item.trigger === '@' ? FileCode2 : Slash;

          return (
            <div
              key={item.id}
              role="option"
              id={listId + '-' + String(i)}
              aria-selected={current}
              aria-disabled={!!item.disabled}
              className="aria-selected:bg-muted hover:bg-muted/70 flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
            >
              {custom === undefined ? (
                <>
                  <Icon
                    aria-hidden
                    className="text-muted-foreground size-4 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[13px]">
                      {item.label}
                    </span>
                    {item.description && (
                      <span className="text-muted-foreground block truncate text-xs">
                        {item.description}
                      </span>
                    )}
                  </span>
                  {current && (
                    <kbd
                      aria-hidden
                      className="text-muted-foreground rounded border px-1.5 font-mono text-xs"
                    >
                      ↵
                    </kbd>
                  )}
                </>
              ) : (
                custom
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type ComposerInputProps = {
  label?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
  name?: string;
  autoFocus?: boolean;
};

export function ComposerInput({
  label = 'Message',
  placeholder = 'Write a message',
  className = '',
  rows = 2,
  ...other
}: ComposerInputProps) {
  const session = useAgentComposer();
  const { value, edit, run, busy, disabled, history = [] } = session;

  const input = useRef<HTMLTextAreaElement>(null);
  const placement = useRef<ComposerCursor | null>(null);
  const recall = useRef<ComposerRecall | null>(null);
  const suppressed = useRef<ComposerCursor | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [choice, setChoice] = useState(-1);
  const [composing, compose] = useState(false);
  const listId = useId();

  const token = useMemo(() => {
    if (cursor === null || disabled || busy || composing) {
      return null;
    }

    return composerToken(value, cursor);
  }, [value, cursor, busy, disabled, composing]);

  const matches = useMatches(
    token,
    session.suggestions,
    session.debounceMs ?? 100,
  );

  const { items } = matches;
  const open = matches.busy || matches.failed || items.length > 0;

  const selected =
    items[choice] && !items[choice]?.disabled
      ? choice
      : stepCompletion(items, -1, 1);

  const active = items[selected];

  useLayoutEffect(() => {
    const target = placement.current;
    const element = input.current;

    if (target && element && element.value === target.text) {
      placement.current = null;
      element.focus();
      element.setSelectionRange(target.caret, target.caret);
    }
  });

  function track(field: HTMLTextAreaElement) {
    // Ignore transient selection events while restoring the history caret.
    const recalled = recall.current;

    if (recalled && recalled.entries[recalled.index] === field.value) {
      return;
    }

    const caret =
      field.selectionStart === field.selectionEnd ? field.selectionStart : null;

    if (
      suppressed.current?.text === field.value &&
      suppressed.current.caret === caret
    ) {
      return;
    }

    suppressed.current = null;

    if (caret !== cursor) {
      setChoice(-1);
    }

    setCursor(caret);
  }

  function replace(target: ComposerCursor) {
    placement.current = target;
    suppressed.current = target;
    setCursor(null);
    setChoice(-1);
    edit(target.text);

    if (value === target.text && input.current) {
      input.current.setSelectionRange(target.caret, target.caret);
      placement.current = null;
    }
  }

  function choose(item: ComposerSuggestion) {
    if (!token || busy || disabled) {
      return;
    }

    const next = insertCompletion(value, token, item);

    if (next) {
      recall.current = null;
      replace(next);
    }
  }

  function keyboard(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (disabled || busy) {
      return;
    }

    const action = composerShortcut(event.nativeEvent, {
      open,
      active: !!active,
      composing,
    });

    if (action === 'native') {
      return;
    }

    const { selectionStart, selectionEnd } = event.currentTarget;

    if (action === 'previous' || action === 'next') {
      if (selectionStart !== selectionEnd) {
        return;
      }

      const next = recallPrompt(
        { text: value, caret: selectionStart },
        action,
        { history, recall: recall.current },
      );

      if (next) {
        event.preventDefault();
        recall.current = next.recall;
        replace(next.cursor);
      }

      return;
    }

    event.preventDefault();

    if (action === 'dismiss') {
      event.stopPropagation();
      suppressed.current = { text: value, caret: selectionStart };
      setCursor(null);
    }

    if (action === 'accept' && active) {
      choose(active);
    }

    if (action === 'previous-option' || action === 'next-option') {
      setChoice(
        stepCompletion(items, selected, action === 'next-option' ? 1 : -1),
      );
    }

    if (action === 'submit') {
      recall.current = null;
      setCursor(null);
      run();
    }
  }

  return (
    <>
      <Textarea
        {...other}
        data-slot="composer-input"
        ref={input}
        rows={rows}
        spellCheck={false}
        aria-label={label}
        aria-autocomplete={session.suggestions ? 'list' : undefined}
        aria-haspopup={session.suggestions ? 'listbox' : undefined}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          active ? listId + '-' + String(selected) : undefined
        }
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        readOnly={busy}
        className={
          'max-h-56 min-h-12 min-w-0 resize-none border-0 bg-transparent px-2 py-1.5 text-sm leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent dark:placeholder:text-white/50 ' +
          className
        }
        onChange={(event) => {
          recall.current = null;
          placement.current = null;
          setChoice(-1);
          track(event.currentTarget);
          edit(event.currentTarget.value);
        }}
        onSelect={(event) => track(event.currentTarget)}
        onFocus={(event) => track(event.currentTarget)}
        onBlur={() => setCursor(null)}
        onCompositionStart={() => compose(true)}
        onCompositionEnd={(event) => {
          compose(false);
          track(event.currentTarget);
        }}
        onKeyDown={keyboard}
      />
      {open && (
        <CompletionList
          listId={listId}
          {...matches}
          selected={selected}
          choose={choose}
        />
      )}
    </>
  );
}

type ComposerButtonProps = {
  className?: string;
  children?: ReactNode;
  label?: string;
  disabled?: boolean;
  render?: ComponentProps<typeof Button>['render'];
};

export type ComposerStopProps = ComposerButtonProps & {
  onClick: () => void | Promise<void>;
};

function ComposerButton(props: ComposerButtonProps | ComposerStopProps) {
  const { children, className = '', label, disabled, render } = props;
  const session = useAgentComposer();
  const cancel = 'onClick' in props ? props.onClick : undefined;
  const working = cancel ? session.stopping : session.busy;
  const locked = cancel ? session.disabled || working : !session.canSubmit;

  const name = cancel
    ? (session.labels?.stop ?? 'Stop')
    : (session.labels?.submit ?? 'Send');

  const icon = cancel ? (
    <Square aria-hidden className="size-3 fill-current" />
  ) : (
    <ArrowUp aria-hidden />
  );

  return (
    <Button
      type="button"
      data-slot={cancel ? 'composer-stop' : 'composer-submit'}
      aria-label={label ?? (children === undefined ? name : undefined)}
      disabled={disabled || locked}
      render={render}
      className={
        'bg-foreground text-background hover:bg-foreground/85 rounded-full disabled:opacity-40 ' +
        className
      }
      size={children === undefined ? 'icon' : 'default'}
      onClick={cancel ? () => session.stop(cancel) : session.run}
    >
      {working && (
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
      )}
      {!working && children === undefined && icon}
      {children}
    </Button>
  );
}

export function ComposerSubmit(props: ComposerButtonProps) {
  return <ComposerButton {...props} />;
}

export function ComposerStop(props: ComposerStopProps) {
  return <ComposerButton {...props} />;
}
