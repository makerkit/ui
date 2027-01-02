'use client';

import { SearchX } from 'lucide-react';
import { useState } from 'react';

import {
  ActiveFilters,
  FilterBuilder,
  FilterSearch,
  SavedViews,
  ViewError,
  compileFilters,
  emptyQuery,
  queryKey,
  useFilters,
  type Field,
  type Condition,
  type SavedView,
  type Write,
} from '@kit/filters';

import { ScreenEmpty } from './workspace';

type View = SavedView<never>;
type Preset = [name: string, ...conditions: Condition[]];

function preset([name, ...rules]: Preset): View {
  return {
    id: name,
    name,
    visibility: 'system',
    revision: '1',
    actions: ['duplicate'],
    definition: {
      version: 1,
      includeSearch: false,
      query: { ...emptyQuery(), where: { match: 'all', rules } },
    },
  };
}

// Keep the view, query and personal copies above the layouts sharing these rows.
export function useRecordViews<T>(
  data: T[],
  fields: ReadonlyArray<Field<T>>,
  options: {
    scope: string;
    presets: [Preset, ...Preset[]];
    search: (record: T) => string;
    placeholder: string;
    expanded?: boolean;
    today?: string;
  },
) {
  const [views, save] = useState(() => options.presets.map(preset));
  const [active, activate] = useState(views[0]!.id);

  const filters = useFilters({
    fields,
    context: options.scope + ':' + active,
    initial: views[0]!.definition.query,
  });

  const { query } = filters;

  const matches = compileFilters(fields, query, {
    now: new Date((options.today ?? '2027-06-14') + 'T12:00:00Z'),
    zone: 'UTC',
    search: (record, term) =>
      options.search(record).toLowerCase().includes(term.toLowerCase()),
  });

  const rows = data.filter(matches);

  function select(v: View) {
    filters.apply(v.definition.query);
    activate(v.id);
  }

  async function write({ action, source, definition, name }: Write<never>) {
    const adding = action === 'create' || action === 'duplicate';
    const base = views.find((v) => v.id === source?.id);

    if (
      action !== 'create' &&
      (!base ||
        base.revision !== source?.revision ||
        !base.actions.includes(action))
    ) {
      throw new ViewError('conflict', 'Reopen this view and try again.');
    }

    if (action === 'delete') {
      save(views.filter((v) => v.id !== source!.id));
      if (active === source!.id) select(views[0]!);
      return;
    }

    const next: View = {
      id: adding ? crypto.randomUUID() : source!.id,
      name,
      definition,
      revision: crypto.randomUUID(),
      visibility: 'personal',
      owner: 'Alex Morgan',
      actions: ['update', 'rename', 'duplicate', 'delete'],
    };

    save(
      adding
        ? [...views, next]
        : views.map((v) => (v.id === next.id ? next : v)),
    );

    if (adding || action === 'update') select(next);
  }

  const tabs = (
    <SavedViews
      scopeKey={options.scope}
      views={views}
      query={query}
      activeId={active}
      onSelect={select}
      canCreate
      onWrite={write}
      placeholder={options.placeholder}
      {...(!options.expanded && { filters })}
    />
  );

  const toolbar = options.expanded ? (
    <div className="flex flex-1 flex-wrap items-center gap-2">
      {tabs}
      <FilterSearch
        filters={filters}
        delay={0}
        placeholder={options.placeholder}
      />
      <FilterBuilder filters={filters} />
      <ActiveFilters filters={filters} />
    </div>
  ) : (
    tabs
  );

  const reset = () => select(views[0]!);

  return {
    rows,
    empty: (noun: string, clear = reset) => (
      <ScreenEmpty
        icon={SearchX}
        title={'No matching ' + noun}
        description="Try a different search or clear the filters for this view."
        action={{ label: 'Show all ' + noun, onClick: clear }}
      />
    ),
    toolbar,
    scope: options.scope + ':' + queryKey(query),
    reset,
  };
}
