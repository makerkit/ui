import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
} from '@kit/ui/select';

import {
  type Base,
  type Clearable,
  type Controlled,
  useControl,
} from './control';
import { currencyOptions, editable } from './model';
import type { Choices, Multiple, PropertyOption } from './types';
import { OptionLabel } from './value';

export type StatusPickerProps = Base & Choices & Clearable<string>;
export function StatusPicker(p: StatusPickerProps) {
  const { attrs, wrap } = useControl(p);
  const t = p.translate ?? ((label: string) => label);
  const current = p.options.find((o) => o.value === p.value);
  const groups = new Map<string, Array<PropertyOption>>();

  for (const item of p.options) {
    const key = item.group ?? '';
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  const render = (item: PropertyOption) =>
    p.renderOption?.(item) ?? <OptionLabel option={item} />;

  let display;

  if (p.value === null) {
    display = p.placeholder ?? t('Choose…');
  } else if (current) {
    display = render(current);
  } else {
    display = t('Unavailable');
  }

  return wrap(
    p.readOnly || p.fixedAfterCreate || p.locked ? (
      <span>{display}</span>
    ) : (
      <div className="flex min-w-0 items-center gap-1">
        <Select
          value={current ? p.value : null}
          disabled={!!p.disabled}
          required={!!p.required}
          onValueChange={(value) => {
            if (value !== null) {
              p.onChange(value);
            }
          }}
        >
          <SelectTrigger
            {...attrs}
            {...(p.selectTriggerRender && { render: p.selectTriggerRender })}
            size="sm"
            className="max-w-full min-w-0 flex-1"
          >
            <SelectValue>{display}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {[...groups].map(([group, items]) => (
              <SelectGroup key={group}>
                {group && <SelectLabel>{group}</SelectLabel>}
                {items.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    disabled={!!item.disabled}
                  >
                    <span className="grid">
                      {render(item)}
                      {item.description && (
                        <span className="text-muted-foreground text-xs">
                          {item.description}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        {p.clearable && !p.required && p.value !== null && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!!p.disabled}
            aria-label={t('Clear {field}').replace('{field}', () => p.label)}
            onClick={() => p.onChange(null)}
          >
            ×
          </Button>
        )}
      </div>
    ),
    p.value === null ? [] : [p.value],
  );
}
export type TagPickerProps = Base & Multiple & Controlled<Array<string>>;
export type CurrencySelectProps = Base &
  Pick<Multiple, 'pickerTriggerRender' | 'matchOption' | 'renderOption'> &
  Clearable<string> & {
    currencies?: ReadonlyArray<string>;
    preferred?: ReadonlyArray<string>;
  };
export function CurrencySelect(p: CurrencySelectProps) {
  const options = useMemo(
    () => currencyOptions(p.locale, p.currencies, p.preferred),
    [p.locale, p.currencies, p.preferred],
  );

  return (
    <SearchChoices
      {...p}
      options={options}
      single
      ids={p.value === null ? [] : [p.value]}
      change={(ids) => {
        if (ids[0]) {
          p.onChange(ids[0]);
        } else if (p.clearable) {
          p.onChange(null);
        }
      }}
    />
  );
}
export function TagPicker(p: TagPickerProps) {
  return <SearchChoices {...p} ids={p.value} change={p.onChange} />;
}
function SearchChoices(
  p: Base &
    Multiple & {
      single?: boolean;
      clearable?: boolean;
      ids: Array<string>;
      change: (ids: Array<string>) => void;
    },
) {
  const [open, toggle] = useState(false);
  const [query, search] = useState('');
  const [active, highlight] = useState(0);
  const [failure, fail] = useState('');
  const [creating, busy] = useState(false);
  const current = useRef<typeof p | null>(null);

  useLayoutEffect(() => {
    current.current = p;

    return () => {
      current.current = null;
    };
  });

  const { wrap, attrs } = useControl(p);
  const t = p.translate ?? ((label: string) => label);
  const selected = (id: string) => p.options.find((o) => o.value === id);
  const readOnly = p.readOnly || p.fixedAfterCreate || p.locked;
  const locked = !editable(p) || creating;
  const full = p.maxSelections !== undefined && p.ids.length >= p.maxSelections;
  const limit = p.limit ?? 3;

  const term = query.trim();

  const found = p.options.filter((o) => {
    if (!term) {
      return true;
    }

    const matches = [o.label, o.value, o.description]
      .join(' ')
      .toLocaleLowerCase(p.locale)
      .includes(term.toLocaleLowerCase(p.locale));

    return p.matchOption?.(o, term, matches) ?? matches;
  });

  const creation =
    p.onCreate && term && !full && open && editable(p)
      ? (p.canCreate?.({ query: term, items: found, selected: p.ids }) ?? true)
      : false;

  function remove(id: string) {
    if (!locked && !selected(id)?.disabled) {
      p.change(p.ids.filter((v) => v !== id));
    }
  }

  function choose(o: PropertyOption) {
    if (locked || o.disabled) {
      return;
    }

    if (p.single) {
      p.change([o.value]);
      toggle(false);
    } else if (p.ids.includes(o.value)) {
      remove(o.value);
    } else if (!full) {
      p.change([...p.ids, o.value]);
    }
  }

  async function create() {
    if (!p.onCreate || locked || creation !== true) {
      return;
    }

    busy(true);
    fail('');

    try {
      const item = await p.onCreate(term);
      const latest = current.current;

      if (
        latest &&
        editable(latest) &&
        !item.disabled &&
        !latest.ids.includes(item.value) &&
        latest.ids.length < (latest.maxSelections ?? Infinity)
      ) {
        latest.change([...latest.ids, item.value]);
      }

      search('');
    } catch {
      fail(t('Could not create. Try again.'));
    } finally {
      busy(false);
    }
  }

  const choices = found.filter(
    (o) => !o.disabled && (!full || p.ids.includes(o.value)),
  );

  const focused = choices[active] ?? choices[0];
  const list = attrs.id + '-options';

  const choiceLabel = () => {
    if (p.single) {
      return 'Choose currency';
    }

    if (readOnly) {
      return 'Tags';
    }

    return '+ Add';
  };

  const renderChoices = () => {
    if (p.loading) {
      return <span role="status">{t('Loading…')}</span>;
    }

    if (p.loadError) {
      return <span role="alert">{p.loadError}</span>;
    }

    return (
      !found.length && (
        <span className="text-muted-foreground p-2">{t('No matches')}</span>
      )
    );
  };

  return wrap(
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {!p.single &&
        p.ids.slice(0, limit).map((id) => (
          <span
            className="bg-muted inline-flex max-w-full items-center rounded-md"
            key={id}
          >
            <OptionLabel translate={t} option={selected(id)} chip />
            {!readOnly && (
              <button
                type="button"
                disabled={locked || !!selected(id)?.disabled}
                className="hover:bg-foreground/10 size-6 shrink-0 rounded-md"
                aria-label={t('Remove {option}').replace(
                  '{option}',
                  () => selected(id)?.label ?? t('unavailable tag'),
                )}
                onClick={() => remove(id)}
              >
                ×
              </button>
            )}
          </span>
        ))}
      {!p.single && p.ids.length > limit && (
        <span className="text-xs">+{p.ids.length - limit}</span>
      )}
      <Popover
        open={open && editable(p)}
        onOpenChange={(next) => {
          toggle(next);
          search('');
          highlight(0);
          fail('');
        }}
      >
        <PopoverTrigger
          {...attrs}
          type="button"
          disabled={locked}
          render={
            p.pickerTriggerRender ?? (
              <Button
                variant={p.single ? 'outline' : 'ghost'}
                size="sm"
                type="button"
                className="max-w-full min-w-0 font-normal"
              />
            )
          }
        >
          <span className="truncate">
            {p.single && p.ids[0]
              ? (selected(p.ids[0])?.label ?? t('Unavailable'))
              : (p.placeholder ?? t(choiceLabel()))}
          </span>
        </PopoverTrigger>
        <PopoverContent
          aria-label={p.label}
          align="start"
          className="max-w-[calc(100vw-1.5rem)] gap-1"
        >
          <Input
            autoFocus
            role="combobox"
            aria-label={t('Search {field}').replace('{field}', () => p.label)}
            aria-expanded
            aria-controls={list}
            aria-activedescendant={
              focused ? list + found.indexOf(focused) : undefined
            }
            placeholder={t('Search…')}
            value={query}
            disabled={creating}
            onChange={(e) => {
              search(e.target.value);
              highlight(0);
              fail('');
            }}
            onKeyDown={(event) => {
              if (
                event.defaultPrevented ||
                event.nativeEvent.isComposing ||
                event.nativeEvent.keyCode === 229
              ) {
                return;
              }

              const key = event.key;

              if (key === 'Backspace' && !query && !p.single && p.ids.length) {
                remove(p.ids.at(-1)!);
                return;
              }

              if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(key)) {
                return;
              }

              event.preventDefault();

              if (key === 'Enter') {
                if (focused) {
                  choose(focused);
                }

                return;
              }

              const next =
                (Math.max(0, choices.indexOf(focused!)) +
                  (key === 'ArrowUp' ? -1 : 1) +
                  choices.length) %
                (choices.length || 1);

              highlight(next);

              document
                .getElementById(list + found.indexOf(choices[next]!))
                ?.scrollIntoView({ block: 'nearest' });
            }}
          />
          <div
            role="listbox"
            id={list}
            aria-label={p.label}
            aria-multiselectable={!p.single}
            className="max-h-56 overflow-auto"
          >
            {found.map((item, i) => (
              <div
                key={item.value}
                role="option"
                aria-selected={p.ids.includes(item.value)}
                aria-disabled={
                  !!item.disabled || (full && !p.ids.includes(item.value))
                }
                id={list + i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
                className={
                  'hover:bg-accent flex cursor-pointer items-center justify-between gap-1 rounded-md px-2 py-2 aria-disabled:opacity-50 ' +
                  (focused === item ? 'bg-accent' : '')
                }
              >
                {p.renderOption?.(item) ??
                  (p.single ? (
                    <span>
                      {item.label} {item.description}
                    </span>
                  ) : (
                    <OptionLabel option={item} />
                  ))}
                {p.ids.includes(item.value) && <span aria-hidden>✓</span>}
              </div>
            ))}
          </div>
          {p.ids
            .filter((id) => !selected(id))
            .map((id) => (
              <Button
                key={id}
                type="button"
                variant="ghost"
                size="sm"
                disabled={!!p.single && !p.clearable}
                onClick={() => remove(id)}
              >
                {t('Remove unavailable option')}
              </Button>
            ))}
          {p.single && p.clearable && !p.required && p.ids.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => p.change([])}
            >
              {t('Clear')}
            </Button>
          )}
          {renderChoices()}
          {creation !== false && (
            <Button
              size="sm"
              type="button"
              disabled={creating || creation !== true}
              aria-describedby={
                typeof creation === 'string' ? list + '-create' : undefined
              }
              onClick={() => void create()}
            >
              {creating
                ? t('Creating…')
                : t('Create “{option}”').replace('{option}', () =>
                    query.trim(),
                  )}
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
          {failure && <span role="alert">{failure}</span>}
        </PopoverContent>
      </Popover>
    </div>,
    p.ids,
  );
}
