'use client';
import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';
import { Progress } from '@kit/ui/progress';
import { Skeleton } from '@kit/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kit/ui/tooltip';

import {
  compare,
  formatMetricValue as fmt,
  type Quantity,
  type Format,
  type MetricSummary,
  type Direction,
  type Comparison,
} from './model';

export type MetricState =
  | 'ready'
  | 'loading'
  | 'empty'
  | 'inactive'
  | 'failed'
  | 'stale'
  | 'restricted'
  | 'unavailable';
const messages = {
  empty: 'No matching data',
  inactive: 'No activity in this period',
  failed: 'Unable to load data',
  restricted: 'Access restricted',
  unavailable: 'Metric unavailable',
  stale: 'Out of date',
};
export function MetricStatus({
  state,
  message,
  retry,
  children,
}: {
  state: MetricState;
  message?: ReactNode;
  retry?: (() => void) | undefined;
  children: ReactNode;
}) {
  if (state === 'loading') {
    return (
      <Skeleton role="status" aria-label="Loading" className="h-20 w-full" />
    );
  }

  if (state === 'ready') {
    return children;
  }

  return (
    <>
      <div
        role="status"
        className="text-muted-foreground flex items-center gap-2 py-2 text-xs"
      >
        {state === 'restricted'
          ? messages.restricted
          : (message ?? messages[state])}
        {retry && ['failed', 'stale'].includes(state) && (
          <Button type="button" size="xs" variant="outline" onClick={retry}>
            Retry
          </Button>
        )}
      </div>
      {state === 'stale' && children}
    </>
  );
}
export function MetricHelp({ children }: { children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label="More information"
        className="text-muted-foreground size-4 rounded-full border text-xs"
      >
        ?
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}
type Display = { locale?: string | undefined; format?: Format | undefined };

type DeltaOptions = Display & {
  mode?: Comparison | undefined;
  direction?: Direction | undefined;
  comparisonLabel?: ReactNode;
};
export function MetricDelta({
  mode = 'relative',
  direction,
  comparisonLabel,
  format,
  locale,
  ...summary
}: MetricSummary & DeltaOptions) {
  const c = compare(summary, mode, direction);

  if (!c) {
    return null;
  }

  const color =
    c.desirability > 0
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-destructive';

  const f =
    mode === 'relative'
      ? { type: 'percent' as const, precision: 1 }
      : undefined;

  const amount = fmt(c.amount, mode === 'absolute' ? format : f, locale);

  const tiny =
    mode === 'relative' && c.amount !== 0 && Math.abs(c.amount) < 0.0005;

  const arrow = c.trend < 0 ? '↘' : '↗';

  return (
    <span className="text-muted-foreground inline-flex flex-wrap items-center gap-x-1.5 text-xs tabular-nums">
      <span className={'font-medium ' + (c.desirability ? color : '')}>
        {c.trend === 0 ? '→' : arrow}{' '}
        {tiny ? ' <' + fmt(0.001, f, locale) : amount}
        {mode === 'points' ? ' pp' : ''}
      </span>
      {comparisonLabel}
    </span>
  );
}
type Group = {
  compact?: boolean;
  comparisonLabel?: ReactNode;
  state?: MetricState;
  borderless?: boolean;
};

const Context = createContext<Group>({});
export function MetricGroup({
  children,
  separators,
  minWidth = 165,
  ...group
}: Group & { children: ReactNode; separators?: boolean; minWidth?: number }) {
  return (
    <Context value={group}>
      <div
        className={
          separators
            ? 'bg-border flex min-w-0 flex-wrap gap-px overflow-hidden rounded-xl border [&>*]:flex-[1_1_var(--metric-width)] [&>*]:rounded-none'
            : 'grid min-w-0 gap-3'
        }
        style={
          separators
            ? ({ '--metric-width': minWidth + 'px' } as CSSProperties)
            : {
                gridTemplateColumns:
                  'repeat(auto-fit,minmax(min(100%,' +
                  String(minWidth) +
                  'px),1fr))',
              }
        }
      >
        {children}
      </div>
    </Context>
  );
}
export type MetricCardProps = Group &
  DeltaOptions & {
    label: string;
    className?: string;
    value: Quantity | null;
    previous?: number | null;
    description?: ReactNode;
    icon?: ReactNode;
    help?: ReactNode;
    sparkline?: ReactNode;
    target?: number;
    actions?: ReactNode;
    onSelect?: () => void;
    selected?: boolean;
    renderValue?: (formatted: string) => ReactNode;
    message?: ReactNode;
    retry?: () => void;
  };
export function MetricCard(p: MetricCardProps) {
  const group = useContext(Context);

  const {
    state = 'ready',
    compact,
    borderless,
    label,
    icon,
    help,
    actions,
    selected,
    onSelect,
    value,
    previous,
    format,
    locale,
    sparkline,
    description,
    comparisonLabel,
    target,
  } = { ...group, ...p };

  if (state === 'restricted') {
    return <MetricStatus state={state}>{null}</MetricStatus>;
  }

  const display = state === 'ready' || state === 'stale';
  const text = display ? fmt(value, format, locale) : '';

  const formatted =
    display && compact ? fmt(value, format, locale, true) : text;

  const layout =
    (compact ? 'p-3 ' : 'p-4 ') +
    (borderless ? '' : 'rounded-xl border ') +
    (selected ? 'ring-(--chart-3) ring-2 ring-inset ' : '') +
    (onSelect ? 'hover:bg-muted/40 ' : '');

  return (
    <section
      data-slot="metric-card"
      className={
        'bg-card text-card-foreground @container relative flex min-w-0 flex-col gap-2 break-words ' +
        layout +
        (p.className ?? '')
      }
    >
      <div
        data-slot="metric-label"
        className="text-muted-foreground flex items-center gap-1.5 text-sm font-medium @max-[9rem]:text-xs"
      >
        {icon}
        {onSelect ? (
          <Button
            type="button"
            aria-pressed={!!selected}
            variant="ghost"
            onClick={onSelect}
            className="static h-auto min-w-0 justify-start p-0 text-left whitespace-normal after:absolute after:inset-0 @max-[9rem]:text-xs"
          >
            {label}
          </Button>
        ) : (
          label
        )}
        {help && (
          <span className="relative">
            <MetricHelp>{help}</MetricHelp>
          </span>
        )}
        {actions && <div className="relative ml-auto">{actions}</div>}
      </div>
      <MetricStatus state={state} message={p.message} retry={p.retry}>
        <strong
          data-slot="metric-value"
          title={text}
          className={
            'tracking-tight [overflow-wrap:anywhere] tabular-nums ' +
            (compact
              ? 'text-xl @max-[9rem]:text-base'
              : 'text-2xl @max-[11rem]:text-xl @max-[9rem]:text-base')
          }
        >
          {display && (p.renderValue?.(formatted) ?? formatted)}
        </strong>
        {(sparkline || (previous != null && typeof value === 'number')) && (
          <div className="mt-auto flex min-w-0 items-center justify-between gap-2">
            {previous != null && typeof value === 'number' && (
              <MetricDelta
                value={value}
                previous={previous}
                format={format}
                locale={locale}
                comparisonLabel={comparisonLabel}
                mode={p.mode}
                direction={p.direction}
              />
            )}
            {sparkline && (
              <div className="ms-auto w-24 max-w-[42%] min-w-[30%]">
                {sparkline}
              </div>
            )}
          </div>
        )}
        {target !== undefined && typeof value === 'number' && (
          <ProgressMetric
            label="Target"
            target={target}
            value={value}
            format={format}
            locale={locale}
          />
        )}
        {description && (
          <div className="text-muted-foreground text-xs">{description}</div>
        )}
      </MetricStatus>
    </section>
  );
}
export type UsageMeterProps = Display & {
  label: string;
  used: number;
  limit: number | null;
  warning?: number;
  resetsAt?: ReactNode;
  actions?: ReactNode;
  trend?: ReactNode;
  reserved?: number;
};
export function UsageMeter({
  label,
  used,
  limit,
  warning = 0.8,
  resetsAt,
  actions,
  trend,
  reserved = 0,
  format,
  locale,
}: UsageMeterProps) {
  const full = (n: number) => fmt(n, format, locale);
  const current = used + reserved;
  const percent = limit !== null && limit > 0 ? current / limit : null;
  const near = percent !== null && percent >= warning && percent < 1;
  let indicator = '';

  if (limit !== null && current >= limit) {
    indicator = '**:data-[slot=progress-indicator]:bg-destructive';
  } else if (near) {
    indicator = '**:data-[slot=progress-indicator]:bg-amber-500';
  }

  let state =
    limit === null ? 'Unlimited' : full(limit - current) + ' remaining';

  if (limit !== null) {
    if (current > limit) {
      state = full(current - limit) + ' over limit';
    } else if (current === limit) {
      state = 'Exhausted';
    } else if (near) {
      state = 'Near limit · ' + state;
    }
  }

  return (
    <div className="grid min-w-0 gap-2 text-sm tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong className="font-medium">{label}</strong>
        <span>
          {full(used)}
          {reserved > 0 && ' + ' + full(reserved) + ' reserved'}
          {limit !== null && (
            <span className="text-muted-foreground"> / {full(limit)}</span>
          )}
        </span>
      </div>
      {limit !== null && (
        <Progress
          aria-label={label}
          value={Math.min(100, Math.max(0, (percent ?? 1) * 100))}
          className={indicator}
        />
      )}
      <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
        {limit !== null && current >= limit ? (
          <Badge variant="destructive">{state}</Badge>
        ) : (
          <span
            className={
              near ? 'font-medium text-amber-800 dark:text-amber-300' : ''
            }
          >
            {state}
          </span>
        )}
        {percent !== null &&
          percent < 1 &&
          ' · ' + fmt(percent, { type: 'percent', precision: 1 }, locale)}
        {resetsAt && <span className="ml-auto">Resets {resetsAt}</span>}
        {actions}
      </div>
      {trend}
    </div>
  );
}
export function ProgressMetric({
  label,
  value,
  target,
  format,
  locale,
}: Display & { label: string; value: number; target: number }) {
  return (
    <div className="grid gap-2 text-xs tabular-nums">
      <div className="flex flex-wrap justify-between gap-1">
        <span>{label}</span>
        {fmt(value, format, locale)} / {fmt(target, format, locale)}{' '}
        {target > 0 && fmt(value / target, { type: 'percent' }, locale)}
      </div>
      {target > 0 && (
        <Progress
          aria-label={label}
          value={Math.max(0, Math.min((value / target) * 100, 100))}
        />
      )}
    </div>
  );
}
