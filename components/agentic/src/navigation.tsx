'use client';

import {
  ChevronRight,
  CircleDot,
  Folder,
  FolderOpen,
  LoaderCircle,
  PanelLeftClose,
  Plus,
  Search,
  SquarePen,
  X,
} from 'lucide-react';
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { ScrollShadow } from './scroll-shadow';

export type SessionActivity = 'idle' | 'running' | 'waiting';

export interface SessionProject {
  id: string;
  label: string;
}

export interface SessionRow<T> {
  item: T;
  id: string;
  label: string;
  project: SessionProject | null;
  active: boolean;
  activity: SessionActivity;
}

export interface SessionNavigationProps<T> {
  /** Supply only authorized rows in newest-first order. */
  items: ReadonlyArray<T>;
  active: string | null;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getProject?: (item: T) => string | null | undefined;
  getActivity?: (item: T) => SessionActivity;
  /** Optionally name and order folders, including projects without sessions. */
  projects?: ReadonlyArray<SessionProject>;
  onSelect: (id: string) => void;
  onNew?: (projectId: string | null) => void;
  onClose?: () => void;
  heading?: ReactNode;
  footer?: ReactNode;
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Use false for application-filtered results. */
  filter?: false | ((row: SessionRow<T>, query: string) => boolean);
  loading?: boolean;
  expandedProjects?: ReadonlySet<string>;
  defaultExpandedProjects?: ReadonlyArray<string>;
  onExpandedChange?: (ids: ReadonlySet<string>) => void;
  recentLimit?: number;
  /** Replace the noninteractive label within its bound button. */
  renderItem?: (row: SessionRow<T>) => ReactNode;
  /** Add independent actions alongside the selection button. */
  renderActions?: (row: SessionRow<T>) => ReactNode;
  renderProject?: (
    project: SessionProject & { count: number; expanded: boolean },
  ) => ReactNode;
  labels?: Partial<{
    sessions: string;
    close: string;
    search: string;
    dismiss: string;
    newChat: string;
    newIn: (project: string) => string;
    projects: string;
    recents: string;
    results: string;
    empty: string;
    noResults: string;
    searching: string;
    more: string;
    less: string;
    running: string;
    waiting: string;
  }>;
  className?: string;
}

const english = {
  sessions: 'Sessions',
  close: 'Close sessions',
  search: 'Search sessions',
  dismiss: 'Close search',
  newChat: 'New chat',
  newIn: (project: string) => 'New chat in ' + project,
  projects: 'Projects',
  recents: 'Recents',
  results: 'Search results',
  empty: 'No sessions yet',
  noResults: 'No matching sessions',
  searching: 'Searching…',
  more: 'Show more',
  less: 'Show less',
  running: 'Running',
  waiting: 'Needs your input',
};

interface Group<T> {
  project: SessionProject;
  rows: Array<SessionRow<T>>;
}

function organize<T>({
  items,
  getId,
  getLabel,
  getProject,
  getActivity,
  projects,
  active,
}: SessionNavigationProps<T>) {
  const groups = new Map<string, Group<T>>();
  const seen = new Set<string>();

  for (const project of projects ?? []) {
    if (!project.id || groups.has(project.id)) {
      throw new Error('Project IDs must be unique and nonempty.');
    }

    groups.set(project.id, { project, rows: [] });
  }

  const rows = items.map((item) => {
    const id = getId(item);

    if (!id || seen.has(id)) {
      throw new Error('Session IDs must be unique and nonempty.');
    }

    seen.add(id);
    const key = getProject?.(item);

    if (key && !groups.has(key)) {
      groups.set(key, { project: { id: key, label: key }, rows: [] });
    }

    const group = key ? groups.get(key) : undefined;

    const row: SessionRow<T> = {
      id,
      item,
      label: getLabel(item),
      project: group?.project ?? null,
      active: active === id,
      activity: getActivity?.(item) ?? 'idle',
    };

    group?.rows.push(row);
    return row;
  });

  return { groups: Array.from(groups.values()), rows };
}

function matches<T>(row: SessionRow<T>, query: string) {
  const searchable = [row.label, row.project?.label]
    .join(' ')
    .toLocaleLowerCase();

  return query
    .toLocaleLowerCase()
    .split(/\s+/u)
    .every((word) => searchable.includes(word));
}

const rowClass =
  'h-8 w-full min-w-0 shrink justify-start gap-2 rounded-lg px-2 text-start text-[13px] font-normal hover:bg-foreground/5 aria-[current=page]:bg-foreground/10 dark:hover:bg-foreground/10';

const caption = 'text-muted-foreground px-2 pb-1.5 text-xs font-medium';

