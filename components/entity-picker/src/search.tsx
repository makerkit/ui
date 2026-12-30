import {
  useCallback,
  useLayoutEffect,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { EntityDisplay, LockMark } from './display';
import {
  createSearch,
  messages,
  type Translate,
  normalize,
  unique,
  type Results,
  type Source,
  type Accessors,
} from './model';

// Inline accessors can change identity on every results update. Keep the
// current accessor available for deduplication without restarting the request.
function useItemId<T>(getId: Source<T>['getId']) {
  const latest = useRef(getId);

  useLayoutEffect(() => {
    latest.current = getId;
  }, [getId]);

  return useCallback((item: T) => latest.current(item), []);
}
export function useEntitySearch<T>(
  source: Source<T>,
  query: string,
  enabled = true,
) {
  const { loadOptions, scopeKey, minLength = 0, debounce = 220 } = source;
  const search = normalize(query);
  const active = enabled && search.length >= minLength;

  const [remote, setRemote] = useState<Results<T> & { token: object }>();

  const itemId = useItemId(source.getId);

  const session = useMemo(() => {
    if (!active || !loadOptions) {
      return;
    }

    const token = { search, scopeKey, debounce };

    const engine = createSearch(loadOptions, itemId, (state) =>
      setRemote({ ...state, token }),
    );

    return { engine, token };
  }, [active, search, scopeKey, loadOptions, debounce, itemId]);

  useEffect(() => {
    if (!session) {
      return;
    }

    session.engine.search(search, search ? debounce : 0);
    return session.engine.cancel;
  }, [session, search, debounce]);

  const [page, setPage] = useState({ search, scopeKey, count: 50 });

  if (page.search !== search || page.scopeKey !== scopeKey) {
    setPage({ search, scopeKey, count: 50 });
  }

  const count =
    page.search === search && page.scopeKey === scopeKey ? page.count : 50;

  const local = useMemo(() => {
    if (!active || !source.options) {
      return [];
    }

    const term = search.toLowerCase();

    return unique(
      source.options.filter(
        (item) =>
          !term ||
          (source.matches?.(item, search) ??
            [source.getLabel(item), source.getDescription?.(item)].some(
              (text) => text?.toLowerCase().includes(term),
            )),
      ),
      source.getId,
    );
  }, [active, source, search]);

  let result: Results<T>;

  if (session) {
    if (remote?.token === session.token) {
      result = remote;
    } else {
      result = { items: [], more: false, status: 'loading' };
    }
  } else {
    result = {
      items: local.slice(0, count),
      more: local.length > count,
      status: 'ready',
    };
  }

  const suggestions = enabled && !search ? (source.suggestions ?? []) : [];

  return {
    ...result,
    items: suggestions.length
      ? unique([...suggestions, ...result.items], source.getId)
      : result.items,
    tooShort: !active,
    retry: () => session?.engine.retry(),
    loadMore: () =>
      session
        ? session.engine.loadMore()
        : setPage({ search, scopeKey, count: count + 50 }),
  };
}
export function displayOf<T>(source: Accessors<T>, item: T) {
  return {
    label: source.getLabel(item),
    avatar: source.getAvatar?.(item),
    description: source.getDescription?.(item),
  };
}
export type SearchProps<T> = Source<T> & {
  label: string;
  selected?: ReadonlyArray<string>;
  translate?: Translate;
  locked?: ReadonlyArray<string>;
  multiple?: boolean;
  onSelect: (item: T) => void;
  renderOption?: (item: T, selected: boolean) => ReactNode;
  empty?: ReactNode;
  onCreate?: (search: string) => Promise<T | null>;
  /** Return false to omit Create or a reason to disable it for these results. */
  canCreate?: (context: {
    query: string;
    items: ReadonlyArray<T>;
    more: boolean;
    selected: ReadonlyArray<string>;
  }) => boolean | string | undefined;
  createLabel?: (search: string) => string;
  disabled?: boolean | undefined;
  actions?: ReactNode;
};
export function EntitySearch<T>(props: SearchProps<T>) {
  return <SearchPanel key={props.scopeKey} {...props} />;
}
function SearchPanel<T>(props: SearchProps<T>) {
  const { label, selected = [], onSelect, onCreate, getId, disabled } = props;

  const t = messages(props.translate);
  const [query, setQuery] = useState('');
  const [active, highlight] = useState(-1);
  const [creating, busy] = useState(false);
  const [error, fail] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const list = useId();

  const { items, status, more, retry, loadMore, tooShort } = useEntitySearch(
    props,
    query,
  );

  const loading = status === 'loading' || status === 'more';
  const selectedIds = new Set(selected);

  function getDisabled(item: T) {
    const id = getId(item);

    if (selectedIds.has(id) && props.locked?.includes(id)) {
      return t('Locked') || 'Locked';
    }

    return props.getDisabled?.(item);
  }

  const current = items[active];
  const search = normalize(query);

  const creation =
    onCreate && search && status === 'ready' && !tooShort
      ? (props.canCreate?.({ query: search, items, more, selected }) ?? true)
      : false;

  const [last, reset] = useState({ search, load: props.loadOptions });

  if (last.search !== search || last.load !== props.loadOptions) {
    reset({ search, load: props.loadOptions });
    highlight(-1);
  }

  useEffect(() => {
    if (active >= 0) {
      document
        .getElementById(list + '-' + active)
        ?.scrollIntoView({ block: 'nearest' });
    }
  }, [active, list]);

  function choose(item: T) {
    if (!disabled && !creating && !getDisabled(item)) {
      onSelect(item);
      input.current?.focus();
    }
  }
  // Creation may outlive the selection that launched it. Recheck the latest
  // eligibility and never replace a newer selection with the old draft.
  const selectionKey = JSON.stringify(selected);

  const latest = useRef({
    selectionKey,
    onSelect,
    getDisabled,
    disabled,
    onCreate,
  });

  useEffect(() => {
    latest.current = {
      selectionKey,
      onSelect,
      getDisabled,
      disabled,
      onCreate,
    };
  });

  async function create() {
    if (!onCreate || creating || disabled || creation !== true) {
      return;
    }

    busy(true);
    fail('');

    try {
      const item = await onCreate(search);

      if (mounted.current && item) {
        const now = latest.current;

        if (
          now.selectionKey !== selectionKey ||
          now.disabled ||
          !now.onCreate
        ) {
          fail(t('Selection changed. Review before adding.'));
        } else {
          const reason = now.getDisabled(item);

          if (reason) {
            fail(reason);
          } else {
            now.onSelect(item);
          }
        }
      }
    } catch (reason) {
      if (mounted.current) {
        fail(reason instanceof Error ? reason.message : t('Creation failed'));
      }
    } finally {
      if (mounted.current) {
        busy(false);
        requestAnimationFrame(() => input.current?.focus());
      }
    }
  }

  let message;

  if (tooShort) {
    message = t('Type at least {count} characters', props.minLength);
  } else if (loading) {
    if (status === 'more') {
      message = t('Loading more…');
    } else {
      message = t('Searching…');
    }
  } else if (status === 'failed') {
    message = t('Search failed');
  } else {
    message = t('{count} results', items.length);
  }

  return (
    <div
      data-slot="entity-search"
      className="flex min-h-0 flex-col gap-1 text-sm"
      data-interactive=""
    >
      <Input
        ref={input}
        autoFocus
        role="combobox"
        aria-autocomplete="list"
        aria-label={t('Search {label}').replace('{label}', () => label)}
        aria-expanded
        aria-controls={list}
        aria-activedescendant={current ? list + '-' + active : undefined}
        className="shrink-0"
        placeholder={t('Search {label}…').replace('{label}', () =>
          label.toLowerCase(),
        )}
        value={query}
        readOnly={creating || disabled}
        onChange={(e) => {
          setQuery(e.target.value);
          fail('');
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) {
            return;
          }

          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();

            if (current) {
              choose(current);
            }

            return;
          }

          if (
            !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) ||
            !items.length
          ) {
            return;
          }

          e.preventDefault();
          e.stopPropagation();
          const direction = e.key === 'ArrowUp' || e.key === 'End' ? -1 : 1;

          let index;

          if (e.key === 'Home') {
            index = -1;
          } else if (e.key === 'End' || (active < 0 && direction < 0)) {
            index = items.length;
          } else {
            index = active;
          }

          for (let n = 0; n < items.length; n++) {
            index = (index + direction + items.length) % items.length;

            if (!getDisabled(items[index]!)) {
              highlight(index);
              break;
            }
          }
        }}
      />
      {!search && props.actions}
      <div
        role="listbox"
        aria-label={label}
        aria-multiselectable={props.multiple}
        id={list}
        className="max-h-64 min-h-0 overflow-y-auto overscroll-contain"
      >
        {items.map((item, i) => {
          const id = getId(item);
          const checked = selectedIds.has(id);
          const reason = getDisabled(item);
          const group = props.getGroup?.(item);

          return (
            <div key={id} role="presentation">
              {group && (!i || group !== props.getGroup?.(items[i - 1]!)) && (
                <div className="text-muted-foreground px-2 pt-2 text-xs">
                  {group}
                </div>
              )}
              <div
                role="option"
                data-slot="entity-option"
                id={list + '-' + i}
                aria-selected={checked}
                aria-disabled={!!reason || creating || !!disabled}
                className={
                  'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md p-2 aria-disabled:cursor-default ' +
                  (active === i
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-muted')
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
              >
                <div className="min-w-0">
                  {props.renderOption?.(item, checked) ?? (
                    <EntityDisplay {...displayOf(props, item)} />
                  )}
                </div>
                {checked && props.locked?.includes(id) ? (
                  <LockMark label={t('Locked')} />
                ) : (
                  <span className="text-muted-foreground flex max-w-[45%] items-center gap-1 text-end text-xs">
                    {reason}
                    {checked && (
                      <svg
                        aria-hidden="true"
                        className="text-foreground size-4 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                    )}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div
        role="status"
        className={
          items.length && status === 'ready'
            ? 'sr-only'
            : 'text-muted-foreground p-2 text-xs'
        }
      >
        {message}
      </div>
      {!items.length && !tooShort && status === 'ready' && props.empty}
      {status === 'failed' && (
        <Button type="button" variant="outline" onClick={retry}>
          {t('Retry')}
        </Button>
      )}
      {more && (
        <Button type="button" variant="ghost" onClick={loadMore}>
          {t('Load more')}
        </Button>
      )}
      {creation !== false && (
        <Button
          type="button"
          variant="outline"
          disabled={creating || disabled || creation !== true}
          aria-describedby={
            typeof creation === 'string' ? list + '-create' : undefined
          }
          onClick={() => void create()}
        >
          <span className="truncate">
            {creating
              ? t('Creating…')
              : (props.createLabel?.(search) ??
                t('Create “{search}”').replace('{search}', () => search))}
          </span>
        </Button>
      )}
      {typeof creation === 'string' && (
        <span
          id={list + '-create'}
          role="status"
          className="text-muted-foreground text-xs"
        >
          {creation}
        </span>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
