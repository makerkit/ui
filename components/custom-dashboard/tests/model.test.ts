import { expect, it } from 'vite-plus/test';

import {
  addWidget,
  isDashboard,
  placeWidget,
  reflow,
  type DashboardWidget,
} from '../src/model';

const sales: DashboardWidget = {
  id: 'a',
  type: 'sales',
  title: 'Revenue',
  x: 0,
  y: 0,
  w: 6,
  h: 2,
  settings: {},
};

const leads = { ...sales, id: 'b', x: 6 };
const rules = [{ type: 'sales', min: { w: 4, h: 2 } }];

it('rejects unapproved data, broken geometry and duplicate instances', () => {
  expect(isDashboard([sales, leads], rules)).toBe(true);

  for (const patch of [
    { id: 'a' },
    { type: 'unknown' },
    { settings: { query: 'raw' } },
    { x: 1 },
    { w: 7 },
    { w: 3 },
    { h: 1.5 },
    { y: -1 },
    { title: '' },
    { data: 123 },
  ]) {
    expect(isDashboard([sales, { ...leads, ...patch }], rules)).toBe(false);
  }

  expect(
    isDashboard(
      [{ ...sales, settings: { period: 'week' } }],
      [{ type: 'sales', validate: (s) => s.period === 'week' }],
    ),
  ).toBe(true);
});

it('compacts cascading collisions without losing settings or mutating the original', () => {
  const original = [sales, leads, { ...sales, id: 'c', w: 12, y: 2 }];
  const resized = placeWidget(original, { ...sales, w: 8, h: 3 });
  expect(isDashboard(resized, rules)).toBe(true);
  expect(resized.map((w) => w.y)).toEqual([0, 3, 5]);
  expect(reflow(resized.slice(1)).map((w) => w.y)).toEqual([0, 2]);
  expect(original.map((w) => w.y)).toEqual([0, 0, 2]);
  expect(original[0]?.w).toBe(6);
});

it('fills gaps and preserves IDs when moving across an occupied column', () => {
  const widgets = addWidget([leads], sales);
  expect(widgets).toEqual([sales, leads]);
  const moved = placeWidget(widgets, { ...sales, x: 6 });
  expect(isDashboard(moved, rules)).toBe(true);
  expect(moved.every((w) => w.x === 6)).toBe(true);
  expect(moved.map((w) => w.id).sort()).toEqual(['a', 'b']);
});

it('ignores a placement for a removed widget', () => {
  expect(placeWidget([leads], sales)).toEqual([leads]);
});

it('ignores layout updates for a widget that no longer exists', () => {
  expect(placeWidget([leads], sales)).toEqual([leads]);
  expect(placeWidget([], sales)).toEqual([]);
});