export function SessionNavigation<T>(props: SessionNavigationProps<T>) {
  const {
    active,
    onSelect,
    onNew,
    onClose,
    heading,
    footer,
    renderActions,
    renderItem,
    renderProject,
    query,
    onQueryChange,
    filter = matches,
    loading,
    expandedProjects,
    onExpandedChange,
    recentLimit = 8,
  } = props;

  const labels = { ...english, ...props.labels };
  const { groups, rows } = organize(props);

  const [local, setLocal] = useState(
    () => new Set(props.defaultExpandedProjects),
  );

  const [more, setMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const expanded = expandedProjects ?? local;
  const value = query ?? text;
  const open = searching || !!value;
  const term = value.trim();
  const current = rows.find((row) => row.id === active);

  const recent = rows.filter(
    (row) => !row.project || !expanded.has(row.project.id),
  );

  const limit =
    Number.isSafeInteger(recentLimit) && recentLimit > 0 ? recentLimit : 8;

  const results =
    term && filter ? rows.filter((row) => filter(row, term)) : rows;

  // Keep the active session reachable after selecting an older search result.
  const recentRows =
    current && recent.indexOf(current) >= limit
      ? [...recent.slice(0, limit - 1), current]
      : recent.slice(0, limit);

  function update(next: string) {
    if (query === undefined) {
      setText(next);
    }

    onQueryChange?.(next);
  }

  function closeSearch() {
    setSearching(false);
    update('');
    toggle.current?.focus();
  }

  function select(sessionId: string) {
    if (open) {
      closeSearch();
    }

    onSelect(sessionId);
  }

  function expand(project: string, show: boolean) {
    const next = new Set(expanded);

    if (show) {
      next.add(project);
    } else {
      next.delete(project);
    }

    if (expandedProjects === undefined) {
      setLocal(next);
    }

    onExpandedChange?.(next);
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey
    ) {
      return;
    }

    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }

    const target = event.target;

    if (!(target instanceof HTMLElement)) {
      return;
    }

    const field = target === search.current;
    const indexKey = target.dataset.sessionEntry;

    if (!field && indexKey === undefined) {
      return;
    }

    if (field && event.key === 'Enter') {
      event.preventDefault();

      if (!loading && results[0]) {
        select(results[0].id);
      }

      return;
    }

    if (field && event.key !== 'ArrowDown') {
      return;
    }

    const entries = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[data-session-entry]:not(:disabled)',
      ),
    );

    const index = entries.findIndex((item) => item === target);
    let destination: HTMLElement | null | undefined;

    switch (event.key) {
      case 'Home':
        destination = entries[0];
        break;
      case 'End':
        destination = entries.at(-1);
        break;
      case 'ArrowDown':
        destination = entries[index + 1];
        break;
      case 'ArrowUp':
        destination = entries[index - 1] ?? search.current;
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const forward =
          (event.key === 'ArrowRight') !==
          (getComputedStyle(target).direction === 'rtl');

        const project = target.dataset.sessionProject;

        if (!project) {
          return;
        }

        const header = entries.find(
          (entry) =>
            entry.dataset.sessionEntry === 'project' &&
            entry.dataset.sessionProject === project,
        );

        if (target === header) {
          if (forward && expanded.has(project)) {
            const firstChild = entries[index + 1];

            if (
              firstChild?.dataset.sessionProject === project &&
              firstChild.dataset.sessionEntry === 'session'
            ) {
              destination = firstChild;
            }
          } else {
            event.preventDefault();
            expand(project, forward);
          }
        } else if (!forward) {
          destination = header;
        }

        break;
      }
      default:
        return;
    }

    if (destination) {
      event.preventDefault();
      destination.focus();
    }
  }

  function list(items: ReadonlyArray<SessionRow<T>>, nested = false) {
    return (
      <ul className="grid min-w-0 gap-0.5">
        {items.map((row) => {
          const custom = renderItem?.(row);

          const badge =
            row.activity === 'waiting' ? labels.waiting : labels.running;

          return (
            <li key={row.id} className="flex min-w-0 items-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-session-entry="session"
                data-session-project={nested ? row.project?.id : undefined}
                data-activity={row.activity}
                className={
                  open ? rowClass + ' h-auto min-h-8 py-1.5' : rowClass
                }
                title={row.label}
                aria-label={row.label}
                aria-current={row.active ? 'page' : undefined}
                aria-description={row.activity === 'idle' ? undefined : badge}
                onClick={() => select(row.id)}
              >
                <span className="min-w-0 grow truncate">
                  {custom === undefined ? (
                    <>
                      <span className="block truncate">{row.label}</span>
                      {open && row.project && (
                        <span className="text-muted-foreground block truncate text-xs">
                          {row.project.label}
                        </span>
                      )}
                    </>
                  ) : (
                    custom
                  )}
                </span>
                {row.activity === 'running' && (
                  <LoaderCircle
                    aria-hidden
                    className="text-muted-foreground size-3.5 motion-safe:animate-spin"
                  />
                )}
                {row.activity === 'waiting' && (
                  <CircleDot
                    aria-hidden
                    className="size-3.5 text-amber-600 dark:text-amber-400"
                  />
                )}
              </Button>
              {renderActions?.(row)}
            </li>
          );
        })}
      </ul>
    );
  }

  const color = props.className ?? '';

  return (
    <nav
      aria-label={labels.sessions}
      data-slot="session-navigation"
      className={`text-foreground flex h-full min-h-0 min-w-0 flex-col gap-3 px-2.5 pb-3 text-sm ${color}`}
      onKeyDown={keyboard}
    >
      <div className="flex min-w-0 items-center gap-1 pt-3">
        <div className="min-w-0 grow truncate ps-2 font-semibold">
          {heading ?? labels.sessions}
        </div>
        <Button
          ref={toggle}
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={open ? labels.dismiss : labels.search}
          title={open ? labels.dismiss : labels.search}
          aria-expanded={open}
          className="text-muted-foreground aria-expanded:bg-foreground/5"
          onClick={() => {
            if (open) {
              closeSearch();
            } else {
              setSearching(true);
            }
          }}
        >
          {open ? (
            <X aria-hidden className="size-4" />
          ) : (
            <Search aria-hidden className="size-4" />
          )}
        </Button>
        {onClose && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground"
            title={labels.close}
            aria-label={labels.close}
            onClick={onClose}
          >
            <PanelLeftClose aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      {open ? (
        <Input
          ref={search}
          autoFocus
          type="search"
          aria-label={labels.search}
          placeholder={labels.search}
          value={value}
          readOnly={query !== undefined && !onQueryChange}
          onChange={(event) => update(event.currentTarget.value)}
          className="bg-background h-8 text-sm shadow-none"
        />
      ) : (
        onNew && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={rowClass + ' font-medium'}
            onClick={() => onNew(current?.project?.id ?? null)}
          >
            <SquarePen aria-hidden className="size-4" />
            {labels.newChat}
          </Button>
        )
      )}
      <ScrollShadow
        className="grow"
        viewportClassName="overscroll-contain"
        contentClassName="space-y-5"
      >
        {open ? (
          <section aria-label={labels.results} aria-busy={loading}>
            <h3 className={caption}>{labels.results}</h3>
            <div role="status" className="text-muted-foreground px-2 text-xs">
              {loading && labels.searching}
              {!loading && results.length === 0 && labels.noResults}
            </div>
            {!loading && list(results)}
          </section>
        ) : (
          <>
            {groups.length > 0 && (
              <section aria-label={labels.projects}>
                <h3 className={caption}>{labels.projects}</h3>
                <ul className="grid min-w-0 gap-1">
                  {groups.map(({ project, rows: children }, index) => {
                    const show = expanded.has(project.id);
                    const FolderIcon = show ? FolderOpen : Folder;

                    const title = renderProject?.({
                      ...project,
                      count: children.length,
                      expanded: show,
                    });

                    const region = id + '-project-' + String(index);

                    return (
                      <li key={project.id} className="min-w-0">
                        <div className="flex min-w-0 items-center">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className={
                              rowClass + ' aria-expanded:bg-transparent'
                            }
                            data-session-entry="project"
                            data-session-project={project.id}
                            disabled={
                              expandedProjects !== undefined &&
                              !onExpandedChange
                            }
                            aria-expanded={show}
                            aria-controls={region}
                            aria-label={project.label}
                            onClick={() => expand(project.id, !show)}
                          >
                            <FolderIcon
                              aria-hidden
                              className="text-muted-foreground size-4"
                            />
                            <span className="min-w-0 grow truncate">
                              {title === undefined ? project.label : title}
                            </span>
                            <ChevronRight
                              aria-hidden
                              className={`text-muted-foreground size-3 ${show ? 'rotate-90' : 'rtl:rotate-180'}`}
                            />
                          </Button>
                          {onNew && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={labels.newIn(project.label)}
                              title={labels.newIn(project.label)}
                              className="text-muted-foreground"
                              onClick={() => onNew(project.id)}
                            >
                              <Plus aria-hidden className="size-4" />
                            </Button>
                          )}
                        </div>
                        <div
                          id={region}
                          hidden={!show}
                          className="ms-3 border-s ps-1.5"
                        >
                          {show && list(children, true)}
                          {show && children.length === 0 && (
                            <p className="text-muted-foreground px-2 py-1.5 text-xs">
                              {labels.empty}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {(recent.length > 0 || groups.length === 0) && (
              <section aria-label={labels.recents}>
                <h3 className={caption}>{labels.recents}</h3>
                {list(more ? recent : recentRows)}
                {recent.length === 0 && (
                  <p className="text-muted-foreground px-2 text-xs">
                    {labels.empty}
                  </p>
                )}
                {recent.length > limit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-expanded={more}
                    className="text-muted-foreground mt-1"
                    onClick={() => setMore(!more)}
                  >
                    {more ? labels.less : labels.more}
                  </Button>
                )}
              </section>
            )}
          </>
        )}
      </ScrollShadow>
      {footer}
    </nav>
  );
}
