import { expect, it } from 'vite-plus/test';

import {
  compileFilters,
  defineFilters,
  queryKey,
  validateFilters,
  emptyQuery,
  writeFilters,
  readFilters,
  fromInternal,
  toInternal,
  dayBounds,
  relativeDays,
  compareDecimals,
  validateDefinition,
  validateViewWrite,
  type SavedView,
  type Write,
  modified,
  checkRevision,
  type Condition,
  type Group,
  type Operator,
} from '../src/model';
type Row = {
  title: string;
  price: string;
  open: boolean | null;
  tags: string[];
  day: string;
  stage: string;
};

const fields = defineFilters<Row>([
  { id: 'title', type: 'text', label: 'Company' },
  { id: 'open', type: 'boolean', label: 'Open' },
  { id: 'price', type: 'currency', label: 'Price' },
  {
    id: 'tags',
    type: 'tags',
    label: 'Tags',
    options: ['a', 'b'].map((value) => ({ value, label: value })),
  },
  {
    id: 'stage',
    type: 'select',
    label: 'Stage',
    options: [{ value: 'won', label: 'Won' }],
  },
  { id: 'day', type: 'dateTime', label: 'Start' },
]);

const row = {
  title: '',
  open: false,
  price: '0',
  tags: ['a'],
  day: '2024-03-11T03:59:59Z',
  stage: 'won',
};

const clock = { now: new Date('2024-03-10T10:00Z'), zone: 'America/New_York' };

function rule(
  field: string,
  operator: Operator,
  ...values: string[]
): Condition {
  return { field, operator, values };
}

function query(...rules: Group['rules']) {
  return { ...emptyQuery(), where: { match: 'all' as const, rules } };
}

const a = rule('title', 'empty'),
  b = rule('price', 'gt', '100');

const match = (...rules: Group['rules']) =>
  compileFilters(fields, query(...rules), clock)(row);

it('opts in to instant filters, compares offsets and preserves query recovery', () => {
  const schema = defineFilters<{ start: string | Date }>([
    {
      id: 'start',
      label: 'Started',
      type: 'dateTime',
      operators: [
        'on',
        'afterInstant',
        'beforeInstant',
        'atInstant',
        'betweenInstants',
      ],
    },
  ]);

  const instant = '2027-01-10T14:30:00Z';
  const selected = query(rule('start', 'afterInstant', instant));
  const check = compileFilters(schema, selected, clock);
  expect(check({ start: '2027-01-10T15:30:00+01:00' })).toBe(false);
  expect(check({ start: new Date('2027-01-10T14:30:00.001Z') })).toBe(true);
  expect(check({ start: '2027-01-10T15:30:00' })).toBe(false);

  const at = compileFilters(
    schema,
    query(rule('start', 'atInstant', instant)),
    clock,
  );

  expect(at({ start: '2027-01-10T09:30-05:00' })).toBe(true);

  const span = query(
    rule('start', 'betweenInstants', '2027-01-10T15:30:00+01:00', instant),
  );

  expect(compileFilters(schema, span, clock)({ start: instant })).toBe(true);

  expect(() =>
    validateFilters(
      query(
        rule('start', 'betweenInstants', instant, '2027-01-10T15:00:00+01:00'),
      ),
      schema,
    ),
  ).toThrow('Range');

  for (const v of [
    '2027-01-10',
    '2027-01-10T14:30',
    '2027-02-29T14:30Z',
    '2027-01-10T24:00Z',
    '2027-01-10T12:00:00.0001Z',
  ]) {
    expect(() =>
      validateFilters(query(rule('start', 'beforeInstant', v)), schema),
    ).toThrow('timestamp');
  }

  const saved = validateDefinition(
    { version: 1, includeSearch: false, query: span },
    schema,
    String,
  );

  const options = { prefix: 'incidents' };

  const params = writeFilters(
    new URLSearchParams(),
    schema,
    { query: saved.query },
    options,
  );

  expect(
    readFilters(new URLSearchParams(params.toString()), schema, options).query,
  ).toEqual(span);

  expect(() =>
    readFilters(
      params,
      [{ id: 'start', type: 'dateTime', label: 'Started' }],
      options,
    ),
  ).toThrow('unavailable');

  expect(() => toInternal(span, schema)).toThrow('Internal Tools');
});

it('keeps nested disjunctions and excludes nonmatching rows', () => {
  expect(match({ match: 'any', rules: [a, b] }, rule('open', 'false'))).toBe(
    true,
  );

  expect(match(a, b)).toBe(false);
  expect(match()).toBe(true);
});

it('distinguishes null, false, zero, empty and negative membership', () => {
  expect(match(rule('price', 'eq', '0'), a, rule('open', 'false'))).toBe(true);
  expect(match(rule('price', 'empty'))).toBe(false);

  expect(
    compileFilters(
      fields,
      query(rule('stage', 'notIn', 'won')),
      clock,
    )({ ...row, stage: null as unknown as string }),
  ).toBe(false);

  expect(match(rule('open', 'isNull'))).toBe(false);
});

