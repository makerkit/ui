'use client';
import { useState } from 'react';

import {
  ImportWizard,
  approvable,
  defineImportFields,
  readCsv,
  toCsv,
  transformValue,
  type ImportAdapter,
  type ImportSource,
  type Preview,
  type PreviewRow,
  type Run,
} from '@kit/importer';
import { Button } from '@kit/ui/button';
import { Textarea } from '@kit/ui/textarea';

const fields = defineImportFields({
  staff: {
    type: 'text',
    label: 'Staff ID',
    required: true,
    validate: (id) =>
      id === '007' || id === '042' ? undefined : 'Unknown staff ID',
  },
  day: { type: 'date', label: 'Day', required: true, formatIn: 'ISO' },
  shift: {
    type: 'select',
    label: 'Shift',
    required: true,
    options: [
      { id: 'Day', label: 'Day' },
      { id: 'Night', label: 'Night' },
    ],
  },
});

const headings = ['Staff', 'Day', 'Shift'];

const example =
  'Staff\tDay\tShift\n007\t2027-03-16\tNight\n042\t2027-03-16\tDay';

function Paste({ source }: { source: ImportSource }) {
  const [text, edit] = useState(example);

  if (source.file)
    return (
      <div className="flex flex-wrap items-center gap-2">
        {source.file.name}
        <Button
          variant="outline"
          type="button"
          disabled={source.busy}
          onClick={() => source.choose(undefined)}
        >
          Replace spreadsheet
        </Button>
      </div>
    );

  function choose() {
    const data = text.split(/\r?\n/).map((line) => line.split('\t'));
    source.choose(new File([toCsv(data)], 'roster.csv', { type: 'text/csv' }));
  }

  return (
    <div className="grid gap-3">
      <label className="grid gap-2">
        Paste spreadsheet rows
        <Textarea
          value={text}
          className="min-h-28 font-mono"
          maxLength={4096}
          disabled={source.busy}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <p className="text-muted-foreground text-sm">
        Include the header and one shift per person per day. Use tabs, ISO dates
        and staff IDs 007 or 042.
      </p>
      <Button
        className="justify-self-start"
        type="button"
        variant="outline"
        disabled={source.busy || !text.trim()}
        onClick={choose}
      >
        Use pasted rows
      </Button>
    </div>
  );
}

function schedule() {
  const current = new Map([['007/2027-03-16', 'Day']]);
  const receipts = new Map<string, Run>();
  let revision = 1;
  let plan: { preview: Preview; revision: number } | undefined;

  const adapter: ImportAdapter = {
    scope: 'harbor/supervisor/access-3',
    maxBytes: 8192,
    maxRows: 50,
    requestId: () => crypto.randomUUID(),
    async preview(draft, { requestId, signal }) {
      const { headers, rows } = await readCsv(draft.file, {
        bytes: 8192,
        rows: 50,
        columns: 3,
      });

      signal.throwIfAborted();

      if (
        headers.length !== headings.length ||
        headings.some((h, i) => headers[i] !== h)
      )
        throw Error('Use Staff, Day and Shift in order.');

      const seen = new Set<string>();

      const checked = rows.map(
        ([staff = '', day = '', shift = ''], i): PreviewRow => {
          const base = {
            row: i + 2,
            id: String(i + 2),
            file: draft.file.name,
            values: { staff, day, shift },
          };

          const id = staff + '/' + day;
          let field = 'staff';

          try {
            for (const key of ['staff', 'day', 'shift'] as const) {
              field = key;

              base.values[key] = String(
                transformValue(fields[key], base.values[key]),
              );
            }

            if (seen.has(id)) throw Error('One shift per person per day');
            seen.add(id);
          } catch (error) {
            return {
              ...base,
              action: 'rejected',
              issues: [
                {
                  field,
                  category: 'Schedule',
                  message:
                    error instanceof Error ? error.message : 'Check shift',
                },
              ],
            };
          }

          const prior = current.get(id);
          const incoming = base.values.shift;

          if (!prior || prior === incoming)
            return { ...base, action: prior ? 'unchanged' : 'create' };

          const basis = [revision, id, prior, incoming].join('/');

          const choice =
            draft.decisionBases?.[base.id] === basis
              ? draft.decisions[base.id]
              : null;

          return {
            ...base,
            action:
              choice === 'update' || choice === 'skip' ? choice : 'review',
            label: staff + ' · ' + day,
            match: {
              label: 'Shift already assigned',
              basis,
              changes: [{ field: 'Shift', current: prior, incoming }],
              choices: [
                { id: 'update', label: 'Replace shift', outcome: 'update' },
                { id: 'skip', label: 'Keep current', outcome: 'skip' },
              ],
            },
          };
        },
      );

      const count = (action: PreviewRow['action']) =>
        checked.filter((r) => r.action === action).length;

      const preview: Preview = {
        token: requestId,
        mode: 'atomic',
        rows: checked,
        counts: {
          total: rows.length,
          created: count('create'),
          updated: count('update'),
          pending: count('review'),
          unchanged: count('unchanged'),
          skipped: count('skip'),
          rejected: count('rejected'),
        },
      };

      plan = { preview, revision };
      return preview;
    },
    async start(token, { requestId }) {
      const known = receipts.get(requestId);
      if (known) return { ok: true, value: known };

      if (
        !plan ||
        plan.preview.token !== token ||
        plan.revision !== revision ||
        !approvable(plan.preview)
      )
        return {
          ok: false,
          reason: 'stale-preview',
          message: 'Recheck the current roster.',
        };

      const receipt = plan.preview;

      for (const row of receipt.rows) {
        if (row.action === 'create' || row.action === 'update')
          current.set(
            row.values.staff + '/' + row.values.day,
            String(row.values.shift),
          );
      }

      revision++;

      const run: Run = {
        id: requestId,
        status: 'completed',
        counts: receipt.counts,
        receipt,
      };

      receipts.set(requestId, run);
      return { ok: true, value: run };
    },
    async lookup(key) {
      return receipts.get(key) ?? null;
    },
  };

  return {
    adapter,
    csv: () =>
      toCsv([
        headings,
        ...Array.from(current, ([id, shift]) => [...id.split('/'), shift]),
      ]),
  };
}

export default function Roster() {
  const [store] = useState(schedule);
  const [snapshot, save] = useState('');

  return (
    <>
      <ImportWizard
        fields={fields}
        adapter={store.adapter}
        destination="Harbor shifts"
        readOnlyReview
        renderFile={(source) => <Paste source={source} />}
        onComplete={() => save(store.csv())}
      />
      {snapshot && (
        <a
          className="inline-block underline"
          download="confirmed-roster.csv"
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(snapshot)}
        >
          Download confirmed roster
        </a>
      )}
    </>
  );
}
