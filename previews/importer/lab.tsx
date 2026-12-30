'use client';
import { useState } from 'react';

import {
  FileDropzone,
  ColumnMapper,
  ValueMapper,
  ImportPreview,
  ValidationReview,
  DuplicateResolver,
  ImportProgress,
  ImportResults,
  ImportWizard,
  ColumnSelector,
  TransferHistory,
  TransferStatus,
  ExportDialog,
  type ExportRun,
  type Run,
  type Mapping,
  type ValueMapping,
  type Draft,
  type PreviewRow,
  type Transfer,
} from '@kit/importer';
import { Button } from '@kit/ui/button';

import { Recovery } from './recovery';

const fields = {
  email: { label: 'Email', type: 'email', required: true },
} as const;

const columns = [
  { header: 'Email', samples: ['ada@studio.test'] },
  { header: 'Alias' },
];

const options = [{ id: 'new', label: 'New' }];

const rows: PreviewRow[] = [
  {
    id: 'ada',
    file: 'leads.csv',
    row: 2,
    action: 'rejected',
    values: { email: 'ada' },
    issues: [
      {
        field: 'email',
        value: 'ada',
        category: 'invalid',
        message: 'Enter a valid email',
      },
    ],
  },
  {
    id: 'lee',
    file: 'leads.csv',
    row: 3,
    action: 'update',
    values: { email: 'lee@studio.test' },
    match: {
      label: 'Existing lead',
      choices: [
        { id: 'keep', label: 'Keep existing' },
        { id: 'update', label: 'Update' },
      ],
    },
  },
];

const counts = {
  total: 2,
  created: 0,
  updated: 1,
  unchanged: 0,
  rejected: 1,
  pending: 0,
};

const receipt: Run = {
  id: 'L-1',
  status: 'completed',
  receipt: { rows, counts, reconciled: true },
};

const choices = [
  { id: 'email', label: 'Email' },
  { id: 'name', label: 'Name' },
];

function ReviewAccess() {
  const [readOnly, lock] = useState(false);
  const [pending, queue] = useState<() => void>();

  return (
    <div className="grid gap-4">
      <p>Queue an email suggestion, then lock corrections before it arrives.</p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={readOnly}
          onChange={(event) => lock(event.target.checked)}
        />
        Lock corrections
      </label>
      {pending && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            pending();
            queue(undefined);
          }}
        >
          Receive suggestion
        </Button>
      )}
      <ImportWizard
        fields={fields}
        readOnlyReview={readOnly}
        sampleFile={() =>
          new File(['Email\nada'], 'leads.csv', { type: 'text/csv' })
        }
        adapter={{
          scope: 'review-access',
          requestId: () => crypto.randomUUID(),
          async preview(_draft, { requestId }) {
            return {
              token: requestId,
              mode: 'atomic',
              rows: rows.slice(0, 1),
              counts: { ...counts, total: 1, updated: 0 },
            };
          },
          async start() {
            return { ok: false, message: 'Review only' };
          },
        }}
        renderReviewBody={({ draft, correct, preview }, panels) => (
          <div className="grid gap-3">
            {panels}
            {correct && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  queue(
                    () => () =>
                      correct(preview.rows[0]!, 'email', 'ada@studio.test'),
                  )
                }
              >
                Queue suggestion
              </Button>
            )}
            <p role="status">
              Draft email · {draft.corrections.ada?.email ?? 'Unchanged'}
            </p>
          </div>
        )}
      />
    </div>
  );
}

function ExportRecovery() {
  const [scope, switchTo] = useState('North');
  const [pending] = useState(() => new Map<string, string>());
  const [receipts] = useState(() => new Map<string, ExportRun>());
  const [restricted, restrict] = useState(false);
  const [sent, count] = useState(0);
  const requestId = pending.get(scope);
  const other = scope === 'North' ? 'South' : 'North';

  return (
    <div className="grid justify-items-start gap-3">
      <p>
        {scope} · Lost response simulation · Export requests {sent}
      </p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={restricted}
          onChange={(event) => restrict(event.target.checked)}
        />
        Use fixed file names
      </label>
      <Button type="button" variant="outline" onClick={() => switchTo(other)}>
        Switch to {other}
      </Button>
      <ExportDialog
        columns={choices}
        {...(requestId && { initialRequest: { scope, requestId } })}
        onPendingRequest={(key, id) => {
          if (id) pending.set(key, id);
          else pending.delete(key);
        }}
        adapter={{
          scope,
          formats: ['csv'],
          scopes: [{ mode: 'all', label: 'All permitted' }],
          options: restricted
            ? []
            : [{ id: 'name', label: 'File name', initial: 'Contacts' }],
          requestId: () => crypto.randomUUID(),
          async request({ options }, { requestId: id }) {
            count((value) => value + 1);

            receipts.set(scope + ':' + id, {
              id,
              status: 'queued',
              message: scope + ' · ' + (options.name ?? 'Standard file name'),
            });

            throw Error('Lost response');
          },
          async lookup(id) {
            return receipts.get(scope + ':' + id) ?? null;
          },
        }}
      />
    </div>
  );
}

