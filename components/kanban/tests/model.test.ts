import { expect, it } from 'vite-plus/test';

import { plan, project, type KanbanProps } from '../src/model';

const board: KanbanProps<string> = {
  columns: [
    { id: 'a', title: 'A', items: ['x', 'y', 'z'], total: 50 },
    { id: 'b', title: 'B', items: ['q'] },
    { id: 'c', title: 'C', items: [] },
  ],
  getId: (value) => value,
  getLabel: (value) => value,
  onMove: async () => 'accepted',
};

it('identifies a gap, including the end of the loaded prefix', () => {
  expect(
    plan(board, 'q', { to: 'a', beforeId: 'z', requestId: 'key' })?.move,
  ).toEqual({
    from: 'b',
    to: 'a',
    beforeId: 'z',
    afterId: 'y',
    requestId: 'key',
    id: 'q',
  });

  expect(
    plan(board, 'q', { to: 'a', beforeId: null, requestId: 'k' })?.move.afterId,
  ).toBe('z');
});

it('moves without changing unrelated references or mutating the page', () => {
  const move = plan(board, 'y', {
    to: 'b',
    beforeId: 'q',
    requestId: '1',
  })!.move;

  const shown = project(board, move);
  expect(shown[0]).toMatchObject({ items: ['x', 'z'], total: 49 });
  expect(shown[1]).toMatchObject({ items: ['y', 'q'], total: 2 });
  expect(shown[2]).toBe(board.columns[2]);
  expect(project(board, null)).toBe(board.columns);
});

it('reorders in place and refuses no-ops, stale anchors and denied moves', () => {
  expect(
    project(
      board,
      plan(board, 'z', { to: 'a', beforeId: 'x', requestId: '2' })!.move,
    )[0],
  ).toMatchObject({
    items: ['z', 'x', 'y'],
    total: 50,
  });

  expect(
    plan(board, 'y', { to: 'a', beforeId: 'z', requestId: '2' }),
  ).toBeUndefined();

  expect(
    plan(board, 'x', { to: 'b', beforeId: 'removed', requestId: '2' }),
  ).toBeUndefined();

  expect(
    plan({ ...board, canMove: () => false }, 'x', {
      to: 'b',
      beforeId: null,
      requestId: '2',
    }),
  ).toBeUndefined();
});

it('drops pending projections after deletion, permission revocation or a changed gap', () => {
  const move = plan(board, 'x', {
    to: 'b',
    beforeId: 'q',
    requestId: '3',
  })!.move;

  for (const columns of [
    board.columns.slice(1),
    board.columns.map((c) =>
      c.id === 'b' ? { ...c, items: ['new', 'q'] } : c,
    ),
    project(board, move),
  ]) {
    expect(project({ ...board, columns }, move)).toBe(columns);
  }

  expect(project({ ...board, canMove: () => false }, move)).toBe(board.columns);
});

it('rolls back over fresh data and preserves concurrent inserts', () => {
  const updated = {
    ...board,
    columns: board.columns.map((c) => ({
      ...c,
      items: [...c.items, 'new-' + c.id],
    })),
  };

  expect(
    project(
      updated,
      plan(board, 'x', { to: 'b', beforeId: 'q', requestId: '1' })!.move,
    )[1]?.items,
  ).toEqual(['x', 'q', 'new-b']);

  expect(project(updated, null)[0]?.items).toEqual(['x', 'y', 'z', 'new-a']);
});

it('checks insertion neighbors across review, partial pages and pending projection', () => {
  const policy: KanbanProps<string> = {
    ...board,
    canPlace: (gap) => gap.beforeId !== 'x',
  };

  expect(
    plan(policy, 'q', { to: 'a', beforeId: 'x', requestId: 'r' }),
  ).toBeUndefined();

  const end = plan(policy, 'q', {
    to: 'a',
    beforeId: null,
    requestId: 'r',
  })!.move;

  expect(end.afterId).toBe('z');

  expect(project(policy, end)[0]).toMatchObject({
    items: ['x', 'y', 'z', 'q'],
    total: 51,
  });

  const changed = { ...policy, canPlace: () => false };

  expect(
    plan(changed, 'q', { to: 'a', beforeId: null, requestId: end.requestId }),
  ).toBeUndefined();

  expect(project(changed, end)).toBe(board.columns);

  const partial = plan(board, 'y', {
    to: 'b',
    beforeId: null,
    requestId: 's',
  })!.move;

  const paged = {
    ...board,
    columns: board.columns.map((col) => ({ ...col, loadMore() {} })),
  };

  expect(project(paged, partial)[1]?.total).toBeUndefined();
  expect(project(board, null)[1]?.items).toEqual(['q']);
});