it('separates scalar and set membership', () => {
  expect(match(rule('tags', 'any', 'a', 'b'), rule('stage', 'in', 'won'))).toBe(
    true,
  );

  expect(match(rule('tags', 'all', 'a', 'b'))).toBe(false);
  expect(match(rule('tags', 'none', 'b'))).toBe(true);
});

it('compares exact decimals', () => {
  expect(compareDecimals('9007199254740993.01', '9007199254740993.02')).toBe(
    -1,
  );

  expect(compareDecimals('-0.010', '-0.01')).toBe(0);
  expect(match(rule('price', 'between', '0', '0'))).toBe(true);
});

it.each([
  rule('price', 'between', '4', '1'),
  rule('price', 'eq', ''),
  rule('price', 'eq', '1e3'),
  rule('price', 'between', '1'),
  rule('day', 'on', '2023-02-29'),
  rule('open', 'true', 'false'),
  rule('stage', 'eq', 'lost'),
  rule('tags', 'in', 'a'),
  rule('removed', 'empty'),
])('rejects malformed or removed conditions %j', (condition) => {
  expect(() => match(condition)).toThrow();
});

it('checks declaration and backend limits', () => {
  expect(() => defineFilters([...fields, ...fields])).toThrow();

  expect(() =>
    validateFilters(query(a, b), fields, { conditions: 1 }),
  ).toThrow();

  expect(() =>
    validateFilters(query({ match: 'any', rules: [a] }), fields, { depth: 0 }),
  ).toThrow();

  expect(() =>
    validateFilters(query({ match: 'all', rules: [] }), fields),
  ).toThrow();

  expect(() =>
    validateFilters(query(b), [
      { id: 'price', label: 'Price', type: 'number', operators: ['eq'] },
    ]),
  ).toThrow();
});

it('resolves inclusive local days across both DST transitions', () => {
  for (const [day, hours] of [
    ['2024-03-10', 23],
    ['2024-11-03', 25],
  ] as const) {
    const { start, end } = dayBounds({ start: day, end: day }, clock.zone);
    expect(+end - +start).toBe(hours * 3600000);
  }

  expect(match(rule('day', 'during', 'today'))).toBe(true);
  expect(match(rule('day', 'after', '2024-03-10'))).toBe(false);
});

it('respects leap years, quarters and week starts', () => {
  expect(relativeDays('lastMonth', clock).end).toBe('2024-02-29');

  expect(relativeDays('thisWeek', { ...clock, weekStart: 0 }).start).toBe(
    '2024-03-10',
  );

  expect(relativeDays('lastQuarter', clock).end).toBe('2023-12-31');
  expect(relativeDays('next7Days', clock).end).toBe('2024-03-16');
});

it('round trips rich URLs, including punctuation, without changing sibling state', () => {
  for (let i = 1; i <= 64; i++) {
    const q = query(rule('title', 'contains', 'é %=,&'.repeat(i)), {
      match: 'any',
      rules: [b, a],
    });

    const config = { prefix: 'one', reset: ['page'] };

    const out = writeFilters(
      new URLSearchParams('page=3&two.page=4'),
      fields,
      { query: q, view: 'abc' },
      config,
    );

    expect(out.get('two.page')).toBe('4');
    expect(out.has('page')).toBe(false);

    expect(
      readFilters(new URLSearchParams(out.toString()), fields, config),
    ).toEqual({
      query: q,
      view: 'abc',
    });
  }

  expect(() =>
    readFilters(new URLSearchParams('q.query=%'), fields, { prefix: 'q' }),
  ).toThrow();
});

it('refuses lossy legacy conversion and duplicated keys', () => {
  const params = new URLSearchParams(
    'f.stage.in=won&f.day.during=last7Days&f.open.eq=false',
  );

  expect(toInternal(fromInternal(params, fields), fields).toString()).toBe(
    params.toString(),
  );

  expect(() => toInternal(query(b, b), fields)).toThrow();

  expect(() =>
    toInternal(query({ match: 'any', rules: [b] }), fields),
  ).toThrow();

  params.append('f.stage.in', 'won');
  expect(() => fromInternal(params, fields)).toThrow();
});

it('ignores presentation and set order for membership, preserves sort precedence', () => {
  const first = query(a, rule('tags', 'any', 'a', 'b')),
    second = query(rule('tags', 'any', 'b', 'a'), a);

  first.sort = [
    { id: 'price', desc: true },
    { id: 'title', desc: false },
  ];

  second.sort = [...first.sort].reverse();
  expect(queryKey(first, true)).toEqual(queryKey(second, true));
  expect(queryKey(first)).not.toEqual(queryKey(second));

  const saved = validateDefinition(
    { version: 1, includeSearch: false, query: first },
    fields,
    String,
  );

  expect(modified(saved, { ...first, search: 'hi' }, 'board')).toBe(false);
  expect(modified(saved, second)).toBe(true);

  expect(() =>
    validateDefinition({ ...saved, version: 2 }, fields, String),
  ).toThrow();

  expect(() => checkRevision('2', { revision: '3' })).toThrow();
  expect(() => checkRevision('1')).toThrow();
});

