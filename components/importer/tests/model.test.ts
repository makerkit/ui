import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';

import { supplier } from '../../../previews/importer/dictionary';
import {
  dryRun,
  exportUrl,
  internalAdapter,
  toolsStatus,
  type Body,
  type ToolsReport,
} from '../../../previews/importer/internal';
import {
  contactFields,
  counts,
  reviewRows,
} from '../../../previews/importer/records';
import { migrationReady } from '../src/migration';
import {
  approvable,
  formatImportValue,
  estimatedCounts,
  exportOptions,
  exportScopeIndex,
  checkMapping,
  importFileProblem,
  defineImportFields,
  matchOption,
  parseCsv,
  readCsv,
  reconcileDecisions,
  reconciles,
  selectColumns,
  suggestColumns,
  toCsv,
  transformValue,
  type Draft,
  type Preview,
} from '../src/model';
import { ImportWizard, type ImportWizardProps } from '../src/wizard';

const fields = defineImportFields({
  name: {
    type: 'text',
    label: 'Name',
    aliases: ['Given Name'],
    required: true,
  },
  alias: { type: 'text', label: 'Also known as', aliases: ['Alias', 'Name'] },
  secret: {
    type: 'integer',
    label: 'Salary',
    restricted: true,
    required: true,
  },
});

describe('positional mapping', () => {
  it('replaces only file input while preserving the guarded read and required fields', () => {
    const adapter = supplier('north', () => {}).adapter;

    const render = (renderFile: NonNullable<ImportWizardProps['renderFile']>) =>
      renderToStaticMarkup(
        createElement(ImportWizard, { adapter, fields, renderFile }),
      );

    expect(render(() => undefined)).toContain('type="file"');
    expect(render(() => null)).not.toContain('type="file"');

    const custom = render(
      (source) =>
        'Library · ' + source.maxBytes + ' · ' + source.accept.join(','),
    );

    expect(custom).toContain('Library · 2000000 · .csv');
    expect(custom).toContain('Required fields · Name');
    expect(custom).not.toContain('Salary');
    expect(custom).toMatch(/<button[^>]*disabled[^>]*>Read columns/);
    expect(custom).not.toContain('type="file"');
  });

  it('checks file types and byte limits consistently for app-selected files', () => {
    const file = { name: 'items.CSV', size: 4, type: 'text/csv' };
    expect(importFileProblem(file)).toBeUndefined();

    expect(
      importFileProblem(file, { accept: ['text/*'], maxBytes: 4 }),
    ).toBeUndefined();

    expect(importFileProblem(file, { accept: ['application/json'] })).toBe(
      'Unsupported file type',
    );

    expect(importFileProblem(file, { maxBytes: 3 })).toContain('size limit');
    expect(importFileProblem({ ...file, size: 0 })).toContain('non-empty');
  });

  it('normalizes spacing, preserves ambiguity and hides restricted fields', () => {
    const suggested = suggestColumns(
      [' GIVEN  NAME ', 'Given Name', 'Name', 'Salary', 'ALIAS'].map(
        (header) => ({ header }),
      ),
      fields,
    );

    expect(suggested).toEqual(['name', 'name', '', '', 'alias']);
    expect(checkMapping(suggested, fields).duplicates.has('name')).toBe(true);
    expect(checkMapping([null, 'alias'], fields).missing).toEqual(['name']);
    expect(checkMapping(['name', null, 'alias'], fields).valid).toBe(true);
    expect(checkMapping(['name', 'secret'], fields).valid).toBe(false);
  });

  it('only accepts permitted option IDs and explicitly ignored values', () => {
    const options = [
      { id: 'a', label: 'Active', aliases: ['live'] },
      { id: 'x', label: 'Hidden', restricted: true },
    ];

    expect(matchOption('LIVE', options)).toBe('a');
    const f = { type: 'select' as const, options, label: 'Status' };
    expect(transformValue(f, 'old', [], {}, { old: 'a' })).toBe('a');
    expect(() => transformValue(f, 'old', [], {}, { old: 'x' })).toThrow();
    expect(transformValue(f, 'old', [], {}, { old: null })).toBeNull();
  });
});

