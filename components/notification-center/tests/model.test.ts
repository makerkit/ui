import { it, expect } from 'vite-plus/test';

import {
  appendPage,
  mergeNotices,
  reconcileInbox,
  notificationClock,
  badgeText,
  preferenceValue,
  changePreference,
  reviewPreferences,
  type PreferenceTopic,
  type Notice,
  type Snapshot,
} from '@kit/notification-center/model';
const row: Notice = {
  id: 'a',
  topic: 'contact',
  title: 'New enquiry',
  body: 'Open the review queue.',
  createdAt: '2026-03-09T06:55:00Z',
  readAt: null,
};

const base: Snapshot<Notice> = {
  scopeKey: 'north/mei/1',
  revision: 4,
  items: [row],
  unread: 243,
  nextCursor: 'x/=?',
};

const request = { ...base, cursor: 'x/=?' };

it('preserves authoritative counts and compensates for overlapping pages by identity', () => {
  const read = { ...row, readAt: row.createdAt };

  const next = appendPage({ ...base, items: [read] }, request, {
    items: [row, { ...row, id: 'b' }, row],
    nextCursor: null,
  });

  expect(next.items).toEqual([read, { ...row, id: 'b' }]);
  expect(next.unread).toBe(243);
  expect(appendPage(next, request, base)).toBe(next);

  expect(
    mergeNotices([{ id: '__proto__' }], [{ id: '__proto__' }]),
  ).toHaveLength(1);

  expect(() => mergeNotices([{ id: '' }])).toThrow();
});

it('rejects repeated cursors, stale snapshots, stale continuation and crossing scopes', () => {
  expect(() => appendPage(base, request, base)).toThrow();

  for (const incoming of [
    { ...base, revision: 3 },
    { ...base, revision: 8, scopeKey: 'north/mei/2' },
    { ...base, revision: 9, scopeKey: 'south/mei/1' },
  ]) {
    expect(appendPage(incoming, request, base)).toBe(incoming);
    expect(reconcileInbox(base, incoming)).toBe(base);
  }

  const deleted = { ...base, revision: 5, items: [], unread: 0 };
  expect(reconcileInbox(base, deleted)).toBe(deleted);
});

it('separates zero, unavailable, loading and a visually capped count', () => {
  expect(badgeText(null).label).toMatch(/unavailable/);
  expect(badgeText('loading').label).toMatch(/Loading/);
  expect(badgeText(0)).toEqual({ value: '0', label: '0 unread' });
  expect(badgeText(103)).toEqual({ value: '99+', label: '103 unread' });
  expect(badgeText(15, 9).value).toBe('9+');

  expect(badgeText(4, 9, (_, n) => String(n) + ' sin leer').label).toBe(
    '4 sin leer',
  );
});

it('groups by civil date across daylight saving and localizes exact and relative time', () => {
  const clock = notificationClock({
    now: '2026-03-09T07:05Z',
    timeZone: 'America/Los_Angeles',
    locale: 'fr-FR',
  });

  expect(clock.group(row.createdAt)).toBe('Yesterday');
  expect(clock.group('2026-03-09T07:04Z')).toBe('Today');
  expect(clock.group('2026-03-08T07:59Z')).toBe('Earlier');
  expect(clock.format(row.createdAt).text).toContain('10');
  expect(clock.format(row.createdAt).label).toContain('mars');

  expect(
    notificationClock({ now: '2026-03-13T10:00Z' }).group(row.createdAt),
  ).toBe('Earlier this week');
});

const topic: PreferenceTopic = {
  id: 'lead',
  label: 'Leads',
  defaults: { inbox: true, email: true },
  preferences: null,
};

it('inherits until explicitly overridden and emits only changed cells', () => {
  expect(preferenceValue(topic, 'inbox')).toBe(true);
  const edits = changePreference(topic, 'email', false, []);

  expect(edits).toEqual([
    { topic: 'lead', channel: 'email', before: true, enabled: false },
  ]);

  expect(changePreference(topic, 'email', true, edits)).toEqual([]);

  expect(
    reviewPreferences(
      [{ ...topic, preferences: { inbox: false, email: true } }],
      edits,
    ),
  ).toEqual(edits);

  expect(
    reviewPreferences(
      [{ ...topic, preferences: { inbox: true, email: false } }],
      edits,
    ),
  ).toEqual([]);
});

it('blocks missing or mandatory channels and changed access with drafts in flight', () => {
  const locked = { ...topic, locked: { email: 'Required' } };
  expect(changePreference(locked, 'email', false, [])).toEqual([]);
  expect(changePreference(topic, 'push', true, [])).toEqual([]);
  const edits = changePreference(topic, 'email', false, []);
  expect(reviewPreferences([locked], edits)).toBeNull();
  expect(reviewPreferences([], edits)).toBeNull();
});

it('requires the current channel grant even when the stored override survives', () => {
  const edits = changePreference(topic, 'email', false, []);
  expect(reviewPreferences([topic], edits, [{ id: 'inbox' }])).toBeNull();
  expect(reviewPreferences([topic], edits, [{ id: 'email' }])).toEqual(edits);
  expect(preferenceValue(topic, 'constructor')).toBeUndefined();
  const app = { ...topic, defaults: { ['__proto__']: true }, locked: {} };
  expect(changePreference(app, '__proto__', false, [])).toHaveLength(1);
});

it('keeps malformed timestamps from breaking valid rows', () => {
  const clock = notificationClock({ now: row.createdAt });
  expect(clock.group('invalid')).toBe('Date unavailable');
  expect(clock.format('invalid').text).toBe('Time unavailable');
  expect(clock.format(row.createdAt).text).toBe('now');
});
