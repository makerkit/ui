'use client';
import { useState, useEffect } from 'react';

import {
  ActiveFilters,
  FilterBuilder,
  FilterSearch,
  SavedViews,
  useFilters,
  defineFilters,
  emptyQuery,
  compileFilters,
  queryKey,
  checkRevision,
  validateDefinition,
  validateViewWrite,
  ViewError,
  readFilters,
  writeFilters,
  type Query,
  type Write,
  type Schema,
  type SavedView,
  type Limits,
  type Group,
  type Operator,
  type Condition,
} from '@kit/filters';

export const clock = {
  now: new Date('2027-01-15T12:00:00Z'),
  zone: 'America/New_York',
};
export function options(labels: readonly string[]) {
  return labels.map((value) => ({ value, label: value }));
}
export function condition(
  field: string,
  operator: Operator,
  ...values: string[]
): Condition {
  return { field, operator, values };
}
export function builtIn(
  name: string,
  ...rules: Group['rules']
): SavedView<never> {
  const query = emptyQuery();
  query.where.rules = rules;

  return {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    revision: '1',
    visibility: 'system',
    actions: ['duplicate'],
    definition: { version: 1, includeSearch: false, query },
  };
}
const personal = [
  'update',
  'rename',
  'duplicate',
  'pin',
  'earlier',
  'later',
  'default',
  'share',
  'delete',
] as const;

type Scenario = 'Normal' | 'Failed save' | 'Revision conflict';
export function useCollection<P = never>(
  resource: string,
  fields: readonly Schema[],
  defaults: readonly SavedView<P>[],
  display?: { initial: P; parse: (value: unknown) => P },
  limits: Limits = {},
) {
  const [views, setViews] = useState(defaults);
  const [active, setActive] = useState(defaults[0]!);
  const [query, setQuery] = useState(() => emptyQuery());
  const [presentation, setPresentation] = useState(display?.initial);
  const [issue, warn] = useState('');
  const [ready, setReady] = useState(false);
  const [scenario, simulate] = useState<Scenario>('Normal');
  const storageKey = 'filters:v1:demo:ada:member:' + resource;
  const location = { prefix: resource, reset: [resource + '.page'], limits };

  function read(): SavedView<P>[] {
    const rows: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');

    if (!Array.isArray(rows) || rows.length > 50)
      throw Error('Invalid storage');

    const ids = new Set(defaults.map((v) => v.id));

    return rows.map((item: SavedView<P>) => {
      if (
        !item ||
        typeof item.id !== 'string' ||
        ids.has(item.id) ||
        !item.name ||
        typeof item.name !== 'string' ||
        typeof item.revision !== 'string' ||
        !['personal', 'team'].includes(item.visibility)
      )
        throw Error('Invalid stored view');

      ids.add(item.id);
      const view = { ...item, actions: personal };

      try {
        const definition = validateDefinition(
          item.definition,
          fields,
          (value) => {
            if (!display) throw Error('Unknown layout');
            return display.parse(value);
          },
          limits,
        );

        return { ...view, definition };
      } catch {
        return {
          ...view,
          actions: ['delete'] as const,
          unavailable: 'Definition unavailable. Original retained.',
        };
      }
    });
  }

  function restore(
    view: SavedView<P>,
    next = view.definition.query,
    push = true,
  ) {
    setQuery(next);
    setActive(view);
    warn('');

    if (display)
      setPresentation(view.definition.presentation ?? display.initial);

    if (push) navigate(view, next);
  }

  function navigate(view: SavedView<P>, next: Query) {
    const url = new URL(window.location.href);

    url.search = writeFilters(
      url.searchParams,
      fields,
      {
        view: view.id,
        ...(queryKey(next) !== queryKey(view.definition.query)
          ? { query: next }
          : {}),
      },
      location,
    ).toString();

    if (url.href !== window.location.href)
      window.history.pushState(null, '', url);
  }

  useEffect(() => {
    function load() {
      try {
        const all = [...defaults, ...read()];
        setViews(all);

        const { view, query } = readFilters(
          new URLSearchParams(window.location.search),
          fields,
          location,
        );

        const current = view
          ? all.find((v) => v.id === view)
          : (all.find((v) => v.isDefault) ?? all[0]);

        if (!current || current.unavailable) throw Error('Invalid view');
        restore(current, query ?? current.definition.query, false);
      } catch {
        warn(
          'This view or link is unavailable. Check storage or choose a valid view.',
        );
      }

      setReady(true);
    }

    load();
    window.addEventListener('popstate', load);
    return () => window.removeEventListener('popstate', load);
  }, [storageKey]);

  const filters = useFilters({
    fields,
    limits,
    context: storageKey + ':' + active.id,
    value: query,
    onChange(next) {
      navigate(active, next);
      setQuery(next);
    },
  });

  async function write(request: Write<P>) {
    await new Promise((resolve) => setTimeout(resolve, 280));
    const { action, source, definition, visibility, name } = request;

    if (scenario === 'Failed save')
      throw new ViewError(
        'failed',
        'Could not save. Retry after restoring normal service.',
      );

    if (scenario === 'Revision conflict')
      throw new ViewError(
        'conflict',
        'Another editor changed this view. Reload or save a copy.',
      );

    const saved = read();
    const index = saved.findIndex((v) => v.id === source?.id);
    const current = saved[index];
    const adding = action === 'create' || action === 'duplicate';

    if (action !== 'create' && !source?.actions.includes(action))
      throw new ViewError('denied', 'Action unavailable');

    if (!adding) checkRevision(source!.revision, current);

    if (adding && saved.length >= 50)
      throw new ViewError('limit', 'View limit reached');

    if (
      saved.some(
        (v) =>
          v.visibility === visibility &&
          (adding || v.id !== source?.id) &&
          v.name.toLowerCase() === name.toLowerCase(),
      )
    )
      throw new ViewError('duplicate', 'Name already used');

    const next: SavedView<P> = {
      ...(adding ? {} : current),
      id: adding ? crypto.randomUUID() : source!.id,
      name,
      owner: 'Ada',
      visibility,
      revision: crypto.randomUUID(),
      definition,
      actions: personal,
    };

    if (action === 'delete') saved.splice(index, 1);
    else if (adding) saved.push(next);
    else {
      if (action === 'default') {
        for (const view of saved) view.isDefault = false;
        next.isDefault = true;
      }

      if (action === 'pin') next.pinned = !next.pinned;
      saved.splice(index, 1);
      let offset;

      if (action === 'earlier') {
        offset = -1;
      } else if (action === 'later') {
        offset = 1;
      } else {
        offset = 0;
      }

      saved.splice(Math.max(index + offset, 0), 0, next);
    }

    localStorage.setItem(storageKey, JSON.stringify(saved));
    setViews([...defaults, ...saved]);

    if (adding || action === 'update') restore(next);
    else if (source?.id === active.id) {
      if (action === 'delete') restore(defaults[0]!);
      else setActive(next);
    }
  }

  const viewProps = {
    views,
    activeId: active.id,
    query,
    ...(presentation !== undefined ? { presentation } : {}),
    onSelect: (v: SavedView<P>) => restore(v),
    onWrite: write,
    validateView(
      request: Readonly<Write<P>>,
      visible: readonly SavedView<P>[],
      limit: number,
    ) {
      // Allow the same name in separate scopes while keeping a combined quota.
      const scope = visible.filter((v) => v.visibility === request.visibility);

      const elsewhere = visible.filter(
        (v) => v.visibility !== 'system' && v.visibility !== request.visibility,
      );

      return validateViewWrite(request, scope, limit - elsewhere.length);
    },
    canCreate: true,
    canShare: true,
  };

  const navigation = <SavedViews {...viewProps} />;

  return {
    viewProps,
    ready,
    issue,
    filters,
    query,
    active,
    navigation,
    presentation,
    setPresentation,
    scenario,
    simulate,
    scope: storageKey + ':' + queryKey(query, true),
    setQuery: filters.apply,
  };
}

