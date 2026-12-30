import { it, expect } from 'vite-plus/test';

import { offsets } from '../src/layout';
import { normalizeView } from '../src/preferences';
import {
  selectionReducer,
  NOTHING_SELECTED,
  pageState,
  toBulkSelection,
  selectedCount,
} from '../src/selection';
import { formatValue } from '../src/value-format';
import { createTableViewStore } from '../src/view-store';
const columns = [
  { id: 'a', enableHiding: false },
  { id: 'b', maxSize: 410, enablePinning: false },
  { id: 'c' },
];

const defaults = normalizeView(columns, {});

it('normalizes renamed, forbidden, duplicate and invalid entries', () => {
  expect(
    normalizeView(columns, {
      columnOrder: ['b', 'b', 'retired'],
      columnVisibility: { a: false, b: false },
      columnPinning: { left: ['b', 'a'], right: ['c', 'a'] },
      columnSizing: { a: -10, b: 1000, c: '5' },
      density: 'invalid',
      search: 'secret',
    }),
  ).toEqual({
    ...defaults,
    columnOrder: ['b', 'a', 'c'],
    columnVisibility: { b: false },
    columnSizing: { a: 80, b: 410 },
    columnPinning: { left: ['a'], right: ['c'] },
  });
});

it('keeps at least one column', () =>
  expect(
    normalizeView([{ id: 'x' }], { columnVisibility: { x: false } })
      .columnVisibility,
  ).toEqual({}));

it('measures selection and both edges and suspends pins', () => {
  expect(
    offsets([42, 105, 77, 60, 89], 2, { right: 2, viewport: 500 }),
  ).toEqual([0, 42, undefined, 89, 0]);

  expect(
    offsets([42, 105, 77, 60, 89], 2, { right: 2, viewport: 400 }),
  ).toEqual([]);
});

it.each(['{', 'null', '{"version":0,"view":{"density":"compact"}}'])(
  'ignores corrupt or obsolete %s',
  (raw) => {
    const store = createTableViewStore({
      key: 'demo',
      defaults,
      storage: {
        getItem: () => raw,
        setItem: () => {
          throw Error('blocked');
        },
      },
    });

    expect(store.getServerSnapshot()).toBe(defaults);
    expect(store.getSnapshot()).toBe(defaults);
    const next = normalizeView(columns, { density: 'compact' });
    store.set(next);
    expect(store.getSnapshot()).toBe(next);
  },
);

it('round trips presentation only', () => {
  const values = new Map<string, string>();

  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, v: string) => {
      values.set(key, v);
    },
  };

  const store = createTableViewStore({ key: 'actor:list', defaults, storage });

  store.set(
    normalizeView(columns, { density: 'comfortable', selection: 'secret' }),
  );

  expect([...values.values()].join()).not.toContain('secret');

  expect(
    createTableViewStore({
      key: 'actor:list',
      defaults,
      storage,
    }).getSnapshot(),
  ).toMatchObject({ density: 'comfortable' });

  expect(
    createTableViewStore({ key: 'other', defaults, storage }).getSnapshot(),
  ).toBe(defaults);
});

it('toggles pages independently', () => {
  const first = selectionReducer(NOTHING_SELECTED, { type: 'toggle', id: 'a' });
  const action = { type: 'togglePage', pageIds: ['b', 'c'] } as const;
  const both = selectionReducer(first, action);
  expect(pageState(both, ['a', 'z'])).toBe('some');
  expect(selectionReducer(both, action)).toEqual(first);
});

it('serializes all matching with only exclusions', () => {
  const matching = selectionReducer(NOTHING_SELECTED, {
    type: 'selectMatching',
  });

  const page = { type: 'togglePage', pageIds: ['a', 'b'] } as const;
  const next = selectionReducer(matching, page);

  expect(toBulkSelection(next)).toEqual({
    mode: 'matching',
    except: ['a', 'b'],
  });

  expect(selectedCount(next, 12450)).toBe(12448);
  expect(selectionReducer(next, page)).toEqual(matching);
  expect(selectionReducer(next, { type: 'clear' })).toBe(NOTHING_SELECTED);
});

it('preserves decimal precision, minor units and invalid values', () => {
  const format = { type: 'currency', currency: 'USD' } as const;

  expect(formatValue({ format, value: '9007199254740993.13' })).toBe(
    '$9,007,199,254,740,993.13',
  );

  expect(
    formatValue({ format: { ...format, minorDigits: 2 }, value: '-5' }),
  ).toBe('-$0.05');

  expect(formatValue({ format, value: '123X' })).toBe('123X');
  expect(formatValue({ format, value: null })).toBeNull();
});

it('keeps calendar days and converts instants', () => {
  const format = {
    type: 'date',
    zone: 'America/Los_Angeles',
    time: false,
  } as const;

  expect(formatValue({ format, value: '2024-02-29' })).toBe('Feb 29, 2024');

  expect(formatValue({ format, value: '2024-02-29T01:00' })).toBe(
    'Feb 28, 2024',
  );

  expect(formatValue({ format, value: '2025-02-29' })).toBe('2025-02-29');
});
