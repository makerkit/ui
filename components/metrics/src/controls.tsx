'use client';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { ButtonGroup } from '@kit/ui/button-group';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@kit/ui/select';

import { MetricHelp } from './cards';
import type { Choice, Period, ComparePeriod, Range } from './model';

export function MetricSelect<K extends string>({
  id,
  label,
  options,
  display,
  value,
  onChange,
  disabled,
  trigger,
  translate: t = (label) => label,
}: {
  id?: string;
  label: string;
  options: ReadonlyArray<K>;
  display?: (key: K) => string;
  value: K;
  onChange: (v: K) => void;
  disabled?: boolean;
  trigger?: ComponentProps<typeof SelectTrigger>['render'];
  translate?: (label: string, count?: number) => string;
}) {
  return (
    <Select
      // Keep the app's stale value until the user deliberately chooses again.
      value={options.includes(value) ? value : null}
      disabled={disabled || !options.length}
      onValueChange={(v) => {
        if (!disabled && v) {
          onChange(v);
        }
      }}
    >
      <SelectTrigger
        render={trigger}
        id={id}
        aria-label={label}
        size="sm"
        className={display ? 'max-w-full' : 'max-w-full capitalize'}
      >
        <SelectValue>
          {options.includes(value)
            ? (display?.(value) ?? t(value))
            : t('Unavailable')}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((k) => (
          <SelectItem className={display ? '' : 'capitalize'} key={k} value={k}>
            {display?.(k) ?? t(k)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export type SelectorPresentation<K extends string = string> = {
  trigger?: ComponentProps<typeof PopoverTrigger>['render'];
  renderOption?: (c: Choice<K>) => ReactNode;
  icon?: (c: Choice<K>) => ReactNode;
};

type Selector<K extends string> = SelectorPresentation<K> & {
  id?: string;
  options: ReadonlyArray<Choice<K>>;
  label?: string;
  translate?: (label: string, count?: number) => string;
  disabled?: boolean;
} & (
    | { multiple?: false; value: K; onChange: (id: K) => void }
    | {
        multiple: true;
        value: ReadonlyArray<K>;
        onChange: (ids: Array<K>) => void;
      }
  );

function SelectorMenu<K extends string>(p: Selector<K>) {
  const t = p.translate ?? ((label: string) => label);

  const [open, set] = useState(false),
    [query, search] = useState('');

  if (p.disabled && open) {
    set(false);
    search('');
  }

  const selected = p.multiple ? p.value : [p.value];
  const searchable = p.options.length > 6;

  const matches = searchable
    ? p.options.filter((x) =>
        [x.group, x.description, x.label]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
    : p.options;

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        set(v);
        search('');
      }}
    >
      <PopoverTrigger
        id={p.id}
        type="button"
        aria-label={p.label}
        disabled={p.disabled}
        render={
          p.trigger ?? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="max-w-full"
            />
          )
        }
      >
        <span className="truncate">
          {selected
            .map(
              (id) =>
                p.options.find((x) => x.id === id)?.label ?? t('Unavailable'),
            )
            .join(', ') || p.label}
        </span>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="text-muted-foreground size-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </PopoverTrigger>
      <PopoverContent className="max-h-80 overflow-y-auto p-2">
        {searchable && (
          <Input
            type="search"
            name="search"
            autoComplete="off"
            aria-label={t('Search') + ' ' + String(p.label)}
            placeholder={t('Search…')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {!matches.length && (
          <p role="status" className="text-muted-foreground px-2 py-3 text-sm">
            {t('No matching options')}
          </p>
        )}
        {matches.map((x) => (
          <Button
            key={x.id}
            type="button"
            variant="ghost"
            className="h-auto w-full justify-start text-left whitespace-normal"
            aria-pressed={selected.includes(x.id)}
            disabled={!!p.disabled || !!x.disabled}
            onClick={() => {
              if (p.multiple) {
                p.onChange(
                  selected.includes(x.id)
                    ? selected.filter((id) => id !== x.id)
                    : [...selected, x.id],
                );
              } else {
                p.onChange(x.id);
                search('');
                set(false);
              }
            }}
          >
            {p.icon?.(x)}
            {p.renderOption?.(x) ?? (
              <span>
                {x.group && (
                  <small className="text-muted-foreground block">
                    {x.group}
                  </small>
                )}
                {x.label}
                {x.description && (
                  <small className="text-muted-foreground block">
                    {x.description}
                  </small>
                )}
              </span>
            )}
            {selected.includes(x.id) && ' ✓'}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
export function MetricSelector<K extends string>(p: Selector<K>) {
  return <SelectorMenu label="Metric" {...p} />;
}
export function DimensionSelector<K extends string>(p: Selector<K>) {
  return <SelectorMenu label="Group by" {...p} />;
}
export type RangeControl = (
  range: Range | undefined,
  change: (r: Range) => void,
  comparison: boolean,
) => ReactNode;
const comparisonLabels: Record<ComparePeriod, string> = {
  none: 'No comparison',
  previous: 'Previous period',
  week: 'Previous week',
  month: 'Previous month',
  year: 'Previous year',
  custom: 'Custom dates',
};
export function DateComparisonPicker({
  value,
  onChange,
  renderRange,
  layout = 'inline',
  translate: t = (label) => label,
  zone,
}: {
  value: Period;
  onChange: (p: Period) => void;
  renderRange: RangeControl;
  translate?: (label: string, count?: number) => string;
  layout?: 'inline' | 'fields';
  zone?: ReactNode;
}) {
  const { calendar: _unit, ...base } = value;

  const range = renderRange(
    value.range,
    (r) => onChange({ ...base, range: r }),
    false,
  );

  const compare = (
    <MetricSelect<ComparePeriod>
      label={t('Compare with')}
      translate={t}
      options={['none', 'previous', 'week', 'month', 'year', 'custom']}
      value={value.compare}
      display={(key) => t(comparisonLabels[key])}
      onChange={(compare) => onChange({ ...value, compare })}
    />
  );

  const custom =
    value.compare === 'custom' &&
    renderRange(value.custom, (r) => onChange({ ...value, custom: r }), true);

  if (layout === 'fields') {
    return (
      <div className="contents [&_button]:h-9! [&_button]:w-full [&_button]:justify-between [&_button]:text-sm [&_button]:font-normal">
        <div className="col-span-full grid min-w-0 gap-1.5 @2xl:col-span-2">
          <span className="text-xs font-medium">
            {t('Date range')}{' '}
            {!zone && (
              <span className="text-muted-foreground font-normal">
                · {value.zone}
              </span>
            )}
          </span>
          <div className="relative min-w-0 [&>button]:pe-8">
            {range}
            <svg
              aria-hidden
              className="text-muted-foreground pointer-events-none absolute end-2.5 top-2.5 size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M7 3v4m10-4v4M3 11h18" />
            </svg>
          </div>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <span className="text-xs font-medium">{t('Compare with')}</span>
          {compare}
        </div>
        {custom && (
          <div className="order-last col-span-full grid min-w-0 gap-1.5 @2xl:col-span-2">
            <span className="text-xs font-medium">{t('Comparison dates')}</span>
            {custom}
          </div>
        )}
        {zone && <div className="order-last col-span-full">{zone}</div>}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {range}
      {compare}
      {custom}
      {zone ?? (
        <span className="text-muted-foreground text-xs">{value.zone}</span>
      )}
    </div>
  );
}
export function ChartToolbar({
  title,
  description,
  help,
  children,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  help?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <h3 className="flex items-center gap-1 text-sm font-semibold">
          {title}
          {help && <MetricHelp>{help}</MetricHelp>}
        </h3>
        {description && (
          <div className="text-muted-foreground mt-0.5 text-xs">
            {description}
          </div>
        )}
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        {children}
        {actions && <ButtonGroup>{actions}</ButtonGroup>}
      </div>
    </div>
  );
}
