import {
  autoUpdate,
  computePosition,
  flip,
  shift,
  offset,
} from '@floating-ui/dom';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  type MenuResolution,
} from '@lexical/react/LexicalTypeaheadMenuPlugin';
import { COMMAND_PRIORITY_CRITICAL, $createTextNode } from 'lexical';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Item, ItemContent, ItemTitle, ItemDescription } from '@kit/ui/item';

import { $createMention } from './nodes';
import type {
  MentionSource,
  SuggestionResults,
  EditorCommand,
  Suggestion,
  Translate,
  SurfaceProps,
} from './types';
type Continuation = Pick<
  EditorCommand,
  'label' | 'icon' | 'description' | 'disabled'
> & {
  request: (() => void) | undefined;
};

class Option extends MenuOption {
  readonly item: EditorCommand | Suggestion | Continuation;
  readonly content?: ReactNode;

  constructor(item: Option['item'], content?: ReactNode) {
    const id = 'id' in item ? item.id : 'continuation';
    super('entityType' in item ? item.entityType + ':' + id : id);
    this.item = item;
    this.content = content;
  }
}

type Props = {
  sources: SurfaceProps['mentions'];
  renderSuggestion: SurfaceProps['renderSuggestion'];
  matchesCommand: SurfaceProps['matchesCommand'];
  commands: Array<EditorCommand>;
  trigger: string;
  slash: boolean;
  menu: (active: boolean) => void;
  t: Translate;
};

const idle: SuggestionResults = { items: [], status: 'ready' };

function useIdle() {
  return idle;
}

function defaultContent(item: EditorCommand | Suggestion | Continuation) {
  return (
    <>
      {item.icon}
      <ItemContent>
        <ItemTitle>{item.label}</ItemTitle>
        {item.description && (
          <ItemDescription>{item.description}</ItemDescription>
        )}
      </ItemContent>
    </>
  );
}