it('keeps calendar days separate from zoned instants across skipped midnight', () => {
  const range = dayBounds(
    { start: '2018-11-04', end: '2018-11-04' },
    'America/Sao_Paulo',
  );

  expect(range.start.toISOString()).toBe('2018-11-04T03:00:00.000Z');
  expect(+range.end - +range.start).toBe(23 * 3600000);

  const day = defineFilters<{ day: string }>([
    { id: 'day', type: 'date', label: 'Date' },
  ]);

  const on = compileFilters(day, query(rule('day', 'on', '2024-03-10')), clock);
  expect(on({ day: '2024-03-10' })).toBe(true);
  expect(on({ day: '2024-03-10T00:00Z' })).toBe(false);

  const today = compileFilters(
    fields,
    query(rule('day', 'during', 'today')),
    clock,
  );

  expect(today({ ...row, day: '2024-03-11T04:00:00Z' })).toBe(false);
});

it('allows application presets and rejects unrecognized tokens', () => {
  const custom = defineFilters<Row>([
    {
      id: 'day',
      type: 'dateTime',
      label: 'Start',
      presets: {
        period: {
          label: 'Billing period',
          range: (today) => ({ start: '2024-03-01', end: today }),
        },
      },
    },
  ]);

  const q = query(rule('day', 'during', 'period'));
  expect(compileFilters(custom, q, clock)(row)).toBe(true);
  expect(() => compileFilters(fields, q, clock)).toThrow();
  expect(() => toInternal(q, custom)).toThrow();
});

it('refuses missing search logic, invalid sort and client-only state', () => {
  expect(() =>
    compileFilters(fields, { ...query(a), search: 'test' }, clock),
  ).toThrow();

  const sorted = { ...query(a), sort: [{ id: 'title', desc: false }] };

  expect(() =>
    validateFilters(sorted, fields, { sortKeys: ['day'] }),
  ).toThrow();

  expect(() =>
    validateFilters(
      { ...sorted, sort: [...sorted.sort, ...sorted.sort] },
      fields,
    ),
  ).toThrow();

  expect(() =>
    validateFilters({ ...sorted, selection: ['x'] }, fields),
  ).toThrow();

  expect(() =>
    validateDefinition(
      { version: 1, query: { ...sorted, search: 'x' }, includeSearch: false },
      fields,
      String,
    ),
  ).toThrow();
});

it('treats layout key ordering as irrelevant and array ordering as meaningful', () => {
  const saved = {
    version: 1 as const,
    includeSearch: true,
    query: query(),
    presentation: { columns: ['stage', 'title'], board: true },
  };

  expect(
    modified(saved, query(), { board: true, columns: ['stage', 'title'] }),
  ).toBe(false);

  expect(
    modified(saved, query(), { board: true, columns: ['title', 'stage'] }),
  ).toBe(true);

  expect(modified(saved, { ...query(), search: 'x' }, saved.presentation)).toBe(
    true,
  );
});

it('keeps default view limits and lets applications validate names per scope', () => {
  const definition = {
    version: 1,
    includeSearch: false,
    query: emptyQuery(),
  } as const;

  const personal: SavedView<never> = {
    id: 'a',
    name: 'Follow up',
    revision: '1',
    definition,
    actions: [],
    visibility: 'personal',
  };

  const team: Write<never> = {
    action: 'create',
    name: 'follow UP',
    definition,
    visibility: 'team',
  };

  expect(validateViewWrite(team, [personal])).toMatch(/already/);

  expect(
    validateViewWrite(
      team,
      [personal].filter((v) => v.visibility === team.visibility),
    ),
  ).toBeUndefined();

  expect(validateViewWrite({ ...team, name: 'New' }, [personal], 1)).toMatch(
    /limit/,
  );

  expect(
    validateViewWrite(
      { ...team, name: 'New' },
      [{ ...personal, visibility: 'system' }],
      1,
    ),
  ).toBeUndefined();

  expect(
    validateViewWrite(
      { ...team, action: 'rename', source: personal },
      [personal],
      1,
    ),
  ).toBeUndefined();

  expect(
    validateViewWrite({ ...team, action: 'duplicate', source: personal }, [
      personal,
    ]),
  ).toMatch(/already/);

  expect(validateViewWrite({ ...team, name: ' '.repeat(2) }, [])).toMatch(
    /name/,
  );

  expect(validateViewWrite({ ...team, name: 'a'.repeat(81) }, [])).toMatch(
    /80/,
  );
});