it('checks every source page and rejects restricted or incomplete dictionary matches', async () => {
  const service = supplier('north', () => {});
  const { adapter } = service;

  const draft: Draft = {
    file: new File(['Item,Group\nA4,Sheets\nXL,Cartridges'], 'supplier.csv'),
    mapping: ['product', 'category'],
    values: { category: { Sheets: 'paper' } },
    decisions: {},
    corrections: {},
  };

  const context = () => ({
    signal: new AbortController().signal,
    requestId: adapter.requestId(),
  });

  const groups = await adapter.distinct!(draft, context());
  expect(groups[0]?.values).toEqual([{ source: 'Sheets' }]);

  expect((await service.page('', 1)).values).toEqual([
    { source: 'Cartridges' },
  ]);

  const first = await adapter.preview(draft, context());
  expect(first.counts.pending).toBe(1);
  expect((await adapter.start(first.token, context())).ok).toBe(false);

  const check = (second: string) =>
    adapter.preview(
      {
        ...draft,
        values: { category: { Sheets: 'paper', Cartridges: second } },
      },
      context(),
    );

  expect(approvable(await check('archive'))).toBe(false);
  expect(approvable(await check('unknown'))).toBe(false);
  const complete = await check('ink');
  expect(complete.token).not.toBe(first.token);
  expect(approvable(complete)).toBe(true);
  expect((await adapter.start(first.token, context())).ok).toBe(false);
});

describe('bounded CSV', () => {
  it('handles BOM, mixed endings, empty values, repeated headers, multiline and escaped quotes', () => {
    expect(
      parseCsv(
        '\ufeffid,id,note\r\n0001,999999999999999999,"a,\nb""c"\n\r2,\r',
      ),
    ).toEqual({
      headers: ['id', 'id', 'note'],
      rows: [
        ['0001', '999999999999999999', 'a,\nb"c'],
        ['2', ''],
      ],
    });
  });

  it.each(['', '\n', 'a\n1,2', 'a\nx"', 'a\n"open', 'a\n"x"next', 'a\n\0'])(
    'refuses invalid input %j',
    (text) => expect(() => parseCsv(text)).toThrow(),
  );

  it('rejects excess columns, cells, rows, bytes and malformed UTF-8', async () => {
    for (const limits of [
      { columns: 1 },
      { cell: 1 },
      { rows: 0 },
      { bytes: 3 },
    ])
      expect(() => parseCsv('id,n\n1,x', limits)).toThrow();

    await expect(
      readCsv(new File([new Uint8Array([255])], 'test.csv')),
    ).rejects.toThrow();
  });

  it('protects text, including prefixed whitespace and controls, and preserves numbers', () => {
    const formulas = [
      '=1',
      '+20',
      '@user',
      '-3',
      '   =sum()',
      '\tvalue',
      '\nvalue',
      '\rvalue',
      "'=1",
      '\u0001=1',
    ];

    expect(parseCsv(toCsv([[...formulas, -3]])).headers).toEqual([
      ...formulas.map((f) => "'" + f),
      '-3',
    ]);
  });
});