function useSearch(
  source: MentionSource | undefined,
  query: string,
  enabled: boolean,
): SuggestionResults {
  const search = source?.search;
  const [result, set] = useState<SuggestionResults & { query: string }>();
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (!search || !enabled) {
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const items = await search(query, controller.signal);

        if (!controller.signal.aborted) {
          set({ items, status: 'ready', query });
        }
      } catch {
        if (!controller.signal.aborted) {
          set({
            items: [],
            status: 'error',
            query,
            retry: () => {
              set(undefined);
              retry((n) => n + 1);
            },
          });
        }
      }
    }, source.debounce ?? 160);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, search, attempt, enabled, source?.debounce]);

  const useResults = source?.useResults ?? useIdle;
  const external = useResults(query, enabled);

  if (search) {
    if (result?.query === query) {
      return result;
    }

    return { items: [], status: 'loading' };
  }

  return external;
}
export default function Suggestions(p: Props) {
  const [token, query] = useState('');

  const sources: ReadonlyArray<MentionSource> = [p.sources ?? []].flat();

  const triggers = [
    ...sources.map((s) => s.trigger ?? '@'),
    ...(p.slash ? [p.trigger] : []),
  ];

  const symbol = triggers.find((s) => token.startsWith(s)) ?? '';
  const source = sources.find((s) => (s.trigger ?? '@') === symbol);

  return (
    <Menu
      {...p}
      key={sources.map((s) => s.trigger ?? '@').join('|')}
      token={token}
      symbol={symbol}
      source={source}
      query={query}
      triggers={triggers}
    />
  );
}
function Menu(
  p: Props & {
    source: MentionSource | undefined;
    triggers: Array<string>;
    token: string;
    symbol: string;
    query: (s: string) => void;
  },
) {
  const [editor] = useLexicalComposerContext();
  const [anchor, set] = useState<MenuResolution>();
  const q = p.token.slice(p.symbol.length);

  const [remote, update] = useState<{
    token: string;
    data: SuggestionResults;
  }>();

  const current =
    p.source && remote?.token === p.token ? remote.data : undefined;

  const results: ReadonlyArray<Suggestion | EditorCommand> = p.source
    ? (current?.items ?? [])
    : p.commands.filter(
        (c) =>
          (p.token ? p.matchesCommand?.(c, q) : undefined) ??
          [c.label, c.group, ...(c.keywords ?? [])]
            .join(' ')
            .toLowerCase()
            .includes(q.toLowerCase()),
      );

  const options: Array<Option> = [];
  const disabled: Array<Option> = [];

  for (const item of results) {
    const content =
      p.token && p.renderSuggestion
        ? p.renderSuggestion(
            'entityType' in item
              ? { kind: 'mention', item, query: q, trigger: p.symbol }
              : { kind: 'command', item, query: q, trigger: p.symbol },
            item.disabled ? item.label : defaultContent(item),
          )
        : undefined;

    if (content === null) {
      continue;
    }

    (item.disabled ? disabled : options).push(new Option(item, content));
  }
  // Keep a stable option for the continuation while loading. Enter cannot
  // accidentally insert the previous match during a retry or a slow page.
  if (current?.status === 'more') {
    options.push(
      new Option({
        label: p.t('Loading more…'),
        request: undefined,
        disabled: true,
      }),
    );
  } else if (current?.status === 'error' && current.retry) {
    options.push(
      new Option({
        label: p.t('Search failed. Retry'),
        request: current.retry,
      }),
    );
  } else if (current?.status === 'ready' && current.more && current.loadMore) {
    options.push(
      new Option({ label: p.t('Load more'), request: current.loadMore }),
    );
  }

  const triggerKey = JSON.stringify(p.triggers);

  const match = useCallback(
    (text: string) => {
      if (editor.isComposing()) {
        return null;
      }

      const word = text.match(/(?:^|\s)(\S{1,64})$/u)?.[1];

      if (
        !word ||
        !(JSON.parse(triggerKey) as Array<string>).some((s) =>
          word.startsWith(s),
        )
      ) {
        return null;
      }

      return {
        leadOffset: text.length - word.length,
        matchingString: word,
        replaceableString: word,
      };
    },
    [editor, triggerKey],
  );

  const ref = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = anchorRef.current;

    if (el) {
      el.setAttribute(
        'aria-owns',
        options.map((_, i) => 'typeahead-item-' + i).join(' '),
      );
    }
  });

  useLayoutEffect(() => {
    const el = ref.current,
      root = editor.getRootElement();

    if (!el || !anchor || !root) {
      return;
    }

    const target = {
      contextElement: root,
      getBoundingClientRect: anchor.getRect,
    };

    return autoUpdate(target, el, () => {
      void computePosition(target, el, {
        middleware: [offset(5), flip(), shift({ padding: 8 })],
        placement: 'bottom-start',
      }).then(({ x, y }) =>
        Object.assign(el.style, { left: x + 'px', top: y + 'px' }),
      );
    });
  }, [editor, anchor, options.length]);

  const { menu, query, t } = p;

  // A parent can remove mention or command capabilities while the menu is open.
  useLayoutEffect(
    () => () => {
      menu(false);
    },
    [menu],
  );

  const close = useCallback(() => {
    menu(false);
    set(undefined);
    query('');
  }, [menu, query]);

  return (
    <>
      {p.source && (
        <Results
          key={p.symbol}
          source={p.source}
          token={p.token}
          q={q}
          update={update}
        />
      )}
      <LexicalTypeaheadMenuPlugin
        triggerFn={match}
        options={options}
        commandPriority={COMMAND_PRIORITY_CRITICAL}
        preselectFirstItem
        onQueryChange={useCallback(
          (s: string | null) => {
            query(s ?? '');
            menu(!!s);
          },
          [query, menu],
        )}
        onOpen={useCallback(
          (r: MenuResolution) => {
            set(r);
            menu(true);
          },
          [menu],
        )}
        onClose={close}
        onSelectOption={({ item }, node, dismiss) => {
          if (
            !node ||
            node.getTextContent() !== p.token ||
            editor.isComposing()
          ) {
            dismiss();
            return;
          }

          if (item.disabled) {
            return;
          }

          if (!('id' in item)) {
            item.request?.();
            return;
          }

          if ('entityType' in item) {
            const mention = $createMention({ ...item, trigger: p.symbol });
            node.replace(mention);
            mention.insertAfter($createTextNode(' ')).selectEnd();
          } else {
            node.select();
            node.remove();
            item.onSelect(editor);
          }

          dismiss();
        }}
        menuRenderFn={(target, controls) => {
          anchorRef.current = target.current;

          const renderResults = () => {
            if (p.source && (!current || current.status === 'loading')) {
              return t('Searching…');
            }

            if (current?.status === 'error') {
              return t('Search failed.');
            }

            return t('No matches');
          };

          return (
            <div
              ref={ref}
              className="bg-popover text-popover-foreground absolute z-50 max-h-[min(18rem,45vh)] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border p-1 text-sm shadow-lg"
              role="presentation"
              onMouseDown={(e) => e.preventDefault()}
            >
              {(!options.length ||
                (current?.status === 'error' && !current.retry)) && (
                <div role="status" className="text-muted-foreground p-2">
                  {renderResults()}
                </div>
              )}
              {options.map((o, i) => {
                const item = o.item,
                  group = 'group' in item ? item.group : undefined;

                const prev = options[i - 1]?.item;

                return (
                  <div key={o.key}>
                    {group &&
                      (!prev || !('group' in prev) || prev.group !== group) && (
                        <div className="text-muted-foreground px-2 py-1 text-xs">
                          {group}
                        </div>
                      )}
                    <Item
                      role="option"
                      id={'typeahead-item-' + i}
                      ref={(el) => o.setRefElement(el)}
                      aria-selected={controls.selectedIndex === i}
                      aria-disabled={item.disabled}
                      onMouseMove={() => controls.setHighlightedIndex(i)}
                      onClick={() => controls.selectOptionAndCleanUp(o)}
                      className="aria-selected:bg-accent cursor-pointer gap-2 rounded-md px-2 py-1.5 [&_svg]:size-4"
                    >
                      {o.content === undefined
                        ? defaultContent(item)
                        : o.content}
                    </Item>
                  </div>
                );
              })}
              {disabled.map((o) => (
                <div key={o.key} aria-disabled className="p-2 opacity-50">
                  {o.content === undefined ? o.item.label : o.content}
                </div>
              ))}
            </div>
          );
        }}
      />
    </>
  );
}

function Results({
  source,
  token,
  q,
  update,
}: {
  source: MentionSource;
  token: string;
  q: string;
  update: (value: { token: string; data: SuggestionResults }) => void;
}) {
  const data = useSearch(source, q, true);
  // App hooks can return new callbacks every render, even when their visible
  // options are unchanged. Keep actions current without a render loop.
  const latest = useRef(data);

  useLayoutEffect(() => {
    latest.current = data;
  });

  const signature = JSON.stringify(
    data.items.map(({ id, entityType, label, description, disabled }) => [
      id,
      entityType,
      label,
      description,
      disabled,
    ]),
  );

  const hasRetry = !!data.retry,
    hasMore = !!data.loadMore;

  useLayoutEffect(
    () =>
      update({
        token,
        data: {
          ...latest.current,
          ...(hasRetry && { retry: () => latest.current.retry?.() }),
          ...(hasMore && { loadMore: () => latest.current.loadMore?.() }),
        },
      }),
    [token, data.status, data.more, hasMore, hasRetry, signature, update],
  );

  return null;
}
