/** Structural match for a Stack inbox item. Omit readAt for sources without receipts. */
export interface Notice {
  id: string;
  topic: string;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
}
export type Translate = (label: string, count?: number) => string;
export const english: Translate = (label, n) =>
  label.replace('{count}', String(n));
export type UnreadCount = number | null | 'loading';
export function badgeText(
  count: UnreadCount,
  max = 99,
  t: Translate = english,
) {
  if (count === 'loading') {
    return { value: '…', label: t('Loading unread count') };
  }

  if (count === null || !Number.isSafeInteger(count) || count < 0) {
    return { value: '?', label: t('Unread count unavailable') };
  }

  const cap = Number.isSafeInteger(max) && max > 0 ? max : 99;

  return {
    value: count > cap ? String(cap) + '+' : String(count),
    label: t('{count} unread', count),
  };
}
export interface Page<T> {
  items: ReadonlyArray<T>;
  nextCursor: string | null;
}
/** First occurrence wins. Append older pages after the latest authoritative data. */
export function mergeNotices<T extends { id: string }>(
  ...pages: ReadonlyArray<ReadonlyArray<T>>
): Array<T> {
  const ids = new Set<string>();

  return pages.flatMap((items) =>
    items.filter((item) => {
      if (!item.id) {
        throw Error('Missing notification ID');
      }

      if (ids.has(item.id)) {
        return false;
      }

      ids.add(item.id);
      return true;
    }),
  );
}
export interface Snapshot<T> extends Page<T> {
  scopeKey: string;
  revision: number;
  unread: UnreadCount;
}
export function reconcileInbox<T>(current: Snapshot<T>, incoming: Snapshot<T>) {
  return incoming.scopeKey === current.scopeKey &&
    incoming.revision > current.revision
    ? incoming
    : current;
}
export function appendPage<T extends { id: string }>(
  current: Snapshot<T>,
  request: { scopeKey: string; cursor: string; revision: number },
  page: Page<T>,
): Snapshot<T> {
  if (
    current.scopeKey !== request.scopeKey ||
    current.revision !== request.revision ||
    current.nextCursor !== request.cursor
  ) {
    return current;
  }

  if (page.nextCursor === request.cursor) {
    throw Error('Cursor did not advance');
  }

  return {
    ...current,
    items: mergeNotices(current.items, page.items),
    nextCursor: page.nextCursor,
  };
}
export interface TimeOptions {
  now?: string | number;
  locale?: string;
  timeZone?: string;
  weekStartsOn?: number;
  translate?: Translate;
}
export function notificationClock({
  locale = 'en',
  timeZone = 'UTC',
  now = Date.now(),
  weekStartsOn = 1,
  translate: t = english,
}: TimeOptions = {}) {
  const current = new Date(now);

  const exact = new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'long',
  });

  const relative = new Intl.RelativeTimeFormat(locale, {
    numeric: 'auto',
    style: 'short',
  });

  const civil = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  function day(date: Date) {
    const parts = civil.formatToParts(date);

    const read = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value);

    return Date.UTC(read('year'), read('month') - 1, read('day')) / 86400000;
  }

  const today = day(current);

  const elapsed =
    (new Date(today * 86400000).getUTCDay() - weekStartsOn + 7) % 7;

  function group(iso: string) {
    const date = new Date(iso);

    if (!Number.isFinite(date.getTime())) {
      return t('Date unavailable');
    }

    const diff = today - day(date);

    if (diff === 0) {
      return t('Today');
    }

    if (diff === 1) {
      return t('Yesterday');
    }

    if (diff > 1 && diff <= elapsed) {
      return t('Earlier this week');
    }

    return t('Earlier');
  }

  function format(iso: string) {
    const date = new Date(iso);

    if (!Number.isFinite(date.getTime())) {
      const label = t('Time unavailable');
      return { label, text: label };
    }

    const delta = (date.getTime() - current.getTime()) / 1000;

    const units = [
      ['year', 31536000],
      ['month', 2628000],
      ['week', 604800],
      ['day', 86400],
      ['hour', 3600],
      ['minute', 60],
    ] as const;

    const unit = units.find(([, size]) => Math.abs(delta) >= size);

    return {
      label: exact.format(date),
      text: unit
        ? relative.format(Math.trunc(delta / unit[1]), unit[0])
        : relative.format(0, 'second'),
    };
  }

  return { group, format };
}
export interface PreferenceTopic {
  id: string;
  label: string;
  description?: string;
  category?: string;
  defaults: Readonly<Record<string, boolean>>;
  preferences: Readonly<Record<string, boolean>> | null;
  /** Human-readable reason for a mandatory or unavailable channel. */
  locked?: Readonly<Record<string, string>>;
}
export interface PreferenceChange {
  topic: string;
  channel: string;
  before: boolean;
  enabled: boolean;
}
export function preferenceValue(topic: PreferenceTopic, channel: string) {
  const values = topic.preferences;

  if (values && Object.hasOwn(values, channel)) {
    return values[channel];
  }

  if (Object.hasOwn(topic.defaults, channel)) {
    return topic.defaults[channel];
  }

  return undefined;
}
export function preferenceLock(topic: PreferenceTopic, channel: string) {
  return topic.locked && Object.hasOwn(topic.locked, channel)
    ? topic.locked[channel]
    : undefined;
}
export function changePreference(
  topic: PreferenceTopic,
  channel: string,
  ...[enabled, changes]: [
    enabled: boolean,
    changes: ReadonlyArray<PreferenceChange>,
  ]
) {
  const before = preferenceValue(topic, channel);

  if (
    preferenceLock(topic, channel) !== undefined ||
    typeof before !== 'boolean'
  ) {
    return changes;
  }

  const rest = changes.filter(
    (c) => c.topic !== topic.id || c.channel !== channel,
  );

  return before === enabled
    ? rest
    : [...rest, { topic: topic.id, channel, before, enabled }];
}
/** Rebase changed channels only. An absent topic, revoked grant or conflicting value requires review. */
export function reviewPreferences(
  topics: ReadonlyArray<PreferenceTopic>,
  changes: ReadonlyArray<PreferenceChange>,
  channels?: ReadonlyArray<{ id: string }>,
) {
  const pending: Array<PreferenceChange> = [];

  for (const change of changes) {
    const topic = topics.find((row) => row.id === change.topic);

    if (
      !topic ||
      preferenceLock(topic, change.channel) !== undefined ||
      (channels && !channels.some((channel) => channel.id === change.channel))
    ) {
      return null;
    }

    const value = preferenceValue(topic, change.channel);

    if (value === change.enabled) {
      continue;
    }

    if (value !== change.before) {
      return null;
    }

    pending.push(change);
  }

  return pending;
}
