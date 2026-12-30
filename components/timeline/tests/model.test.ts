import { expect, it } from 'vite-plus/test';

import {
  activityClock,
  activityState,
  groupActivities,
  groupReplies,
  mergeActivities,
  reconcileActivity,
  type Identity,
} from '../src/model';

it('uses adjacent groups and preserves authoritative ties and page order', () => {
  const first = Object.freeze([
    { id: 'z', at: 100 },
    { id: 'a', at: 100 },
  ]);

  const result = mergeActivities(first, [
    { id: 'a', at: 100 },
    { id: 'f', at: 99 },
  ]);

  expect(result.map((r) => r.id)).toEqual(['z', 'a', 'f']);
  expect(first).toHaveLength(2);
  const clock = activityClock();
  expect(groupActivities(result, (r) => clock.group(r.at))).toHaveLength(1);

  expect(
    groupActivities(['a', 'b', 'a'], (key) => ({ key, label: key })),
  ).toHaveLength(3);
});

it('uses the requested civil day across midnight, leap month and DST', () => {
  const east = activityClock({
    timeZone: 'America/New_York',
    now: '2026-03-09T04:10Z',
  });

  expect(east.group('2026-03-08T05:05Z').label).toBe('yesterday');
  expect(east.group('2026-03-09T03:59Z').key).toBe('2026-03-08');
  expect(east.group('2026-03-09T04:00Z').label).toBe('today');
  expect(east.group('2024-03-01T00:01Z', 'month').key).toBe('2024-02');

  const fall = activityClock({
    timeZone: 'America/New_York',
    now: '2026-11-02T05:03Z',
  });

  expect(fall.group('2026-11-01T04:02Z').label).toBe('yesterday');
  expect(fall.format('2026-11-02T05:02Z').text).toBe('1 minute ago');

  expect(activityClock({ locale: 'fr-FR' }).group(0).label).toContain(
    'janvier',
  );
});

const scope = 'tenant:record:user:v1';
const accepted = { id: 'db', requestId: 'r', revision: 2 };

const begin = {
  type: 'begin',
  scope,
  item: { id: 'tmp' },
  requestId: 'r',
} as const;

const sending = reconcileActivity<Identity>(activityState(scope), begin);

it('places oldest-first confirmations at the live edge in either arrival order', () => {
  const first = [{ id: 'a' }, { id: 'b' }];

  const pending = reconcileActivity(
    activityState<Identity>(scope, first),
    begin,
  );

  const item = { id: 'c', revision: 2 };

  const confirm = {
    scope,
    type: 'confirm',
    requestId: 'r',
    item: { ...item, revision: 1 },
    edge: 'end',
  } as const;

  const live = { scope, type: 'live', items: [item], edge: 'end' } as const;

  for (const [one, two] of [
    [confirm, live],
    [live, confirm],
  ] as const) {
    const final = reconcileActivity(reconcileActivity(pending, one), two);
    expect(final.items).toEqual([...first, item]);
    expect(final.pending).toHaveLength(0);

    const removed = reconcileActivity(final, {
      type: 'remove',
      scope,
      id: item.id,
    });

    expect(reconcileActivity(removed, confirm).items).toEqual(first);
  }

  expect(reconcileActivity(pending, { ...confirm, scope: 'previous' })).toBe(
    pending,
  );

  expect(
    reconcileActivity(pending, { scope, type: 'confirm', requestId: 'r', item })
      .items,
  ).toEqual([item, ...first]);
});

it('reconciles a subscription before the response, ignoring older edits and duplicates', () => {
  const early = reconcileActivity(sending, {
    type: 'live',
    scope,
    items: [accepted, accepted],
  });

  expect(early.pending).toHaveLength(0);

  const final = reconcileActivity(early, {
    type: 'confirm',
    scope,
    requestId: 'r',
    item: { ...accepted, revision: 1 },
  });

  expect(final.items).toEqual([accepted]);
  expect(reconcileActivity(final, begin)).toBe(final);

  expect(
    reconcileActivity(final, { type: 'failed', scope, requestId: 'r' }).pending,
  ).toEqual([]);
});

