'use client';
import { useMemo, useState } from 'react';

import {
  ImportDialog,
  ExportDialog,
  parseCsv,
  toCsv,
  type ExportAdapter,
} from '@kit/importer';
import { Button } from '@kit/ui/button';
import { Checkbox } from '@kit/ui/checkbox';

import {
  internalAdapter,
  exportUrl,
  type ToolsReport,
  type ToolsRun,
} from './internal';
import { saveFile } from './table';

const example = [
  {
    Email: 'lea@studio.test',
    Owner: 'ava@studio.test',
    Status: 'Won',
    id: '001',
    Notes: 'Legacy',
  },
  { Email: 'missing', Owner: 'unknown', Status: 'Lost', id: '002', Notes: '' },
];

const csv = toCsv([
  Object.keys(example[0]!),
  ...example.map((x) => Object.values(x)),
]);
export function Tools() {
  const [partial, allow] = useState(false),
    [mode, simulate] = useState<'done' | 'failed' | 'stalled'>('done'),
    [audit, count] = useState(0);

  const adapter = useMemo(() => {
    const jobs = new Map<string, ToolsRun>();

    return internalAdapter(
      'operator/agency/' + mode + partial,
      'agency',
      'deals',
      {
        async post(_, body) {
          const parsed = body.format === 'csv' ? parseCsv(body.content) : null;

          const rows: Record<string, unknown>[] = parsed
            ? parsed.rows.map((row) =>
                Object.fromEntries(parsed.headers.map((h, i) => [h, row[i]])),
              )
            : JSON.parse(body.content);

          if (!Array.isArray(rows) || rows.length > 2000)
            throw Error('Invalid list');

          const report: ToolsReport = {
            total: rows.length,
            partial,
            create: 0,
            update: 0,
            unchanged: 0,
            invalid: 0,
            ignored: [],
            unmapped: [],
            statuses: {},
            failures: [],
          };

          const headers = Object.keys(rows[0] ?? {});
          if (headers.includes('id')) report.ignored.push('id');

          report.unmapped = headers.filter(
            (k) => !['Email', 'Owner', 'Status', 'id'].includes(k),
          );

          rows.forEach((row, i) => {
            const reasons: Record<string, string> = {};

            if (!String(row.Email).includes('@'))
              reasons.Email = 'invalid_value';

            if (row.Owner !== 'ava@studio.test')
              reasons.Owner = 'unknown_person';

            if (!['Won', 'Lost'].includes(String(row.Status)))
              reasons.Status = 'invalid_value';

            if (Object.keys(reasons).length) {
              report.invalid++;
              report.failures.push({ row: i + 2, reasons });
            } else {
              report.create++;
              const key = String(row.Status);
              report.statuses[key] = (report.statuses[key] ?? 0) + 1;
            }
          });

          if (!body.run) return { report };
          if (report.invalid && !partial) throw Error('Atomic file refused');
          const runId = crypto.randomUUID();

          jobs.set(runId, {
            total: report.total,
            status: mode,
            created: mode === 'done' ? report.create : 0,
            updated: 0,
            failed: report.invalid,
            unchanged: 0,
            failures: report.failures,
            error: null,
          });

          return { report, runId };
        },
        async get(path) {
          return jobs.get(path.split('?run=')[1]!)!;
        },
      },
      500000,
    );
  }, [partial, mode]);

  const exp: ExportAdapter = {
    scope: 'tools',
    scopes: [
      {
        mode: 'matching',
        query: 'view=mine&status=Won',
        except: [],
        label: 'My won deals',
        count: 1,
      },
    ],
    formats: ['csv', 'json'],
    requestId: () => crypto.randomUUID(),
    async request({ format }) {
      return {
        ok: true,
        value: {
          id: format,
          status: 'ready',
          message: 'Download uses one row of your daily allowance.',
        },
      };
    },
    download(id) {
      if (audit >= 2) throw Error('Quota');
      const filtered = example.filter((r) => r.Status === 'Won');
      const format = id === 'json' ? 'json' : 'csv';

      const url = exportUrl(
        'agency',
        'deals',
        'https://demo.test/deals?view=mine&status=Won',
        format,
      );

      if (!url.includes('view=mine')) throw Error('Invalid view');

      saveFile(
        'won.' + format,
        format === 'json'
          ? JSON.stringify(filtered)
          : toCsv([
              Object.keys(filtered[0]!),
              ...filtered.map((v) => Object.values(v)),
            ]),
      );

      count((a) => a + 1);
    },
  };

  return (
    <div className="space-y-5 text-sm">
      <p>
        Fixed mappings · CSV or JSON · owner email and workflow status checked
        on every row.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => saveFile('deals.csv', csv)}>
          Sample CSV
        </Button>
        <Button
          variant="outline"
          onClick={() => saveFile('deals.json', JSON.stringify(example))}
        >
          Sample JSON
        </Button>
      </div>
      <label className="flex items-center gap-2">
        <Checkbox checked={partial} onCheckedChange={(v) => allow(!!v)} />
        Allow partial imports
      </label>
      <div className="flex flex-wrap items-center gap-2">
        Job outcome{' '}
        {(['done', 'failed', 'stalled'] as const).map((m) => (
          <Button
            key={m}
            variant={mode === m ? 'secondary' : 'ghost'}
            aria-pressed={mode === m}
            onClick={() => simulate(m)}
          >
            {m}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <ImportDialog
          title="Import deals"
          fields={{}}
          adapter={adapter}
          readOnlyReview
          pollMs={400}
        />
        {audit < 2 ? (
          <ExportDialog adapter={exp} />
        ) : (
          <span role="alert">
            Daily allowance reached. Resets at 00:00 UTC.
          </span>
        )}
      </div>
      <p>
        My won deals · {audit} audited downloads · {2 - audit} rows left today
      </p>
    </div>
  );
}
