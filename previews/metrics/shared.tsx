'use client';
import { useMemo, type ReactNode } from 'react';

import { day, addDays } from '@kit/calendar/model';
import {
  DateRangePicker,
  TimezonePicker,
  presets,
} from '@kit/calendar/scheduling';
import { ExportDialog, toCsv, type ExportAdapter } from '@kit/importer';
import { DateComparisonPicker } from '@kit/metrics/dashboard';
import type { Period, Range } from '@kit/metrics/model';

import { today, type Deal } from './sales';
export function Header({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        {children}
      </div>
    </header>
  );
}
function dateChoices(weekStart: Period['weekStart']) {
  const choices = presets(today, weekStart);
  const q = day(choices['This quarter']!.from);
  const y = day(choices['This year']!.from);
  delete choices['Next 7 days'];
  delete choices['Next 30 days'];

  Object.assign(choices, {
    'Last 7 days': { from: addDays(today, -6), to: today },
    'Last quarter': {
      from: q.subtract({ months: 3 }).toString(),
      to: q.subtract({ days: 1 }).toString(),
    },
    'Last year': {
      from: y.subtract({ years: 1 }).toString(),
      to: y.subtract({ days: 1 }).toString(),
    },
  });

  for (const r of Object.values(choices)) if (r.to > today) r.to = today;
  return choices;
}
export function Dates({
  value,
  onChange,
  zones,
  layout = 'inline',
}: {
  value: Period;
  onChange: (v: Period) => void;
  zones?: boolean;
  layout?: 'inline' | 'fields';
}) {
  const choices = dateChoices(value.weekStart);

  function change(p: Period) {
    const key = Object.keys(choices).find((k) => choices[k] === p.range);
    const calendar = key?.split(' ')[1] as Period['calendar'];

    if (calendar && ['week', 'month', 'quarter', 'year'].includes(calendar))
      onChange({ ...p, calendar });
    else onChange(p);
  }

  return (
    <DateComparisonPicker
      layout={layout}
      value={value}
      onChange={change}
      zone={
        !!zones && (
          <TimezonePicker
            at={today + 'T12:00:00Z'}
            value={value.zone}
            onChange={(zone) => onChange({ ...value, zone })}
          />
        )
      }
      renderRange={(range, update, comparison) => (
        <DateRangePicker
          today={today}
          weekStart={value.weekStart ?? 1}
          min="2026-01-01"
          max={today}
          choices={choices}
          label={comparison ? 'Comparison dates' : 'Dates'}
          value={range ?? null}
          onChange={(r: Range | null) => {
            if (r) update(r);
          }}
        />
      )}
    />
  );
}
type Cell = string | number | null;
export function Export({
  head,
  rows,
  title = 'Export report',
}: {
  head: string[];
  rows: Cell[][];
  title?: string;
}) {
  const adapter = useMemo<ExportAdapter>(() => {
    const files = new Map<string, Blob>();

    return {
      scope: JSON.stringify([title, head, rows]),
      scopes: [
        {
          mode: 'all',
          label: title + ' · filtered snapshot',
          count: rows.length,
        },
      ],
      formats: ['CSV'],
      requestId: () => crypto.randomUUID(),
      async request({ columns }, { requestId }) {
        const select = (row: Cell[]) =>
          columns.map((i) => row[Number(i)] ?? null);

        const blob = new Blob([toCsv([select(head), ...rows.map(select)])], {
          type: 'text/csv',
        });

        files.set(requestId, blob);

        return {
          ok: true,
          value: {
            status: 'ready',
            rows: rows.length,
            bytes: blob.size,
            id: requestId,
          },
        };
      },
      download(id) {
        const file = files.get(id);
        if (!file) throw Error('Refresh report');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = 'report.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      },
    };
  }, [head, rows, title]);

  return (
    <ExportDialog
      title={title}
      adapter={adapter}
      columns={head.map((label, i) => ({ label, id: String(i) }))}
    />
  );
}
export function ExportDeals({ rows }: { rows: Deal[] }) {
  return (
    <Export
      title="Export deals"
      head={['Company', 'Owner', 'Close date', 'Stage', 'USD cents']}
      rows={rows.map((d) => [d.title, d.owner, d.close, d.stage, d.amount])}
    />
  );
}