export function Lab() {
  const [files, setFiles] = useState<File[]>([]);
  const [mapping, map] = useState<Mapping>(['email', '']);
  const [values, assign] = useState<ValueMapping>({});
  const [corrections, correct] = useState<Draft['corrections']>({});
  const [decisions, decide] = useState<Draft['decisions']>({});
  const [ids, select] = useState(['email']);
  const [failed, fail] = useState(true);
  const [opened, open] = useState<Transfer>();
  const [offset, go] = useState(0);

  const history: Transfer[] = [
    {
      id: 'L-1',
      kind: 'import',
      name: 'Leads',
      actor: 'Lee',
      started: '09:30',
      status: 'completed',
      processed: 2,
      total: 2,
    },
    {
      id: 'M-2',
      kind: 'migration',
      name: 'Accounts',
      actor: 'Ada',
      started: '09:45',
      status: failed ? 'failed' : 'completed',
      ...(failed ? { resume: () => fail(false) } : {}),
    },
    {
      id: 'X-3',
      kind: 'export',
      name: 'Pipeline',
      actor: 'Ada',
      started: '10:00',
      status: 'queued',
    },
  ];

  const components = {
    Recovery: <Recovery />,
    'Review access': <ReviewAccess />,
    FileDropzone: <FileDropzone multiple files={files} onChange={setFiles} />,
    ColumnMapper: (
      <ColumnMapper
        columns={columns}
        fields={fields}
        value={mapping}
        onChange={map}
      />
    ),
    ValueMapper: (
      <ValueMapper
        values={[{ source: 'Prospect', count: 19 }]}
        options={options}
        value={values}
        onChange={assign}
      />
    ),
    ImportPreview: <ImportPreview rows={rows} fields={fields} kind="Sample" />,
    ValidationReview: (
      <ValidationReview rows={rows} value={corrections} onChange={correct} />
    ),
    DuplicateResolver: (
      <DuplicateResolver rows={rows} value={decisions} onChange={decide} />
    ),
    ImportProgress: (
      <>
        <ImportProgress
          run={
            failed ? { id: 'M-2', status: 'failed', canResume: true } : receipt
          }
          onResume={() => fail(false)}
        />
        <Button size="sm" variant="outline" onClick={() => fail(true)}>
          Simulate failure
        </Button>
      </>
    ),
    ImportResults: <ImportResults run={receipt} fields={fields} />,
    ColumnSelector: (
      <ColumnSelector columns={choices} value={ids} onChange={select} />
    ),
    ExportDialog: <ExportRecovery />,
    TransferHistory: <TransferHistory items={history} onOpen={open} />,
    TransferStatus: <TransferStatus items={history} onOpen={open} />,
    'Server page': (
      <ImportPreview
        rows={Array.from({ length: 20 }, (_, i) => ({
          id: String(offset + i),
          file: 'people.csv',
          row: offset + i + 2,
          action: 'create',
          values: { email: 'user' + (offset + i) + '@studio.test' },
        }))}
        fields={fields}
        kind="Checked preview"
        page={{
          label: offset + 1 + '–' + (offset + 20) + ' / 100,000',
          ...(offset ? { previous: () => go(offset - 20) } : {}),
          ...(offset < 99980 ? { next: () => go(offset + 20) } : {}),
        }}
      />
    ),
  };

  return (
    <div className="divide-y text-sm">
      {Object.entries(components).map(([name, component]) => (
        <details key={name} className="py-4">
          <summary className="cursor-pointer font-medium">{name}</summary>
          <div className="mt-4">{component}</div>
        </details>
      ))}
      {opened && (
        <div role="status">
          {opened.name} · {opened.status}
          {opened.kind === 'import' && components.ImportResults}
        </div>
      )}
    </div>
  );
}
