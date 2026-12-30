'use client';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Progress } from '@kit/ui/progress';
import {
  Table,
  TableBody,
  TableHeader,
  TableRow,
  TableCell,
  TableHead,
} from '@kit/ui/table';

import { MetricDelta } from './cards';
import {
  formatMetricValue as fmt,
  type Format,
  type Quantity,
  type Category,
} from './model';
export type MetricColumn<T> = {
  id: string;
  label: string;
  value: (row: T) => Quantity | null | undefined;
  format?: Format | undefined;
  total?: Quantity | null;
  previous?: (row: T) => number | null;
};
export function MetricTable<T>({
  data,
  label,
  columns,
  heading = 'Period',
  totalLabel = 'Total',
  locale,
  onSelect,
  caption = 'Values',
}: {
  data: ReadonlyArray<T>;
  label: (row: T) => string;
  columns: ReadonlyArray<MetricColumn<T>>;
  heading?: string;
  totalLabel?: string;
  locale?: string | undefined;
  onSelect?: ((row: T, id: string) => void) | undefined;
  caption?: string;
}) {
  return (
    <Table aria-label={caption}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{heading}</TableHead>
          {columns.map((c) => (
            <TableHead scope="col" className="text-right" key={c.id}>
              {c.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((r, i) => (
          <TableRow key={i}>
            <TableHead scope="row">{label(r)}</TableHead>
            {columns.map((c) => {
              const value = c.value(r);
              const text = fmt(value, c.format, locale);

              return (
                <TableCell
                  className="text-right tabular-nums select-text"
                  key={c.id}
                >
                  {onSelect && value != null ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="link"
                      aria-label={[label(r), c.label, text].join(' ')}
                      onClick={() => onSelect(r, c.id)}
                    >
                      {text}
                    </Button>
                  ) : (
                    text
                  )}{' '}
                  {c.previous && typeof value === 'number' && (
                    <MetricDelta
                      value={value}
                      previous={c.previous(r)}
                      locale={locale}
                    />
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
        {columns.some((c) => c.total !== undefined) && (
          <TableRow>
            <TableHead scope="row">{totalLabel}</TableHead>
            {columns.map((c) => (
              <TableCell
                key={c.id}
                className="text-right font-medium tabular-nums"
              >
                {fmt(c.total, c.format, locale)}
              </TableCell>
            ))}
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
export function Leaderboard<T extends Category>({
  data,
  format,
  locale,
  limit,
  compact,
  detail,
  avatar,
  renderRow,
  progress,
  link,
  onSelect,
}: {
  data: ReadonlyArray<T>;
  format?: Format;
  locale?: string;
  limit?: number;
  compact?: boolean;
  detail?: (r: T) => ReactNode;
  avatar?: (r: T) => ReactNode;
  renderRow?: (r: T, rank: number) => ReactNode;
  link?: (r: T) => string;
  onSelect?: (r: T) => void;
  progress?: boolean;
}) {
  const rows = [...data].sort((a, b) => b.value - a.value);
  const ranks: Array<number> = [];

  for (const [i, row] of rows.entries()) {
    ranks.push(row.value === rows[i - 1]?.value ? ranks[i - 1]! : i + 1);
  }

  return (
    <>
      <ol className={compact ? 'space-y-3 text-sm' : 'divide-y text-sm'}>
        {rows.slice(0, limit).map((r, i) => {
          const rank = ranks[i]!;
          const name = link ? <a href={link(r)}>{r.label}</a> : r.label;

          return (
            <li key={r.id} value={rank} className={compact ? '' : 'py-3'}>
              {renderRow?.(r, rank) ?? (
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={
                        compact && avatar
                          ? 'sr-only'
                          : 'text-muted-foreground w-4 text-xs tabular-nums'
                      }
                    >
                      <span className="sr-only">Rank </span>
                      {rank}
                    </span>
                    {avatar?.(r)}
                    {onSelect ? (
                      <Button
                        size="xs"
                        type="button"
                        variant="link"
                        className="h-auto p-0"
                        onClick={() => onSelect(r)}
                      >
                        {r.label}
                      </Button>
                    ) : (
                      name
                    )}
                    <span className="ml-auto font-medium tabular-nums">
                      {fmt(r.value, format, locale)}
                    </span>
                    {r.previous !== undefined && (
                      <MetricDelta
                        value={r.value}
                        previous={r.previous}
                        locale={locale}
                      />
                    )}
                  </div>
                  {detail?.(r)}
                  {progress && rows[0]!.value > 0 && (
                    <Progress
                      aria-label={r.label}
                      value={Math.max(0, (r.value / rows[0]!.value) * 100)}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {limit !== undefined && limit < rows.length && (
        <p className={compact ? 'sr-only' : 'text-muted-foreground text-xs'}>
          Top {limit} of {rows.length}
        </p>
      )}
    </>
  );
}