describe('declared conversions', () => {
  it('preserves identifiers, applies defaults and composes trusted transforms', () => {
    expect(transformValue(fields.name, '000123')).toBe('000123');

    expect(
      transformValue(
        { ...fields.name, default: 'Friend', transforms: ['trim'] },
        '  ',
      ),
    ).toBe('Friend');

    expect(() => transformValue(fields.name, '')).toThrow();
    const row = ['Ada', 'LIN'];

    expect(
      transformValue(
        { ...fields.name, transforms: [{ use: 'full' }, 'lower'] },
        'Ada',
        row,
        { full: (s, r) => s + ' ' + r[1] },
      ),
    ).toBe('ada lin');

    expect(row).toEqual(['Ada', 'LIN']);
  });

  it('does not guess dates or implicit time zones', () => {
    const field = { type: 'date' as const, label: 'Start' };
    expect(() => transformValue(field, '01/02/2027')).toThrow();

    expect(transformValue({ ...field, formatIn: 'DMY' }, '01/02/2027')).toBe(
      '2027-02-01',
    );

    expect(() => transformValue(field, '2025-02-29')).toThrow();

    expect(() =>
      transformValue({ type: 'dateTime', label: 'At' }, '2027-01-01T12:00'),
    ).toThrow();
  });

  it('converts cents without rounding and accepts only declared decimal and boolean forms', () => {
    const price = contactFields.amount;
    expect(transformValue(price, '20.05')).toBe(2005);

    for (const invalid of [
      '1,234',
      '1.234,56',
      '10%',
      '$12,500',
      '1.234',
      '9007199254740992',
    ])
      expect(() => transformValue(price, invalid)).toThrow();

    expect(transformValue({ type: 'percentage', label: 'Rate' }, '10%')).toBe(
      10,
    );

    expect(
      transformValue({ type: 'number', decimal: ',', label: 'Rate' }, '10,5'),
    ).toBe(10.5);

    expect(
      transformValue({ type: 'boolean', label: 'Paid', yes: ['y'] }, 'y'),
    ).toBe(true);

    expect(() =>
      transformValue({ type: 'boolean', label: 'Paid' }, '1'),
    ).toThrow();
  });
});

const report: ToolsReport = {
  total: 3,
  create: 1,
  update: 0,
  unchanged: 1,
  invalid: 1,
  partial: false,
  ignored: ['id'],
  unmapped: ['other'],
  statuses: { won: 2 },
  failures: [{ row: 3, reasons: { owner: 'unknown_person' } }],
};

const preview = dryRun(report, 'a.csv', 'v1');
const file = new File(['id\n1'], 'a.csv');

const draft: Draft = {
  file,
  mapping: ['name', 'email', 'stage', 'external', 'company'],
  values: {},
  corrections: {},
  decisions: {},
};

it('only retains off-page decisions confirmed for the same choice and nonempty basis', () => {
  const submitted = {
    ...draft,
    decisions: {
      a: 'update',
      b: 'skip',
      c: 'skip',
      d: 'skip',
      e: 'skip',
      f: 'skip',
    },
    decisionBases: { a: '1', b: '2', c: '3', d: '', e: '5', f: '6' },
  };

  const checked: Preview = {
    ...preview,
    checkedDecisions: [
      { id: 'a', choice: 'update', basis: '1' },
      { id: 'b', choice: 'update', basis: '2' },
      { id: 'c', choice: 'skip', basis: 'new' },
      { id: 'd', choice: 'skip', basis: '' },
      { id: 'e', choice: 'skip', basis: '5' },
    ],
    rows: [
      {
        id: 'e',
        file: 'a.csv',
        row: 2,
        values: {},
        action: 'skip',
        match: {
          label: 'Contact',
          basis: '5',
          choices: [{ id: 'skip', label: 'Skip', restricted: true }],
        },
      },
    ],
  };

  expect(reconcileDecisions(submitted, checked)).toEqual({
    decisions: { a: 'update' },
    decisionBases: { a: '1' },
  });

  expect(reconcileDecisions(submitted, preview).decisions).toEqual({});
});

it('groups duplicate, missing relation and invalid rows separately', () => {
  const rows = reviewRows(
    contactFields,
    [
      ['Lee', 'a@b.test', 'new', '001', 'Sora'],
      ['Lee', 'a@b.test', 'new', '002', 'Sora'],
      ['Jo', 'j@b.test', 'new', '003', 'unknown'],
    ],
    draft,
    [],
    false,
  );

  expect(counts(rows)).toMatchObject({
    total: 3,
    created: 1,
    pending: 1,
    rejected: 1,
  });

  expect(rows[2]?.issues?.[0]?.category).toBe('relation');
});

