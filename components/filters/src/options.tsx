import {
  useEffect,
  useState,
  useMemo,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Calendar } from '@kit/ui/calendar';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import { isDay, presets } from './dates';
import {
  arity,
  isInstantOperator,
  isNumeric,
  type Condition,
  type Schema,
  type Option,
} from './query';
import { english, type FilterTranslate } from './state';
export function Picker({
  triggerRender,
  label,
  items,
  value,
  change,
  inline = false,
}: {
  triggerRender?: ComponentProps<typeof SelectTrigger>['render'] | undefined;
  inline?: boolean;
  label: string;
  items: ReadonlyArray<Option>;
  value: string;
  change: (v: string) => void;
}) {
  const current = items.find((o) => o.value === value);

  return (
    <Select
      value={current ? value : null}
      onValueChange={(v) => {
        if (v !== null) {
          change(v);
        }
      }}
    >
      <SelectTrigger
        {...(triggerRender && { render: triggerRender })}
        aria-label={label}
        size={inline ? 'sm' : 'default'}
        className={
          inline
            ? 'bg-muted hover:bg-foreground/10 aria-expanded:bg-foreground/10 dark:bg-muted dark:hover:bg-foreground/10 max-w-full min-w-0 gap-1 rounded-md border-transparent px-2 text-[13px] font-medium shadow-none'
            : 'max-w-full min-w-0 text-sm'
        }
      >
        <SelectValue>
          <span className="truncate">{current?.label ?? value}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={!!o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export interface EditorProps {
  translate?: FilterTranslate;
  field: Schema;
  condition: Condition;
  change: (values: Array<string>) => void;
}
export interface Decorators {
  pickerTriggerRender?: ComponentProps<typeof SelectTrigger>['render'];
  /** Non-interactive text or markup for chips, nested conditions and AI proposals. */
  condition?: (
    field: Schema,
    rule: Condition,
    defaults: ReactNode,
  ) => ReactNode;
  /** Match app synonyms in addition to, or instead of, the default label search. */
  matchField?: (
    field: Schema,
    term: string,
    matches: boolean,
  ) => boolean | undefined;
  icon?: (field: Schema) => ReactNode;
  option?: (field: Schema, option: Option) => ReactNode;
  editor?: (props: EditorProps) => ReactNode;
}
function optionsOf(
  field: Schema,
  op: Condition['operator'],
  t: FilterTranslate,
): ReadonlyArray<Option> {
  if (op !== 'during') {
    return field.options ?? [];
  }

  return [
    ...Object.entries(presets).map(([value, label]) => ({
      value,
      label: t(label),
    })),
    ...Object.entries(field.presets ?? {}).map(([value, preset]) => ({
      value,
      label: preset.label,
    })),
  ];
}

function useResolved(field: Schema, values: Array<string>) {
  const key = JSON.stringify([field.id, values]);

  const [state, set] = useState<{
    key: string;
    resolve: Schema['resolve'];
    items: Array<Option>;
  }>();

  const resolve = field.resolve;

  useEffect(() => {
    if (!resolve || !values.length) {
      return;
    }

    const controller = new AbortController();

    void Promise.resolve()
      .then(() => resolve(JSON.parse(key)[1], controller.signal))
      .then(
        (items) => {
          if (!controller.signal.aborted) {
            set({ key, resolve, items });
          }
        },
        () => {
          if (!controller.signal.aborted) {
            set({ key, resolve, items: [] });
          }
        },
      );

    return () => controller.abort();
  }, [key, resolve, values.length]);

  return state?.key === key && state.resolve === resolve
    ? state.items
    : undefined;
}
export function Summary({
  field,
  rule,
  translate: t = english,
}: {
  field: Schema;
  rule: Condition;
  translate?: FilterTranslate;
}) {
  const items = optionsOf(field, rule.operator, t);
  const resolved = useResolved(field, rule.values);

  return (
    <>
      {rule.values
        .map((v) => {
          const optionLabel = () => {
            if (field.resolve) {
              if (resolved) {
                return (
                  resolved.find((o) => o.value === v)?.label ?? t('Unavailable')
                );
              }

              return t('Loading…');
            }

            return field.format?.(v) ?? v;
          };

          return items.find((o) => o.value === v)?.label ?? optionLabel();
        })
        .join(arity(rule.operator) === 'two' ? ' – ' : ', ')}
    </>
  );
}
function Choices({
  field,
  condition,
  change,
  render,
  translate: t = english,
}: { render: Decorators['option'] } & EditorProps) {
  const [search, find] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, retry] = useState(0);
  const load = field.loadOptions;

  const [remote, set] = useState<{
    status: 'loading' | 'ready' | 'failed';
    options: Array<Option>;
    load: Schema['loadOptions'];
    more?: boolean;
  }>({ status: 'loading', options: [], load });

  if (remote.load !== load) {
    setPage(1);
    find('');
    set({ status: 'loading', options: [], load });
  }

  // Never share names across mount or permission boundaries.
  const { cache } = useMemo(
    () => ({
      load,
      cache: new Map<string, { options: Array<Option>; more?: boolean }>(),
    }),
    [load],
  );

  const { values, operator } = condition;
  const multiple = arity(operator) === 'many';
  const selected = useResolved(field, values);
  const cacheKey = JSON.stringify([search, page]);
  const [request, begin] = useState({ load, cacheKey, attempt });

  if (
    request.load !== load ||
    request.cacheKey !== cacheKey ||
    request.attempt !== attempt
  ) {
    begin({ load, cacheKey, attempt });
    const cached = cache.get(cacheKey);

    if (cached) {
      set({ status: 'ready', load, ...cached });
    } else {
      set({
        status: 'loading',
        load,
        options: page === 1 || request.load !== load ? [] : remote.options,
      });
    }
  }

  useEffect(() => {
    if (!load) {
      return;
    }

    const controller = new AbortController();
    const signal = controller.signal;

    if (cache.has(cacheKey)) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const result = await load({ search, page, signal });

        if (signal.aborted) {
          return;
        }

        const prior =
          page > 1
            ? (cache.get(JSON.stringify([search, page - 1]))?.options ?? [])
            : [];

        const merged = [
          ...new Map(
            [...prior, ...result.options].map((o) => [o.value, o]),
          ).values(),
        ];

        const response = { options: merged.slice(-1000), more: !!result.more };

        if (cache.size >= 8) {
          cache.delete(cache.keys().next().value!);
        }

        cache.set(cacheKey, response);
        set({ status: 'ready', load, ...response });
      } catch {
        if (!signal.aborted) {
          set((current) => ({ ...current, status: 'failed', more: false }));
        }
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load, search, page, attempt, cache, cacheKey]);

  const filtered = load
    ? remote.options
    : optionsOf(field, operator, t).filter((o) =>
        o.label.toLowerCase().includes(search.trim().toLowerCase()),
      );

  const options = load ? filtered : filtered.slice(0, page * 60);
  const more = load ? remote.more : filtered.length > options.length;

  function toggle(value: string) {
    if (values.includes(value)) {
      change(values.filter((v) => v !== value));
    } else {
      change(multiple ? [...values, value] : [value]);
    }
  }

  const renderStatus = () => {
    if (load && remote.status === 'loading') {
      return (
        <p role="status" className="p-3 text-sm">
          {t('Loading options…')}
        </p>
      );
    }

    if (load && remote.status === 'failed') {
      return (
        <div role="alert">
          {t('Options unavailable.')}{' '}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => retry((n) => n + 1)}
          >
            {t('Retry')}
          </Button>
        </div>
      );
    }

    if (!options.length) {
      return (
        <p role="status" className="p-3 text-sm">
          {t('No matching options')}
        </p>
      );
    }

    if (more) {
      return (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setPage((n) => n + 1)}
        >
          {t('Load more')}
        </Button>
      );
    }

    return null;
  };

  return (
    <div className="grid min-w-0 gap-2">
      {(load || optionsOf(field, operator, t).length > 7) && (
        <Input
          aria-label={t('Search options')}
          placeholder={
            operator === 'during'
              ? t('Search date ranges…')
              : t('Search {field}…').replace('{field}', () =>
                  field.label.toLowerCase(),
                )
          }
          value={search}
          onChange={(e) => {
            find(e.target.value);
            setPage(1);
          }}
        />
      )}
      {!!values.length &&
        (multiple || !options.some((o) => values.includes(o.value))) && (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {values.map((v) => (
              <button
                key={v}
                type="button"
                className="bg-muted max-w-full truncate rounded px-2 py-1.5"
                onClick={() => toggle(v)}
              >
                {filtered.find((o) => o.value === v)?.label ??
                  selected?.find((o) => o.value === v)?.label ??
                  optionsOf(field, operator, t).find((o) => o.value === v)
                    ?.label ??
                  t(selected ? 'Unavailable' : 'Selected')}{' '}
                ×
              </button>
            ))}
            <button
              type="button"
              className="text-muted-foreground ms-auto p-1.5"
              onClick={() => change([])}
            >
              {t('Clear selection')}
            </button>
          </div>
        )}
      <div
        role="group"
        aria-label={t('{field} options').replace('{field}', () => field.label)}
        className="max-h-[min(36dvh,18rem)] space-y-0.5 overflow-y-auto"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            disabled={!!o.disabled}
            title={o.disabled}
            aria-pressed={values.includes(o.value)}
            className="hover:bg-muted aria-pressed:bg-muted flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-start text-sm disabled:opacity-60"
            onClick={() => toggle(o.value)}
          >
            {multiple && (
              <span
                aria-hidden
                className="bg-background grid size-4 shrink-0 place-items-center rounded-sm border text-xs"
              >
                {values.includes(o.value) ? '✓' : ''}
              </span>
            )}
            <span className="min-w-0 truncate">
              {render?.(field, o) ?? o.label}
            </span>
            {!multiple && values.includes(o.value) && (
              <span className="ms-auto" aria-hidden>
                ✓
              </span>
            )}
          </button>
        ))}
        {renderStatus()}
      </div>
    </div>
  );
}

