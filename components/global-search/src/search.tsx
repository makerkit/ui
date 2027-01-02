import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  History,
  LoaderCircle,
  Search,
  X,
} from 'lucide-react';
import {
  useState,
  useEffect,
  useId,
  useRef,
  useMemo,
  type ComponentProps,
  type ReactNode,
  useSyncExternalStore,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import {
  localResults,
  matchKey,
  normalizeQuery,
  requestResults,
  uniqueMatches,
  type SearchAction,
  type SearchHit,
  type SearchMatch,
  type SearchSource,
  type SearchState,
} from './model';

export interface GlobalSearchProps<T extends SearchHit = SearchHit> {
  scopeKey: string;
  sources: ReadonlyArray<SearchSource<T>>;
  onSelect: (match: SearchMatch<T>, actionId?: string) => void;
  recent?: ReadonlyArray<SearchMatch<T>>;
  getActions?: (match: SearchMatch<T>) => ReadonlyArray<SearchAction>;
  renderEmpty?: (state: { query: string; clear: () => void }) => ReactNode;
  renderIcon?: (match: SearchMatch<T>) => ReactNode;
  label?: string;
  shortcut?: boolean;
  limit?: number;
  debounce?: number;
  trigger?: ComponentProps<typeof DialogTrigger>['render'];
  translate?: (label: string) => string;
  className?: string;
}

function identity(text: string) {
  return text;
}

export function GlobalSearch<T extends SearchHit>(props: GlobalSearchProps<T>) {
  return <Session key={props.scopeKey} {...props} />;
}

function Session<T extends SearchHit>(props: GlobalSearchProps<T>) {
  const {
    translate: t = identity,
    shortcut = true,
    trigger,
    className = '',
  } = props;

  const label = props.label ?? t('Search workspace');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const apple = useSyncExternalStore(
    subscribePlatform,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );

  useEffect(() => {
    if (!shortcut) {
      return;
    }

    function hotkey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        (!event.metaKey && !event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      ) {
        return;
      }

      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          (!open &&
            event.target.closest(
              'input,textarea,[role="dialog"],[role="alertdialog"],dialog',
            )))
      ) {
        return;
      }

      event.preventDefault();

      if (open) {
        input.current?.select();
      } else {
        setOpen(true);
      }
    }

    document.addEventListener('keydown', hotkey);
    return () => document.removeEventListener('keydown', hotkey);
  }, [open, shortcut]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          trigger ?? (
            <Button
              type="button"
              variant="outline"
              className="h-9 min-w-0 justify-start gap-2 font-normal"
            />
          )
        }
        aria-label={label}
        aria-keyshortcuts={shortcut ? 'Control+k Meta+k' : undefined}
      >
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
        {shortcut && (
          <kbd
            aria-hidden
            className="text-muted-foreground ms-auto rounded border px-1 text-xs"
          >
            {apple ? '⌘ K' : 'Ctrl K'}
          </kbd>
        )}
      </DialogTrigger>
      <DialogContent
        data-slot="global-search"
        initialFocus={input}
        showCloseButton={false}
        className={
          'flex h-[min(28rem,85dvh)] min-w-0 flex-col gap-0 overflow-hidden p-0 shadow-xl sm:max-w-xl ' +
          className
        }
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <DialogDescription className="sr-only">
          {t(
            'Use the arrow keys to select a result, Enter to open it and Escape to close.',
          )}
        </DialogDescription>
        {open && (
          <Results
            {...props}
            label={label}
            input={input}
            close={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

const subscribePlatform = () => () => {};

function useGroups<T extends SearchHit>({
  sources,
  query,
  sourceId,
  limit,
  debounce,
}: {
  sources: ReadonlyArray<SearchSource<T>>;
  query: string;
  sourceId: string | null;
  limit: number;
  debounce: number;
}) {
  const session = useMemo(
    () =>
      sources
        .filter((source) => sourceId === null || source.id === sourceId)
        .map((source) => ({ source, query, limit, debounce })),
    [sources, sourceId, query, limit, debounce],
  );

  type Group = (typeof session)[number];
  const [loaded, setLoaded] = useState(new Map<Group, SearchState<T>>());
  const cancel = useRef(new Map<Group, () => void>());
  const [previous, remember] = useState(session);

  if (previous !== session) {
    remember(session);
    setLoaded(new Map());
  }

  function load(group: Group) {
    const { source, query, limit, debounce } = group;

    if (!source.load) {
      return;
    }

    cancel.current.get(group)?.();

    const publish = (result: SearchState<T>) =>
      setLoaded((previous) => new Map(previous).set(group, result));

    cancel.current.set(
      group,
      requestResults(source.load, query, limit, query ? debounce : 0, publish),
    );
  }

  useEffect(() => {
    const pending = cancel.current;

    for (const group of session) {
      load(group);
    }

    return () => {
      for (const abort of pending.values()) {
        abort();
      }

      pending.clear();
    };
  }, [session]);

  return session.map((group) => {
    const { source } = group;
    const state = loaded.get(group);

    const remote = state?.status === 'ready' ? state.items : [];
    const items = source.items ? localResults(source.items, query) : remote;

    return {
      id: source.id,
      label: source.label,
      loading: !!source.load && !state,
      failed: state?.status === 'error',
      retry: () => {
        setLoaded((previous) => {
          const next = new Map(previous);
          next.delete(group);
          return next;
        });

        load(group);
      },
      matches: uniqueMatches(
        items.map((item) => ({ item, sourceId: source.id })),
        limit,
      ),
    };
  });
}

const none: Array<never> = [];

function Results<T extends SearchHit>(
  props: GlobalSearchProps<T> & {
    label: string;
    input: React.RefObject<HTMLInputElement | null>;
    close: () => void;
  },
) {
  const {
    input,
    close,
    label,
    sources,
    recent = none,
    translate: t = identity,
    getActions,
    renderIcon,
    onSelect,
  } = props;

  const [text, setText] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string>();
  const id = useId();
  const query = normalizeQuery(text);
  const limit = Math.max(1, Math.floor(props.limit ?? 6));

  const allowed = recent.filter((match) =>
    sources.some((source) => source.id === match.sourceId),
  );

  const showRecent = !query && filter === null && allowed.length > 0;

  const ResultIcon = showRecent ? History : Search;

  const results = useGroups({
    sources: showRecent ? none : sources,
    query,
    sourceId: filter,
    limit,
    debounce: props.debounce ?? 160,
  });

  const groups = showRecent
    ? [
        {
          id: 'recent',
          label: t('Recent'),
          matches: uniqueMatches(allowed, limit),
        },
      ]
    : results;

  const rows = groups.flatMap((group) => group.matches);

  const selected =
    rows.find((match) => matchKey(match) === highlight) ?? rows[0];

  const active = selected ? rows.indexOf(selected) : -1;
  const loading = results.some((group) => group.loading);
  const errors = results.filter((group) => group.failed);
  const actions = selected ? (getActions?.(selected) ?? none) : none;

  function choose(match: SearchMatch<T>, actionId?: string) {
    close();
    onSelect(match, actionId);
  }

  function selectSource(sourceId: string | null) {
    setFilter(sourceId);
    setHighlight(undefined);
    input.current?.focus();
  }

  useEffect(() => {
    if (active >= 0) {
      document
        .getElementById(id + '-' + active)
        ?.scrollIntoView({ block: 'nearest' });
    }
  }, [active, id, query, filter]);

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 px-4 py-2">
        {loading ? (
          <LoaderCircle
            aria-hidden
            className="text-muted-foreground size-5 motion-safe:animate-spin"
          />
        ) : (
          <Search aria-hidden className="text-muted-foreground size-5" />
        )}
        <Input
          ref={input}
          role="combobox"
          aria-label={label}
          aria-expanded={true}
          aria-autocomplete="list"
          aria-controls={id}
          aria-activedescendant={selected ? id + '-' + active : undefined}
          autoComplete="off"
          placeholder={label}
          value={text}
          className="h-10 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
          onChange={(event) => {
            setText(event.target.value);
            setHighlight(undefined);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !selected) {
              return;
            }

            if (event.key === 'Enter') {
              event.preventDefault();

              if (event.altKey && !actions.length) {
                return;
              }

              choose(selected, event.altKey ? actions[0]?.id : undefined);
            }

            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const delta = event.key === 'ArrowDown' ? 1 : -1;

              setHighlight(
                matchKey(rows[(active + delta + rows.length) % rows.length]!),
              );
            }
          }}
        />
        <DialogClose
          render={<Button type="button" variant="ghost" size="icon" />}
          aria-label={t('Close')}
        >
          <X />
        </DialogClose>
      </div>

      {(sources.length > 1 || showRecent || filter !== null) && (
        <div
          className="flex shrink-0 gap-1 overflow-x-auto px-3 pb-2"
          role="group"
          aria-label={t('Search in')}
        >
          {[{ id: null, label: t('All') }, ...sources].map((source) => (
            <Button
              key={JSON.stringify(source.id)}
              type="button"
              size="sm"
              variant={filter === source.id ? 'secondary' : 'ghost'}
              aria-pressed={filter === source.id}
              onClick={() => selectSource(source.id)}
            >
              {source.label}
            </Button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto border-t p-2">
        <div role="listbox" id={id} aria-label={t('Results')}>
          {groups.map(
            (group) =>
              group.matches.length > 0 && (
                <div key={group.id} role="group" aria-label={group.label}>
                  <div
                    aria-hidden
                    className="text-muted-foreground px-2 py-2 text-xs font-medium"
                  >
                    {group.label}
                  </div>
                  {group.matches.map((match) => {
                    const index = rows.indexOf(match);
                    const source = sources.find((s) => s.id === match.sourceId);
                    const icon = renderIcon?.(match);

                    return (
                      <div
                        key={matchKey(match)}
                        id={id + '-' + index}
                        data-slot="search-result"
                        role="option"
                        aria-selected={selected === match}
                        className="aria-selected:bg-muted flex cursor-pointer items-center gap-3 rounded-lg p-2"
                        onMouseMove={() => setHighlight(matchKey(match))}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(match)}
                      >
                        <span
                          aria-hidden
                          className="bg-background text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg border shadow-xs [&_svg]:size-4"
                        >
                          {icon === undefined ? <ResultIcon /> : icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {match.item.title}
                          </span>
                          {match.item.description && (
                            <span className="text-muted-foreground block truncate text-xs">
                              {match.item.description}
                            </span>
                          )}
                        </span>
                        {showRecent && (
                          <span className="text-muted-foreground max-w-1/3 truncate text-xs">
                            {source?.label}
                          </span>
                        )}
                        {selected === match && (
                          <CornerDownLeft
                            aria-hidden
                            className="text-muted-foreground size-4 shrink-0"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ),
          )}
        </div>
        <div
          role="status"
          className="text-muted-foreground text-center text-sm"
        >
          {loading && <p className="p-4">{t('Searching…')}</p>}
          {!rows.length &&
            !loading &&
            !errors.length &&
            (props.renderEmpty?.({
              query: text,
              clear: () => {
                setText('');
                selectSource(null);
              },
            }) ?? (
              <p className="p-8">{t('No results. Try a different search.')}</p>
            ))}
          {!!rows.length && (
            <span className="sr-only">
              {t('Results')}: {rows.length}
            </span>
          )}
        </div>
        {errors.map((group) => (
          <div
            key={group.id}
            className="flex items-center justify-between gap-2 p-3 text-sm"
          >
            <span role="alert">
              {group.label} · {t('Search failed')}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t('Retry') + ' ' + group.label}
              onClick={() => {
                group.retry();
                input.current?.focus();
              }}
            >
              {t('Retry')}
            </Button>
          </div>
        ))}
      </div>

      <div className="text-muted-foreground flex shrink-0 items-center gap-3 overflow-x-auto border-t px-4 py-2 text-xs">
        <span className="hidden items-center gap-1 whitespace-nowrap sm:flex">
          <ArrowUp className="size-3" />
          <ArrowDown className="size-3" />
          {t('Navigate')}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!selected}
          onClick={() => selected && choose(selected)}
        >
          <CornerDownLeft />
          {t('Open')}
        </Button>
        {selected &&
          actions.map((action, index) => (
            <Button
              key={action.id}
              type="button"
              size="sm"
              variant="outline"
              aria-keyshortcuts={index === 0 ? 'Alt+Enter' : undefined}
              className={'text-foreground ' + (index === 0 ? 'ms-auto' : '')}
              onClick={() => choose(selected, action.id)}
            >
              {action.label}
              {index === 0 && (
                <kbd
                  aria-hidden
                  className="text-muted-foreground hidden text-xs sm:inline"
                >
                  Alt ↵
                </kbd>
              )}
            </Button>
          ))}
      </div>
    </>
  );
}