it('rejects atomic errors, drift, negative counts and pending work', () => {
  expect(approvable(preview)).toBe(false);
  const partial: Preview = { ...preview, mode: 'partial' };
  expect(approvable(partial)).toBe(true);
  expect(reconciles({ ...preview.counts, total: 4 })).toBe(false);

  expect(reconciles({ ...preview.counts, updated: -1, created: 2 })).toBe(
    false,
  );

  expect(
    approvable({
      ...partial,
      counts: { ...partial.counts, pending: 1, total: 4 },
    }),
  ).toBe(false);

  const parent = { id: 'a', file, preview: partial, label: 'A' };
  const child = { ...parent, id: 'b', dependsOn: ['a'] };
  expect(migrationReady([child, parent])).toBe(false);
  expect(migrationReady([parent, child])).toBe(true);
});

it('uses fixed Tools POST bodies, hides raw failures and never starts twice', async () => {
  const bodies: Body[] = [];

  const adapter = internalAdapter(
    'a',
    'team',
    'leads',
    {
      async post(_, body) {
        bodies.push(body);
        return { report, runId: '1' };
      },
      async get() {
        return {
          status: 'failed',
          total: 3,
          error: 'secret',
          created: 0,
          updated: 0,
          unchanged: 0,
          failed: 1,
          failures: [],
        };
      },
    },
    100,
  );

  const ctx = { requestId: 'a', signal: new AbortController().signal };
  await adapter.preview(draft, ctx);
  expect((await adapter.start('old', ctx)).ok).toBe(false);
  expect((await adapter.start('a', ctx)).ok).toBe(true);
  expect((await adapter.start('a', ctx)).ok).toBe(false);

  expect(bodies).toEqual(
    [false, true].map((run) => ({ content: 'id\n1', format: 'csv', run })),
  );

  expect(JSON.stringify(await adapter.status!('1', ctx.signal))).not.toContain(
    'secret',
  );

  expect(
    toolsStatus(
      '1',
      {
        status: 'stalled',
        total: 2,
        created: 0,
        updated: 0,
        unchanged: 0,
        failed: 0,
        failures: [],
        error: null,
      },
      'leads',
    ).status,
  ).toBe('stalled');
});

it('retains view and repeated filters and enforces column order, required and disabled states', () => {
  expect(
    exportUrl(
      'a/b',
      'deals',
      'https://demo.test/?view=mine&tag=a&tag=b',
      'json',
    ),
  ).toBe('/api/t/a%2Fb/exports/deals?view=mine&tag=a&tag=b&format=json');

  expect(
    selectColumns(
      [
        { id: 'a', label: 'A', required: true },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C', disabled: true },
      ],
      ['b', 'b', 'c', 'unknown'],
    ),
  ).toEqual(['b', 'a']);
});

it('does not widen an export on a reordered or withdrawn selection', () => {
  const all = { mode: 'all', label: 'All' } as const;
  const selected = { mode: 'ids', ids: ['a', 'b'], label: 'Selected' } as const;

  const view = {
    mode: 'view',
    id: 'leads',
    revision: '1',
    label: 'Leads',
  } as const;

  const matching = {
    mode: 'matching',
    query: 'open',
    except: ['c'],
    label: 'Open',
  } as const;

  expect(
    exportScopeIndex([all, { ...selected, label: 'Current' }], selected),
  ).toBe(1);

  expect(
    exportScopeIndex([all, { ...selected, ids: ['a', 'c'] }], selected),
  ).toBe(-1);

  expect(exportScopeIndex([{ ...selected, mode: 'page' }], selected)).toBe(-1);
  expect(exportScopeIndex([{ ...view, revision: '2' }], view)).toBe(-1);
  expect(exportScopeIndex([{ ...matching, except: [] }], matching)).toBe(-1);
  expect(exportScopeIndex([{ ...matching, count: 4 }], matching)).toBe(0);
});

it('removes obsolete file options and requires confirmation of unavailable values', () => {
  const draft = { name: 'private', style: 'raw' };

  const style = {
    id: 'style',
    label: 'Style',
    initial: 'labels',
    choices: ['labels'],
  };

  expect(exportOptions(undefined, draft)).toEqual({ options: {}, valid: true });

  expect(exportOptions([style], draft)).toEqual({
    options: { style: 'raw' },
    valid: false,
  });

  expect(
    exportOptions(
      [style, { id: 'constructor', label: 'Prefix', initial: 'safe' }],
      {},
    ),
  ).toEqual({ options: { style: 'labels', constructor: 'safe' }, valid: true });
});