function calendarDay(value?: string) {
  return value && isDay(value) ? new Date(value + 'T12:00:00') : undefined;
}

function dayString(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function CalendarEditor({
  values,
  change,
  count,
  translate: t,
}: {
  translate: FilterTranslate;
  values: Array<string>;
  change: EditorProps['change'];
  count: number;
}) {
  const start = calendarDay(values[0]);
  const end = calendarDay(values[1]);
  const [month, setMonth] = useState(() => start ?? end ?? new Date());

  const calendar = {
    className:
      'w-full min-w-0 bg-transparent p-0 [--cell-size:2rem] [&_td]:aspect-auto [&_td_button]:h-9 [&_td_button]:aspect-auto [&_:is([data-selected-single=true],[data-range-start=true],[data-range-end=true]):hover]:bg-primary! [&_:is([data-selected-single=true],[data-range-start=true],[data-range-end=true]):hover]:text-primary-foreground!',
    classNames: {
      month: 'flex w-full flex-col gap-2',
      week: 'mt-1 flex w-full',
      today:
        '[&_button]:font-semibold [&_button]:underline [&_button]:underline-offset-4',
    },
    month,
    onMonthChange: setMonth,
  };

  function enter(i: number, value: string) {
    const next = Array.from({ length: count }, (_, n) => values[n] ?? '');
    next[i] = value;
    change(next);
    const day = calendarDay(value);

    if (day) {
      setMonth(day);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex gap-2">
        {Array.from({ length: count }, (_, i) => {
          const dateLabel = () => {
            if (count === 1) {
              return 'Date';
            }

            if (i) {
              return 'End date';
            }

            return 'Start date';
          };

          return (
            <label className="min-w-0 flex-1 text-xs" key={i}>
              {t(dateLabel())}
              <Input
                className="mt-1 min-w-0 px-2 dark:scheme-dark"
                type="date"
                value={values[i] ?? ''}
                onChange={(e) => enter(i, e.target.value)}
              />
            </label>
          );
        })}
      </div>
      {count === 2 ? (
        <Calendar
          {...calendar}
          mode="range"
          selected={start ? { from: start, to: end } : undefined}
          onSelect={(_, date) => {
            const day = dayString(date);

            if (!start || end) {
              change([day, '']);
            } else {
              change([dayString(start), day].sort());
            }
          }}
        />
      ) : (
        <Calendar
          {...calendar}
          mode="single"
          selected={start}
          onSelect={(date) => {
            if (date) {
              enter(0, dayString(date));
            }
          }}
        />
      )}
    </div>
  );
}
export function Editor(props: EditorProps & { decorators: Decorators }) {
  const {
    field,
    condition,
    change,
    decorators,
    translate: t = english,
  } = props;

  const count = arity(condition.operator);

  if (count === 'none') {
    return null;
  }

  const custom = decorators.editor?.(props);

  if (custom != null) {
    return <>{custom}</>;
  }

  if (field.options || field.loadOptions || condition.operator === 'during') {
    return <Choices key={field.id} {...props} render={decorators.option} />;
  }

  const size = count === 'two' ? 2 : 1;

  const instant = isInstantOperator(condition.operator);
  const placeholder = isNumeric(field.type) ? '0.00' : t('Enter text…');

  if (!instant && ['date', 'dateTime'].includes(field.type)) {
    return (
      <CalendarEditor
        translate={t}
        values={condition.values}
        count={size}
        change={change}
      />
    );
  }

  return (
    <div className={instant ? 'grid gap-2' : 'flex gap-2'}>
      {Array.from({ length: size }, (_, i) => {
        let label;

        if (size === 1) {
          label = 'Value';
        } else if (i) {
          label = 'Maximum';
        } else {
          label = 'Minimum';
        }

        return (
          <label className="min-w-0 flex-1 text-xs font-medium" key={i}>
            <span className={size === 1 ? 'sr-only' : 'mb-1 block'}>
              {t(label)}
            </span>
            <Input
              autoFocus={!i}
              placeholder={instant ? '2027-01-10T14:30:00Z' : placeholder}
              inputMode={isNumeric(field.type) ? 'decimal' : 'text'}
              value={condition.values[i] ?? ''}
              onChange={(e) =>
                change(
                  Array.from({ length: size }, (_, n) =>
                    i === n ? e.target.value : (condition.values[n] ?? ''),
                  ),
                )
              }
            />
          </label>
        );
      })}
    </div>
  );
}