it('never recreates a delivered draft when the server omits the request ID', () => {
  const item = { id: accepted.id, revision: 3 };
  const confirm = { type: 'confirm', scope, requestId: 'r', item } as const;

  const live = reconcileActivity(sending, {
    type: 'live',
    scope,
    items: [accepted],
  });

  for (const delivered of [
    reconcileActivity(sending, confirm),
    reconcileActivity(live, { type: 'live', scope, items: [item] }),
  ]) {
    expect(delivered.items).toEqual([item]);
    expect(delivered.pending).toEqual([]);
    expect(reconcileActivity(delivered, begin)).toBe(delivered);

    const removed = reconcileActivity(delivered, {
      type: 'remove',
      scope,
      id: item.id,
    });

    expect(reconcileActivity(removed, begin)).toBe(removed);
    expect(reconcileActivity(removed, confirm).items).toEqual([]);
  }

  expect(
    reconcileActivity(activityState<Identity>(scope), begin).pending,
  ).toHaveLength(1);
});

it('rejects stale cursors and scope changes and accepts empty responses', () => {
  const next = reconcileActivity(sending, {
    type: 'load',
    scope,
    token: 'new',
  });

  const page = {
    type: 'page',
    scope,
    token: 'new',
    items: [accepted],
  } as const;

  expect(reconcileActivity(next, { ...page, token: 'old' })).toBe(next);
  expect(reconcileActivity(next, { ...page, scope: 'other' })).toBe(next);
  expect(reconcileActivity(next, { ...page, items: [] }).page).toBeUndefined();
  expect(reconcileActivity(next, page).pending).toEqual([]);
  const changed = activityState<Identity>('tenant:record:user:v2');

  expect(
    reconcileActivity(changed, {
      scope,
      type: 'confirm',
      item: accepted,
      requestId: 'r',
    }),
  ).toBe(changed);
});

it('retains failure and refuses uncertain retries until explicitly reconciled', () => {
  const failed = reconcileActivity(sending, {
    type: 'failed',
    scope,
    requestId: 'r',
  });

  expect(failed.pending[0]?.status).toBe('failed');
  expect(reconcileActivity(failed, begin)).toEqual(sending);

  expect(
    reconcileActivity(failed, { type: 'cancel', scope, requestId: 'r' })
      .pending,
  ).toEqual([]);

  const uncertain = reconcileActivity(sending, {
    type: 'unknown',
    scope,
    requestId: 'r',
  });

  expect(reconcileActivity(uncertain, begin)).toBe(uncertain);

  const unrelated = reconcileActivity(uncertain, {
    type: 'live',
    scope,
    items: [{ id: 'other' }],
  });

  expect(unrelated.pending[0]?.status).toBe('unknown');

  expect(
    reconcileActivity(unrelated, { type: 'live', scope, items: [accepted] })
      .pending,
  ).toEqual([]);
});

it('keeps existing positions, prepends live rows in order and prevents resurrection', () => {
  const old = activityState<Identity>(scope, [{ id: '1' }, { id: '2' }]);

  const next = reconcileActivity(old, {
    type: 'live',
    scope,
    items: [{ id: '3' }, { id: '4' }, { id: '2', revision: 2 }],
  });

  expect(next.items.map((item) => item.id)).toEqual(['3', '4', '1', '2']);
  const deleted = reconcileActivity(next, { type: 'remove', scope, id: '2' });

  expect(
    reconcileActivity(deleted, { type: 'live', scope, items: old.items }).items,
  ).toEqual(deleted.items);
});

it('flattens nested replies, coalesces overlapping pages and preserves unavailable parents', () => {
  const child = { id: 'c', parentId: 'r' };

  const rows = groupReplies([
    child,
    { id: 'n', parentId: 'c' },
    { id: 'r', deleted: true },
    child,
    { id: 'missing', parentId: 'gone' },
  ]);

  expect(rows[0]?.replies.map((r) => r.id)).toEqual(['c', 'n']);
  expect(rows[0]?.root).toMatchObject({ deleted: true });
  expect(rows[1]?.root).toBeUndefined();
  expect(rows[1]?.replies).toHaveLength(1);
});
