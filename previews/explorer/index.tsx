'use client';
import {
  ArrowUpRight,
  Bookmark,
  Box,
  ChevronRight,
  ExternalLink,
  Layers,
  LayoutGrid,
  PanelLeft,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';

import { Artwork } from './art';
import { sharedDeals, type Item, type Story } from './catalog';
import { ExamplePrompt } from './prompt';

// Single-component hosts mount the minimal example without its story module.
const standalonePrompts: Record<string, string> = {
  timeline:
    'Use ActivityTimeline from @kit/timeline for ordered, authorized record history. Preserve the server order and stable event IDs.',
  editor:
    'Use @kit/editor for a record description and a comment composer. Validate versioned JSON and reauthorize references on the server.',
  properties:
    'Use @kit/properties for a group of editable invoice fields with explicit currency units, PropertyChanges review and version-aware submission.',
  'data-table':
    'Use DataTable from @kit/data-table with typed columns, stable getRowId and the existing collection. Disable controls and pagination for a short list.',
  filters:
    'Use defineFilters and useFilters from @kit/filters. Connect FilterSearch, FilterBuilder and ActiveFilters to one query and apply it to the existing directory. Add a clear action and save personal views.',
  'entity-picker':
    'Use EntityPicker and EntityMultiPicker from @kit/entity-picker to select records in the existing form. Submit stable IDs, resolve saved labels, handle disabled options and retry failed searches.',
};

function link(item: Item, story: Story) {
  return '#/' + item.id + '/' + encodeURIComponent(story.name.toLowerCase());
}

const navStyle =
  'flex items-center gap-2 rounded-md px-2.5 py-2 text-sm hover:bg-muted aria-[current=page]:bg-blue-500/10 aria-[current=page]:font-medium aria-[current=page]:text-blue-600 dark:aria-[current=page]:text-blue-400';

export default function Explorer({
  host,
  items: catalog,
}: {
  host: string;
  items: Item[];
}) {
  const items = sharedDeals(catalog);
  const [path, setPath] = useState<string>();
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [version, setVersion] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLElement>(null);

  useEffect(() => {
    function navigate() {
      setPath(window.location.hash);
      setMobile(false);
      canvas.current?.scrollTo(0, 0);
    }

    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)
      )
        return;

      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setCollapsed(false);
        setMobile(window.matchMedia('(max-width: 767px)').matches);
        requestAnimationFrame(() => input.current?.select());
      }
    }

    navigate();
    window.addEventListener('hashchange', navigate);
    window.addEventListener('keydown', shortcut);

    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('keydown', shortcut);
    };
  }, []);

  useEffect(() => {
    if (path && path !== '#/') {
      navigation.current
        ?.querySelector('[aria-current="page"]')
        ?.scrollIntoView({ block: 'nearest' });
    }
  }, [path, mobile, collapsed]);

  const active = items.find((item) =>
    item.stories.some((story) => link(item, story) === path),
  );

  const story = active?.stories.find(
    (example) => link(active, example) === path,
  );

  const search = query.trim().toLowerCase();

  const matches = items
    .map((item) => ({
      ...item,
      stories: item.stories.filter((example) =>
        [item.title, item.packageName, example.name].some((text) =>
          text.toLowerCase().includes(search),
        ),
      ),
    }))
    .filter((item) => item.stories.length);

  return (
    <div className="bg-background text-foreground flex h-dvh">
      <aside
        className={
          'bg-muted/30 w-full shrink-0 flex-col border-r md:w-64 ' +
          (mobile ? 'flex' : 'hidden') +
          (collapsed ? ' md:hidden' : ' md:flex')
        }
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <a
            href="#/"
            onClick={() => setMobile(false)}
            className="flex items-center gap-2.5 font-semibold tracking-tight"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-blue-600 text-white">
              <Layers size={17} />
            </span>
            MakerKit UI
          </a>
          <a
            href="https://ui.makerkit.dev/changelog"
            aria-label="Changelog for MakerKit UI v1 Alpha"
            className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-semibold tracking-normal text-amber-900 dark:bg-amber-400/15 dark:text-amber-300"
          >
            v1 Alpha
          </a>
          <button
            className="p-2 md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="bg-background text-muted-foreground focus-within:ring-ring mx-3 mb-5 flex items-center gap-2 rounded-lg border px-2.5 shadow-xs focus-within:ring-2">
          <Search size={16} />
          <input
            ref={input}
            disabled={path === undefined}
            aria-label="Search components and stories"
            className="text-foreground h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
            placeholder="Find components"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('');
            }}
          />
          {query ? (
            <button
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                input.current?.focus();
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <kbd className="hidden text-xs md:block">⌘K</kbd>
          )}
        </div>
        <nav
          ref={navigation}
          aria-label="Component explorer"
          className="min-h-0 flex-1 overflow-auto px-3 pb-5"
        >
          <a
            href="#/"
            aria-current={!active ? 'page' : undefined}
            className={navStyle}
            onClick={() => {
              setQuery('');
              setMobile(false);
            }}
          >
            <LayoutGrid size={16} />
            Overview
          </a>
          <h2 className="text-muted-foreground mx-2.5 mt-7 mb-2 text-[11px] font-semibold tracking-widest uppercase">
            Components
          </h2>
          {matches.map((item) => (
            <details key={item.id + search} open className="group mb-1">
              <summary className="hover:bg-muted flex cursor-pointer list-none items-center gap-1.5 rounded-md py-2 ps-1 text-sm font-medium">
                <ChevronRight
                  size={14}
                  className="text-muted-foreground group-open:rotate-90"
                />
                <Box size={15} className="text-blue-500" />
                {item.title}
              </summary>
              <div className="ms-7 border-s ps-2">
                {item.stories.map((example) => (
                  <a
                    key={example.name}
                    onClick={() => setMobile(false)}
                    aria-current={
                      path === link(item, example) ? 'page' : undefined
                    }
                    href={link(item, example)}
                    className={navStyle}
                  >
                    <Bookmark size={13} className="text-teal-500" />
                    {example.name}
                  </a>
                ))}
              </div>
            </details>
          ))}
          {!matches.length && (
            <p className="text-muted-foreground p-2 text-sm">
              No matching stories
            </p>
          )}
        </nav>
        <div className="text-muted-foreground flex items-center gap-2 border-t px-5 py-4 font-mono text-xs">
          <Box size={15} />
          {host}
        </div>
      </aside>
      <div
        className={
          'min-w-0 flex-1 flex-col md:flex ' + (mobile ? 'hidden' : 'flex')
        }
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 text-sm sm:px-5">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Toggle navigation"
            onClick={() =>
              window.matchMedia('(min-width: 768px)').matches
                ? setCollapsed(!collapsed)
                : setMobile(!mobile)
            }
          >
            <PanelLeft />
          </Button>
          <span className="mx-1 h-4 border-s" />
          {active && story ? (
            <>
              <a
                href="#/"
                className="text-muted-foreground hover:text-foreground hidden truncate sm:block"
              >
                Components
              </a>
              <ChevronRight
                size={14}
                className="text-muted-foreground hidden shrink-0 sm:block"
              />
              <span className="hidden truncate sm:block">{active.title}</span>
              <ChevronRight
                size={14}
                className="text-muted-foreground hidden shrink-0 sm:block"
              />
              <span className="truncate font-medium">{story.name}</span>
              <ExamplePrompt
                plugins={catalog}
                key={path}
                name={active.title + ' / ' + story.name}
                instructions={
                  story.prompt ??
                  standalonePrompts[active.id] ??
                  'Use ' +
                    active.packageName +
                    ' to implement the core workflow for this example. ' +
                    active.description +
                    '.'
                }
              />
              <Button
                variant="ghost"
                size="icon"
                title="Remount story"
                aria-label="Remount story"
                onClick={() => setVersion((v) => v + 1)}
              >
                <RotateCcw />
              </Button>
              <a
                className="hover:bg-muted rounded-md p-2"
                title="Open standalone playground"
                aria-label="Open standalone playground"
                href={story.href ?? '/' + active.id}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} />
              </a>
            </>
          ) : (
            <span className="font-medium">Overview</span>
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-auto" ref={canvas}>
          {active && story ? (
            <story.render key={`${path}-${version}`} />
          ) : (
            <main className="mx-auto max-w-6xl px-5 py-10 sm:px-10 sm:py-14 lg:px-14">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Components
              </h1>
              <p className="text-muted-foreground mt-2 mb-8 text-sm">
                {items.length} {items.length === 1 ? 'component' : 'components'}{' '}
                ·{' '}
                {items.reduce((count, item) => count + item.stories.length, 0)}{' '}
                stories
              </p>
              <div className="grid gap-6 lg:grid-cols-2">
                {matches.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border shadow-xs"
                  >
                    <a
                      href={link(item, item.stories[0]!)}
                      className="group flex-1 focus-visible:outline-offset-[-3px]"
                    >
                      <Artwork id={item.id} />
                      <div className="p-5">
                        <h2 className="flex items-center justify-between text-lg font-semibold tracking-tight">
                          {item.title}
                          <ArrowUpRight
                            className="text-muted-foreground group-hover:text-foreground"
                            size={18}
                          />
                        </h2>
                        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </a>
                    <div className="mx-5 flex flex-wrap gap-x-4 gap-y-2 border-t py-4">
                      {item.stories.map((example) => (
                        <a
                          key={example.name}
                          className="flex items-center gap-1 text-xs font-medium hover:underline"
                          href={link(item, example)}
                        >
                          <Bookmark className="text-teal-500" size={13} />
                          {example.name}
                        </a>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
              {!matches.length && (
                <div>
                  No components found.{' '}
                  <button onClick={() => setQuery('')} className="underline">
                    Clear search
                  </button>
                </div>
              )}
            </main>
          )}
        </div>
      </div>
    </div>
  );
}