const records = [
  { name: 'Fjord Labs', city: 'Berlin' },
  { name: 'Northstar', city: 'London' },
  { name: 'Arcadia Health', city: 'London' },
];

const fields = defineFilters<(typeof records)[number]>([
  { id: 'name', label: 'Company', type: 'text' },
  {
    id: 'city',
    label: 'City',
    type: 'select',
    options: options(['London', 'Berlin']),
  },
]);

const views = [
  builtIn('All companies'),
  builtIn('London offices', condition('city', 'eq', 'London')),
];
export default function Minimal() {
  const state = useCollection('companies', fields, views);
  const { filters } = state;

  const recordsShown = records.filter(
    compileFilters(fields, state.query, {
      ...clock,
      search: (r, q) => r.name.toLowerCase().includes(q.toLowerCase()),
    }),
  );

  return (
    <section
      data-filters-ready={state.ready}
      className="text-foreground mx-auto grid max-w-3xl gap-4 p-6"
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        Company directory
      </h1>
      {state.navigation}
      {state.issue ? (
        <p role="alert">{state.issue}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <FilterSearch filters={filters} />
            <FilterBuilder filters={filters} />
          </div>
          <ActiveFilters filters={filters} />
          <ul className="divide-y">
            {recordsShown.map((r) => (
              <li
                className="flex justify-between gap-3 py-4 text-sm"
                key={r.name}
              >
                <strong>{r.name}</strong>
                <span>{r.city}</span>
              </li>
            ))}
          </ul>
          <p role="status" className="text-muted-foreground text-sm">
            {recordsShown.length} companies
          </p>
        </>
      )}
    </section>
  );
}
