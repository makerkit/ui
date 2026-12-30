import { afterEach, expect, it, vi } from 'vite-plus/test';

import {
  createSearch,
  normalize,
  toggle,
  unique,
  type SearchRequest,
  type SearchPage,
  type Results,
} from '../src/model';
afterEach(() => vi.useRealTimers());

it('normalizes whitespace, retains distinct IDs and refreshes repeated records', () => {
  expect(normalize(' A   Lin ')).toBe('A Lin');

  expect(
    unique(
      [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'A' },
        { id: 'a', name: 'B' },
      ],
      (r) => r.id,
    ),
  ).toEqual([
    { id: 'a', name: 'B' },
    { id: 'b', name: 'A' },
  ]);
});

it('enforces limits and locks without editing the controlled input', () => {
  const ids = ['a', 'b'];
  expect(toggle(ids, 'a', { locked: ['a'], min: 0, max: 3 })).toBe(ids);
  expect(toggle(ids, 'b', { locked: [], min: 2, max: 3 })).toBe(ids);
  expect(toggle(ids, 'c', { locked: [], min: 0, max: 2 })).toBe(ids);
  expect(toggle(ids, 'b', { locked: [], min: 0, max: 3 })).toEqual(['a']);

  expect(toggle(ids, 'c', { locked: [], min: 0, max: 3 })).toEqual([
    'a',
    'b',
    'c',
  ]);
});

function defer() {
  let resolve!: (value: SearchPage<string>) => void;
  let reject!: (error: Error) => void;

  const promise = new Promise<SearchPage<string>>((yes, no) => {
    resolve = yes;
    reject = no;
  });

  return { resolve, reject, promise };
}

function setup() {
  vi.useFakeTimers();
  const requests: (SearchRequest & ReturnType<typeof defer>)[] = [];
  const states: Results<string>[] = [];

  const engine = createSearch<string>(
    (request) => {
      const deferred = defer();
      requests.push({ ...request, ...deferred });
      return deferred.promise;
    },
    (s) => s,
    (state) => states.push(state),
  );

  return { engine, states, requests };
}

it('debounces, cancels and ignores obsolete success and rejection even when transport ignores cancellation', async () => {
  const { requests, states, engine } = setup();
  engine.search('a', 50);
  engine.search('ab', 50);
  await vi.advanceTimersByTimeAsync(49);
  expect(requests).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(1);
  engine.search('abc', 0);
  await vi.runAllTimersAsync();
  expect(requests[0]!.signal.aborted).toBe(true);
  engine.search('abcd', 0);
  await vi.runAllTimersAsync();
  requests[2]!.resolve({ options: ['new'] });
  requests[1]!.reject(Error());
  requests[0]!.resolve({ options: ['old'] });
  await vi.runAllTimersAsync();
  expect(states.at(-1)?.items).toEqual(['new']);
  engine.cancel();
  expect(requests[2]!.signal.aborted).toBe(true);
});

it('retries cursor pages once and resets pagination for a new search', async () => {
  const { requests, states, engine } = setup();
  engine.search('first', 0);
  await vi.runAllTimersAsync();
  requests[0]!.resolve({ options: ['a'], nextCursor: 'next' });
  await vi.runAllTimersAsync();
  engine.loadMore();
  engine.loadMore();
  await vi.runAllTimersAsync();
  requests[1]!.reject(Error());
  await vi.runAllTimersAsync();
  expect(states.at(-1)).toMatchObject({ status: 'failed', items: ['a'] });
  engine.retry();
  await vi.runAllTimersAsync();

  expect(requests[2]).toMatchObject({
    page: 2,
    cursor: 'next',
    search: 'first',
  });

  requests[2]!.resolve({ options: ['a', 'b'] });
  await vi.runAllTimersAsync();
  expect(states.at(-1)?.items).toEqual(['a', 'b']);
  engine.search('second', 0);
  await vi.runAllTimersAsync();
  expect(requests[3]).toMatchObject({ page: 1, search: 'second' });
  expect(requests[3]?.cursor).toBeUndefined();
});