it('bounds 10k rows and handles 200 columns in memory', () => {
  const source =
    'ID,Name\n' +
    Array.from({ length: 10000 }, (_, i) => String(i) + ',Lee').join('\n');

  const start = performance.now();
  expect(parseCsv(source).rows.length).toBe(10000);
  const parsed = performance.now();

  const wide = Object.fromEntries(
    Array.from({ length: 200 }, (_, i) => [
      'col' + i,
      { label: 'Column ' + i, type: 'text' as const },
    ]),
  );

  const mapping = suggestColumns(
    Object.keys(wide).map((header) => ({ header })),
    wide,
  );

  expect(checkMapping(mapping, wide).valid).toBe(true);

  console.log(
    '10k parse / 200-column suggestions (ms)',
    parsed - start,
    performance.now() - parsed,
  );
});

it('does not prefetch a charged Internal Tools download', async () => {
  const { internalExport } =
    await import('../../../previews/importer/internal');

  const urls: string[] = [];

  const exp = internalExport(
    'user',
    'team',
    'orders',
    'https://demo.test/?view=mine&stage=won',
    1,
    { left: 1, resetsAt: 'tomorrow' },
    (url) => urls.push(url),
  );

  const run = await exp.request(
    { format: 'json', scope: exp.scopes[0]!, columns: [], options: {} },
    { signal: new AbortController().signal, requestId: 'test' },
  );

  expect(urls).toHaveLength(0);
  expect(run.ok).toBe(true);
  if (run.ok) await exp.download!(run.value.id);

  expect(urls).toEqual([
    '/api/t/team/exports/orders?view=mine&stage=won&format=json',
  ]);
});

it('displays minor units, optional values, and authorized labels consistently', () => {
  const money = {
    type: 'currency',
    label: 'Revenue',
    currency: 'USD',
    digits: 2,
  } as const;

  expect(formatImportValue(money, 2400000, 'en-US')).toBe('$24,000.00');
  expect(formatImportValue(money, 0, 'en-US')).toBe('$0.00');

  expect(
    formatImportValue({ ...money, currency: 'JPY', digits: 0 }, 1234, 'en-US'),
  ).toBe('¥1,234');

  expect(
    formatImportValue({ ...money, currency: 'KWD', digits: 3 }, 1234, 'en-US'),
  ).toContain('1.234');

  expect(formatImportValue(money, null)).toBe('—');

  expect(formatImportValue({ ...money, format: () => 'custom' }, 100)).toBe(
    'custom',
  );

  expect(formatImportValue(fields.name, '0001')).toBe('0001');
  expect(formatImportValue(contactFields.stage, 'won')).toBe('Won');
  expect(formatImportValue(fields.secret, 1000)).toBe('—');
});

it('binds provisional choices to the same reviewed change and separates estimates from approval', () => {
  const data = [['Lee', 'a@b.test', 'new', '001', 'Sora']];
  const target = { id: '001', email: 'a@b.test', name: 'Other', amount: 50 };

  const review = (name: string, next: Draft) =>
    reviewRows(
      contactFields,
      data,
      next,
      [{ ...target, name }],
      false,
      (k) => k,
    );

  const rows = review('Other', draft);
  const plan = { ...preview, rows, counts: counts(rows) };

  const next = {
    ...draft,
    decisions: { '2': 'update' },
    decisionBases: { '2': rows[0]!.match!.basis! },
  };

  expect(estimatedCounts(plan, next.decisions).updated).toBe(1);
  expect(plan.counts.pending).toBe(1);
  expect(approvable(plan)).toBe(false);
  expect(review('Other', next)[0]?.action).toBe('update');
  expect(review('Edited', next)[0]?.action).toBe('review');

  expect(
    review('Other', {
      ...next,
      corrections: { '2': { company: 'Acme, Inc.' } },
    })[0]?.action,
  ).toBe('review');
});
