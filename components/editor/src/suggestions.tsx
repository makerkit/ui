import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  type MenuResolution,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";
import { autoUpdate, computePosition, flip, shift, offset } from "@floating-ui/dom";
import { COMMAND_PRIORITY_CRITICAL, $createTextNode } from "lexical";
import { Item, ItemContent, ItemTitle, ItemDescription } from "@kit/ui/item";
import { $createMention } from "./nodes";
import type {
  MentionSource,
  SuggestionResults,
  EditorCommand,
  Suggestion,
  Translate,
  SurfaceProps,
} from "./types";
class Option extends MenuOption {
  constructor(readonly item: EditorCommand | Suggestion) {
    super("entityType" in item ? item.entityType + ":" + item.id : item.id);
  }
}
type Props = {
  sources: SurfaceProps["mentions"];
  commands: EditorCommand[];
  trigger: string;
  slash: boolean;
  menu: RefObject<boolean>;
  t: Translate;
};
const idle: SuggestionResults = { items: [], status: "ready" };
function useIdle() {
  return idle;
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
    if (!search || !enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await search(query, controller.signal);
        if (!controller.signal.aborted) set({ items, status: "ready", query });
      } catch {
        if (!controller.signal.aborted)
          set({
            items: [],
            status: "error",
            query,
            retry: () => {
              set(undefined);
              retry((n) => n + 1);
            },
          });
      }
    }, source.debounce ?? 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, search, attempt, enabled, source?.debounce]);
  const useResults = source?.useResults ?? useIdle;
  const external = useResults(query, enabled);
  return search ? (result?.query === query ? result : { items: [], status: "loading" }) : external;
}
export default function Suggestions(p: Props) {
  const [token, query] = useState("");
  const sources: readonly MentionSource[] = p.sources
    ? Array.isArray(p.sources)
      ? p.sources
      : [p.sources]
    : [];
  const triggers = [...sources.map((s) => s.trigger ?? "@"), ...(p.slash ? [p.trigger] : [])];
  const symbol = triggers.find((s) => token.startsWith(s)) ?? "";
  const source = sources.find((s) => (s.trigger ?? "@") === symbol);
  return (
    <Menu
      {...p}
      key={sources.map((s) => s.trigger ?? "@").join("|")}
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
    triggers: string[];
    token: string;
    symbol: string;
    query: (s: string) => void;
  },
) {
  const [editor] = useLexicalComposerContext();
  const [anchor, set] = useState<MenuResolution>();
  const q = p.token.slice(p.symbol.length);
  const [remote, update] = useState<{ token: string; data: SuggestionResults }>();
  const current = remote?.token === p.token ? remote.data : undefined;
  const results: readonly (Suggestion | EditorCommand)[] = p.source
    ? (current?.items ?? [])
    : p.commands.filter((c) =>
        [c.label, c.group, ...(c.keywords ?? [])].join(" ").toLowerCase().includes(q.toLowerCase()),
      );
  const options = results.filter((c) => !c.disabled).map((c) => new Option(c));
  const match = useCallback(
    (text: string) => {
      if (editor.isComposing()) return null;
      const word = text.match(/(?:^|\s)(\S{1,64})$/u)?.[1];
      if (!word || !p.triggers.some((s) => word.startsWith(s))) return null;
      return {
        leadOffset: text.length - word.length,
        matchingString: word,
        replaceableString: word,
      };
    },
    [editor, p.triggers.join("|")],
  );
  const ref = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = anchorRef.current;
    if (el) {
      el.setAttribute("aria-owns", options.map((_, i) => "typeahead-item-" + i).join(" "));
    }
  });
  useLayoutEffect(() => {
    const el = ref.current,
      root = editor.getRootElement();
    if (!el || !anchor || !root) return;
    const target = { contextElement: root, getBoundingClientRect: anchor.getRect };
    return autoUpdate(target, el, () => {
      void computePosition(target, el, {
        middleware: [offset(5), flip(), shift({ padding: 8 })],
        placement: "bottom-start",
      }).then(({ x, y }) => Object.assign(el.style, { left: x + "px", top: y + "px" }));
    });
  }, [editor, anchor, options.length]);
  const { menu, query, t } = p;
  const close = useCallback(() => {
    menu.current = false;
    set(undefined);
    query("");
  }, [menu, query]);
  return (
    <>
      {p.source && (
        <Results key={p.symbol} source={p.source} token={p.token} q={q} update={update} />
      )}
      <LexicalTypeaheadMenuPlugin
        triggerFn={match}
        options={options}
        commandPriority={COMMAND_PRIORITY_CRITICAL}
        preselectFirstItem
        onQueryChange={useCallback(
          (s: string | null) => {
            query(s ?? "");
            menu.current = !!s;
          },
          [query, menu],
        )}
        onOpen={useCallback(
          (r: MenuResolution) => {
            set(r);
            menu.current = true;
          },
          [menu],
        )}
        onClose={close}
        onSelectOption={({ item }, node, dismiss) => {
          if (!node || node.getTextContent() !== p.token || editor.isComposing() || item.disabled) {
            dismiss();
            return;
          }
          if ("entityType" in item) {
            const mention = $createMention({ ...item, trigger: p.symbol });
            node.replace(mention);
            mention.insertAfter($createTextNode(" ")).selectEnd();
          } else {
            node.select();
            node.remove();
            item.onSelect(editor);
          }
          dismiss();
        }}
        menuRenderFn={(target, controls) => {
          anchorRef.current = target.current;
          return (
            <div
              ref={ref}
              className="absolute z-50 max-h-[min(18rem,45vh)] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
              role="presentation"
              onMouseDown={(e) => e.preventDefault()}
            >
              {!options.length && (
                <div role="status" className="p-2 text-muted-foreground">
                  {p.source && (!current || current.status === "loading") ? (
                    t("Searching…")
                  ) : current?.status === "error" ? (
                    <button type="button" onClick={current.retry}>
                      {t("Search failed. Retry")}
                    </button>
                  ) : (
                    t("No matches")
                  )}
                </div>
              )}
              {options.map((o, i) => {
                const item = o.item,
                  group = "group" in item ? item.group : undefined;
                const prev = options[i - 1]?.item;
                return (
                  <div key={o.key}>
                    {group && (!prev || !("group" in prev) || prev.group !== group) && (
                      <div className="px-2 py-1 text-xs text-muted-foreground">{group}</div>
                    )}
                    <Item
                      role="option"
                      id={"typeahead-item-" + i}
                      ref={(el) => o.setRefElement(el)}
                      aria-selected={controls.selectedIndex === i}
                      onMouseMove={() => controls.setHighlightedIndex(i)}
                      onClick={() => controls.selectOptionAndCleanUp(o)}
                      className="cursor-pointer gap-2 rounded-md px-2 py-1.5 aria-selected:bg-accent [&_svg]:size-4"
                    >
                      {item.icon}
                      <ItemContent>
                        <ItemTitle>{item.label}</ItemTitle>
                        {item.description && <ItemDescription>{item.description}</ItemDescription>}
                      </ItemContent>
                    </Item>
                  </div>
                );
              })}
              {results
                .filter((c) => c.disabled)
                .map((c) => (
                  <div key={c.id} aria-disabled className="p-2 opacity-50">
                    {c.label}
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
  const signature = JSON.stringify(
    data.items.map(({ id, entityType, label, description, disabled }) => [
      id,
      entityType,
      label,
      description,
      disabled,
    ]),
  );
  useLayoutEffect(() => update({ token, data }), [token, data.status, signature, update]);
  return null;
}
