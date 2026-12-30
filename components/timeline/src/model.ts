export type Timestamp = string | number | Date;

export type Actor =
  | { kind: 'former' | 'unknown' }
  | { kind: 'external'; name: string; verified: boolean }
  | {
      kind: 'person' | 'service' | 'automation' | 'system';
      name: string;
      image?: string;
    };

export interface Identity {
  id: string;
  revision?: number;
  requestId?: string;
}

export type Activity = Identity & {
  createdAt: Timestamp;
  actor?: Actor;
  subject?: string;
} & (
    | {
        kind: 'created' | 'archived' | 'restored' | 'deleted' | 'self-assigned';
      }
    | { kind: 'comment'; body: string; editedAt?: Timestamp }
    | { kind: 'updated'; fields?: ReadonlyArray<string> }
    | {
        kind: 'assigned' | 'reassigned' | 'unassigned' | 'status' | 'imported';
        from?: string;
        to?: string;
      }
    | {
        kind: 'linked' | 'unlinked' | 'attachment-added' | 'attachment-removed';
        target?: string;
      }
    | {
        kind: 'approval';
        decision: 'requested' | 'approved' | 'rejected' | 'reassigned';
      }
    | { kind: 'custom'; description: string }
  );

export interface Calendar {
  locale?: string;
  timeZone?: string;
  /** A shared SSR/client instant. Omit for absolute dates. */
  now?: Timestamp;
}

export function activityClock({
  locale = 'en-US',
  timeZone = 'UTC',
  now,
}: Calendar = {}) {
  const local = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    calendar: 'gregory',
  });

  const absolute = new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const day = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'long' });

  const month = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: 'numeric',
    month: 'long',
  });

  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const reference = now === undefined ? undefined : new Date(now).getTime();

  function dateKey(value: Timestamp) {
    const [m, d, y] = local.format(new Date(value)).split('/');
    return y + '-' + m + '-' + d;
  }

  return {
    group(value: Timestamp, unit: 'day' | 'month' = 'day') {
      const date = new Date(value);
      const key = dateKey(date);

      if (unit === 'month') {
        return { key: key.slice(0, -3), label: month.format(date) };
      }

      if (reference !== undefined) {
        // Compare civil dates, even on days lasting 23 or 25 hours.
        const delta =
          (Date.parse(key) - Date.parse(dateKey(reference))) / 86400000;

        if (Math.abs(delta) <= 1) {
          return { key, label: relative.format(delta, 'day') };
        }
      }

      return { key, label: day.format(date) };
    },
    format(value: Timestamp) {
      const date = new Date(value);
      const label = absolute.format(date);

      const seconds =
        reference === undefined
          ? undefined
          : (date.getTime() - reference) / 1000;

      let text = label;

      if (seconds !== undefined && Math.abs(seconds) < 86400) {
        const magnitude = Math.abs(seconds);

        if (magnitude >= 3600) {
          text = relative.format(Math.trunc(seconds / 3600), 'hour');
        } else if (magnitude >= 60) {
          text = relative.format(Math.trunc(seconds / 60), 'minute');
        } else {
          text = relative.format(Math.trunc(seconds), 'second');
        }
      }

      return { iso: date.toISOString(), label, text };
    },
  };
}

export function groupActivities<T, L>(
  items: ReadonlyArray<T>,
  group: (item: T) => { key: string; label: L },
) {
  const groups: Array<{ key: string; label: L; items: Array<T> }> = [];

  for (const item of items) {
    const section = group(item);
    const last = groups.at(-1);

    if (last && last.key === section.key) {
      last.items.push(item);
    } else {
      groups.push({ ...section, items: [item] });
    }
  }

  return groups;
}

export function uniqueActivities<T>(
  items: ReadonlyArray<T>,
  getId: (item: T) => string,
) {
  const seen = new Map<string, T>();

  for (const item of items) {
    seen.set(getId(item), item);
  }

  return [...seen.values()];
}

/** Replies can name another reply. Keep one visual indentation and tolerate missing parents. */
export function groupReplies<T extends Identity & { parentId?: string }>(
  items: ReadonlyArray<T>,
) {
  const byId = new Map(
    mergeActivities<T>([], items).map((row) => [row.id, row]),
  );

  const result = new Map<
    string,
    { id: string; root: T | undefined; replies: Array<T> }
  >();

  for (const item of byId.values()) {
    let id = item.id;
    const visited = new Set<string>();

    while (true) {
      if (visited.has(id)) {
        id = item.id;
        break;
      }

      visited.add(id);
      const parent = byId.get(id)?.parentId;

      if (!parent) {
        break;
      }

      id = parent;
    }

    const group = result.get(id) ?? {
      id,
      root: byId.get(id),
      replies: [] as Array<T>,
    };

    if (id !== item.id) {
      group.replies.push(item);
    }

    result.set(id, group);
  }

  return [...result.values()];
}

