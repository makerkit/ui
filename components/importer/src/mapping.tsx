'use client';
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  useLayoutEffect,
} from 'react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@kit/ui/popover';

import {
  Check,
  Choice,
  Pager,
  Search,
  useLabels,
  useSlice,
  type Paging,
} from './controls';
import {
  availableFields,
  checkMapping,
  suggestColumns,
  mappedValue,
  matchOption,
  type Fields,
  type Mapping,
  type Column,
  type Option,
  type Distinct,
  type ValueMapping,
} from './model';

export function ColumnMapper({
  columns,
  fields,
  value,
  onChange,
  suggestions = suggestColumns(columns, fields),
  templates = [],
  onResolved,
}: {
  onResolved?: () => void;
  columns: ReadonlyArray<Column>;
  fields: Fields;
  value: Mapping;
  onChange: (m: Mapping) => void;
  suggestions?: Mapping | undefined;
  templates?: ReadonlyArray<{ label: string; mapping: Mapping }>;
}) {
  const t = useLabels(),
    [only, toggle] = useState(false),
    [search, set] = useState('');

  const allowed = availableFields(fields);
  const check = checkMapping(value, fields);
  const [menu, openMenu] = useState(false);
  const [undo, save] = useState<Mapping>();
  const indexed = columns.map((column, i) => ({ ...column, i }));

  const unresolved = indexed.filter(
    ({ i }) =>
      value[i] !== null &&
      (!value[i] ||
        check.duplicates.has(value[i]!) ||
        !allowed.some(([id]) => id === value[i])),
  );

  const visible = (only ? unresolved : indexed).filter((c) =>
    c.header.toLowerCase().includes(search),
  );

  const rows = useSlice(visible);
  const [resolving, resolve] = useState<Mapping>();
  const first = useRef<HTMLDivElement>(null);

  const changed = resolving !== undefined && resolving !== value;
  const [outcome, report] = useState<{ done: boolean }>();

  if (changed) {
    resolve(undefined);
    const done = check.valid && !!onResolved;
    report({ done });

    if (!done && !visible.length) {
      toggle(false);
      set('');
    }
  }

  const latest = useRef({ onResolved, rows });

  useLayoutEffect(() => {
    latest.current = { onResolved, rows };
  });

  useEffect(() => {
    if (!outcome) {
      return;
    }

    const { onResolved, rows } = latest.current;
    const done = outcome.done;

    if (done) {
      onResolved?.();
      return;
    }

    rows.reset();

    requestAnimationFrame(() =>
      first.current?.querySelector<HTMLButtonElement>('button')?.focus(),
    );
  }, [outcome]);

  function replace(mapping: Mapping) {
    openMenu(false);
    save(value);
    onChange(mapping);
  }

  function change(i: number, id: string | null) {
    const next = [...value];
    next[i] = id;
    save(value);
    resolve(only ? value : undefined);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Search
          key={only ? 'open' : 'all'}
          label={t('Search file columns')}
          onChange={(q) => {
            rows.reset();
            set(q.toLowerCase());
          }}
        />
        <Check
          checked={only}
          onChange={(v) => {
            toggle(v);
            set('');
            rows.reset();
          }}
        >
          {t('Unresolved only')}
        </Check>
        {undo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange(undo);
              save(undefined);
            }}
          >
            {t('Undo')}
          </Button>
        )}
        <Popover open={menu} onOpenChange={openMenu}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="ms-auto"
              />
            }
          >
            {t('Mapping options')}
          </PopoverTrigger>
          <PopoverContent className="grid w-52 gap-1 p-2">
            {templates.map((m) => (
              <Button
                key={m.label}
                type="button"
                variant="outline"
                size="sm"
                disabled={m.mapping.length !== columns.length}
                onClick={() => replace(m.mapping)}
              >
                {m.label}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => replace(columns.map(() => ''))}
            >
              {t('Clear all')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => replace(suggestions)}
            >
              {t('Restore suggestions')}
            </Button>
          </PopoverContent>
        </Popover>
      </div>
      <div
        role="status"
        className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm"
      >
        <strong className="text-foreground font-medium">
          {columns.length -
            unresolved.length -
            value.filter((id) => id === null).length}{' '}
          {t('of')} {columns.length} {t('matched')}
        </strong>
        {!only && unresolved.length > 0 && (
          <Button
            variant="secondary"
            type="button"
            size="sm"
            className="max-w-full"
            onClick={() => {
              rows.reset();
              toggle(true);
              set('');

              requestAnimationFrame(() =>
                first.current
                  ?.querySelector<HTMLButtonElement>('button')
                  ?.focus(),
              );
            }}
          >
            <span className="truncate">
              {t('Review')}{' '}
              {unresolved.length === 1
                ? unresolved[0]?.header
                : unresolved.length + ' ' + t('columns')}
            </span>{' '}
            →
          </Button>
        )}
        {check.missing.length > 0 && (
          <span className="text-destructive">
            {t('Required')} ·{' '}
            {check.missing.map((id) => fields[id]!.label).join(', ')} ·{' '}
          </span>
        )}
        {check.unresolved} {t('unresolved')} ·{' '}
        {value.filter((id) => id === null).length} {t('ignored')}{' '}
        {check.duplicates.size > 0 && (
          <span className="text-destructive">
            {t('Choose each destination only once')}
          </span>
        )}
      </div>
      {!visible.length && (
        <p className="bg-muted/50 rounded-lg p-4">
          {t(
            only && !unresolved.length
              ? 'All columns resolved. Clear the filter to review your choices.'
              : 'No matching columns.',
          )}
        </p>
      )}
      <div ref={first} className="max-h-[52vh] divide-y overflow-auto border-y">
        <div className="bg-background text-muted-foreground sticky top-0 z-10 hidden py-2 text-xs font-medium sm:grid sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_5rem] sm:gap-2">
          <span>{t('File column and sample')}</span>
          <span />
          <span>{t('Destination field')}</span>
        </div>
        {rows.items.map(({ header, samples, i }) => {
          const id = value[i],
            suggestion = allowed.find(([key]) => key === suggestions[i])?.[1];

          let hint = id ? t('Mapped') : '';

          if (suggestion) {
            hint =
              id === suggestions[i]
                ? t('Suggested match')
                : t('Suggested') + ' · ' + suggestion.label;
          }

          const options = allowed.map(([key, f]) => ({
            id: key,
            label: f.label + (f.required ? ' *' : ''),
          }));

          return (
            <div
              key={i}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_5rem]"
            >
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <div className="truncate font-medium" title={header}>
                  <span className="text-muted-foreground mr-2 text-xs tabular-nums">
                    {i + 1}
                  </span>
                  {header || t('Untitled')}
                </div>
                <div className="text-muted-foreground truncate text-xs">
                  {samples
                    ?.slice(0, 3)
                    .map((v) => v || '—')
                    .join(' · ')}
                </div>
              </div>
              <span
                aria-hidden
                className="text-muted-foreground hidden sm:block"
              >
                →
              </span>
              <div className="min-w-0">
                {allowed.length > 12 && (
                  <DestinationSearch
                    fields={fields}
                    select={(v) => change(i, v)}
                  />
                )}
                <Choice
                  label={t('Map column') + ' ' + (i + 1) + ' ' + header}
                  value={id ?? ''}
                  options={[
                    {
                      id: '',
                      label: id === null ? t('Ignored') : t('Choose a field'),
                    },
                    ...options,
                  ]}
                  onChange={(next) => change(i, next)}
                />
                <span className="text-muted-foreground text-xs">
                  {id && check.duplicates.has(id) ? (
                    <span role="alert" className="text-destructive">
                      {t('Duplicate destination')}
                    </span>
                  ) : (
                    hint
                  )}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-10 self-start sm:min-h-8"
                onClick={() => change(i, id === null ? '' : null)}
              >
                {id === null ? t('Restore') : t('Ignore')}
              </Button>
            </div>
          );
        })}
      </div>
      {rows.pager}
    </div>
  );
}
export function ValueMapper({
  values,
  options,
  value,
  onChange,
  allowIgnore = false,
  page,
  renderOption,
  onSearch,
}: {
  values: ReadonlyArray<Distinct>;
  options: ReadonlyArray<Option>;
  value: ValueMapping;
  onChange: (m: ValueMapping) => void;
  allowIgnore?: boolean | undefined;
  page?: Paging;
  renderOption?: (o: Option) => ReactNode;
  onSearch?: (s: string) => void;
}) {
  const t = useLabels(),
    [search, set] = useState('');

  const [expanded, expand] = useState(false);

  const suggested = (v: Distinct) =>
    v.suggestion ?? matchOption(v.source, options);

  const groups = values.filter((v) => {
    const id = suggested(v);

    return (
      !id ||
      !options.some((o) => o.id === id && !o.restricted) ||
      mappedValue(value, v.source) !== id
    );
  });

  const fold = !page && !onSearch && groups.length < values.length;

  const rows = useSlice(
    (fold && !expanded && !search ? groups : values).filter(
      (v) => onSearch || v.source.toLowerCase().includes(search),
    ),
  );

  return (
    <div className="space-y-3">
      {fold && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={expanded}
          onClick={() => {
            expand(!expanded);
            rows.reset();
          }}
        >
          {expanded ? t('Hide suggested matches') : t('Show suggested matches')}{' '}
          ({values.length - groups.length})
        </Button>
      )}
      {(values.length > 8 || onSearch) && (
        <Search
          label={t('Search source values')}
          onChange={(s) => {
            rows.reset();
            set(s.toLowerCase());
            onSearch?.(s);
          }}
        />
      )}
      <div className="divide-y border-y">
        {rows.items.map(({ source, count, suggestion }) => {
          const id = mappedValue(value, source);
          const suggested = suggestion ?? matchOption(source, options);

          const change = (next: string | null) =>
            onChange({ ...value, [source]: next });

          return (
            <div
              key={source}
              className="grid items-center gap-2 py-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <div className="min-w-0 wrap-anywhere">
                <strong className="font-medium">{source}</strong>
                <div className="text-muted-foreground text-xs">
                  {count !== undefined && (
                    <>
                      {count} {t(count === 1 ? 'record' : 'records')}
                    </>
                  )}{' '}
                  {id && id === suggested && ' · ' + t('Suggested match')}
                </div>
              </div>
              <Choice
                label={t('Map value') + ' ' + source}
                value={id ?? ''}
                options={[
                  {
                    id: '',
                    label: id === null ? t('Ignored') : t('Choose a value'),
                  },
                  ...options,
                ]}
                onChange={change}
                renderOption={renderOption}
              />
              {allowIgnore && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => change(null)}
                >
                  {t('Ignore')}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {rows.pager}
      {page && <Pager page={page} />}
    </div>
  );
}

function DestinationSearch({
  fields,
  select,
}: {
  fields: Fields;
  select: (id: string) => void;
}) {
  const t = useLabels();
  const [open, show] = useState(false);
  const [query, set] = useState('');

  const matches = availableFields(fields).filter(([key, f]) =>
    [key, f.label, ...(f.aliases ?? [])]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        show(v);
        set('');
      }}
    >
      <PopoverTrigger
        render={<Button type="button" variant="ghost" size="sm" />}
      >
        {t('Find field')}
      </PopoverTrigger>
      <PopoverContent className="max-w-[85vw] space-y-2">
        <Search label={t('Search destination fields')} onChange={set} />
        <div className="grid max-h-56 gap-1 overflow-auto">
          {!matches.length && t('No matching fields')}
          {matches.map(([id, f]) => (
            <Button
              variant="ghost"
              size="sm"
              key={id}
              type="button"
              onClick={() => {
                show(false);
                select(id);
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
