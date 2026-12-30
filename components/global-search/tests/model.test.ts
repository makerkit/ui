import { afterEach, expect, it, vi } from 'vite-plus/test';

import {
  normalizeQuery,
  localResults,
  uniqueMatches,
  requestResults,
} from '../src/model';

afterEach(() => vi.useRealTimers());

it('ranks complete local lists by exact, prefix, substring and metadata', () => {
  const hits = [
    {
      id: '1',
      title: 'Ada',
      description: 'Works at Northstar',
      keywords: ['Chicago'],
    },
    { id: '2', title: 'Team Northstar' },
    { id: '3', title: 'Northstar West' },
    { id: '4', title: 'Northstar' },
  ];

  expect(localResults(hits, ' NORTHSTAR ').map((hit) => hit.id)).toEqual([
    '4',
    '3',
    '2',
    '1',
  ]);

  expect(localResults(hits, 'chicago   ada')).toEqual([hits[0]]);
  expect(normalizeQuery('  A   Lin  ')).toBe('A Lin');
  expect(localResults(hits, '')).toBe(hits);
});

it('scopes IDs to their source, preserves ordering and applies limits after deduplication', () => {
  const item = { id: '1', title: 'Kay' };
  const person = { sourceId: 'people', item };
  const account = { sourceId: 'accounts', item };

  expect(
    uniqueMatches([person, person, account, { sourceId: 'tasks', item }], 2),
  ).toEqual([person, account]);
});

it('aborts queued and running requests, ignoring stale loaders even when they finish', async () => {
  vi.useFakeTimers();
  const publish = vi.fn();
  const load = vi.fn(async () => []);
  const cancel = requestResults(load, 'ada', 3, 120, publish);
  cancel();
  await vi.advanceTimersByTimeAsync(120);
  expect(load).not.toHaveBeenCalled();
  let release!: () => void;

  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });

  const started = vi.fn();

  const stop = requestResults(
    async (request) => {
      started(request);
      await pending;
      return [{ id: 'old', title: 'Stale' }];
    },
    'old',
    5,
    0,
    publish,
  );

  await vi.advanceTimersByTimeAsync(0);
  stop();
  expect(started.mock.calls[0]![0].signal.aborted).toBe(true);

  requestResults(
    async () => [{ id: 'new', title: 'Current' }],
    'new',
    5,
    0,
    publish,
  );

  await vi.advanceTimersByTimeAsync(0);
  release();
  await vi.runAllTimersAsync();
  expect(publish).toHaveBeenCalledTimes(1);

  expect(publish).toHaveBeenCalledWith({
    status: 'ready',
    items: [{ id: 'new', title: 'Current' }],
  });
});

it('reports a failed source without exposing internal errors', async () => {
  vi.useFakeTimers();
  const publish = vi.fn();

  requestResults(
    async () => {
      throw new Error('Private details');
    },
    'example',
    6,
    0,
    publish,
  );

  await vi.runAllTimersAsync();
  expect(publish).toHaveBeenCalledWith({ status: 'error' });
});