/** Incoming rows replace older revisions in place. Only unseen rows move to the requested edge. */
export function mergeActivities<T extends Identity>(
  current: ReadonlyArray<T>,
  incoming: ReadonlyArray<T>,
  edge: 'start' | 'end' = 'end',
) {
  const rows = new Map<string, T>();
  const added = new Set<string>();

  function accept(item: T) {
    const existing = rows.get(item.id);

    if (!existing || (item.revision ?? 0) >= (existing.revision ?? 0)) {
      rows.set(item.id, item);
    }
  }

  for (const row of current) {
    accept(row);
  }

  for (const row of incoming) {
    if (!rows.has(row.id)) {
      added.add(row.id);
    }

    accept(row);
  }

  if (edge === 'end') {
    return [...rows.values()];
  }

  return [
    ...Array.from(added, (id) => rows.get(id)!),
    ...Array.from(rows.values()).filter((item) => !added.has(item.id)),
  ];
}

export type Delivery = 'pending' | 'failed' | 'unknown';
export interface ActivityState<T extends Identity> {
  scope: string;
  items: ReadonlyArray<T>;
  pending: ReadonlyArray<{ requestId: string; item: T; status: Delivery }>;
  deleted: ReadonlySet<string>;
  /** Locally confirmed writes, even if a later snapshot omits its request ID. */
  confirmed?: ReadonlySet<string>;
  page?: string | undefined;
}

export function activityState<T extends Identity>(
  scope: string,
  items: ReadonlyArray<T> = [],
): ActivityState<T> {
  return {
    scope,
    items: mergeActivities<T>([], items),
    pending: [],
    deleted: new Set(),
  };
}

export type ActivityAction<T> = { scope: string } & (
  | { type: 'begin'; requestId: string; item: T }
  | { type: 'failed' | 'unknown' | 'cancel'; requestId: string }
  | { type: 'confirm'; requestId: string; item: T; edge?: 'start' | 'end' }
  | { type: 'load'; token: string }
  | {
      type: 'page';
      token: string;
      items: ReadonlyArray<T>;
      edge?: 'start' | 'end';
    }
  | { type: 'live'; items: ReadonlyArray<T>; edge?: 'start' | 'end' }
  | { type: 'remove'; id: string }
);

/** Recreate state on access changes. Scope must include the navigation generation. */
export function reconcileActivity<T extends Identity>(
  state: ActivityState<T>,
  action: ActivityAction<T>,
): ActivityState<T> {
  if (action.scope !== state.scope) {
    return state;
  }

  switch (action.type) {
    case 'load':
      return { ...state, page: action.token };
    case 'begin': {
      if (
        state.confirmed?.has(action.requestId) ||
        state.items.some((row) => row.requestId === action.requestId)
      ) {
        return state;
      }

      const old = state.pending.find(
        (row) => row.requestId === action.requestId,
      );

      if (old && old.status !== 'failed') {
        return state;
      }

      return {
        ...state,
        pending: [
          ...state.pending.filter((row) => row !== old),
          { requestId: action.requestId, item: action.item, status: 'pending' },
        ],
      };
    }
    case 'cancel':
      return {
        ...state,
        pending: state.pending.filter(
          (row) => row.requestId !== action.requestId,
        ),
      };
    case 'failed':
    case 'unknown': {
      const status = action.type;

      return {
        ...state,
        pending: state.pending.map((row) =>
          row.requestId === action.requestId && row.status === 'pending'
            ? { ...row, status }
            : row,
        ),
      };
    }
    case 'remove':
      return {
        ...state,
        deleted: new Set(state.deleted).add(action.id),
        items: state.items.filter((row) => row.id !== action.id),
      };
    default: {
      if (action.type === 'page' && action.token !== state.page) {
        return state;
      }

      const incoming = action.type === 'confirm' ? [action.item] : action.items;
      const delivered = new Set(incoming.map((row) => row.requestId));

      if (action.type === 'confirm') {
        delivered.add(action.requestId);
      }

      // Track receipts for local attempts only. A canonical row may omit the
      // request, receive a later edit, or be removed before a replay arrives.
      const receipts = state.pending
        .filter((row) => delivered.has(row.requestId))
        .map((row) => row.requestId);

      if (action.type === 'confirm') {
        receipts.push(action.requestId);
      }

      const items = mergeActivities(
        state.items,
        incoming.filter((row) => !state.deleted.has(row.id)),
        action.edge ?? (action.type === 'page' ? 'end' : 'start'),
      );

      return {
        ...state,
        ...(receipts.length && {
          confirmed: new Set([...(state.confirmed ?? []), ...receipts]),
        }),
        items,
        page: action.type === 'page' ? undefined : state.page,
        pending: state.pending.filter((row) => !delivered.has(row.requestId)),
      };
    }
  }
}
