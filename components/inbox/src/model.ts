export type InboxTranslate = (label: string, count?: number) => string;
export type Scope = {
  tenantId: string;
  actorId: string;
  conversationId: string;
  accessRevision: string | number;
};
export type Mode = 'reply' | 'note' | 'propose';
export function scopeKey(s: Scope) {
  return JSON.stringify([
    s.tenantId,
    s.actorId,
    s.conversationId,
    s.accessRevision,
  ]);
}
export function draftKey(
  s: Scope,
  mode: Mode,
  ...[channel, recipient]: [channel: string, recipient: string]
) {
  return JSON.stringify([scopeKey(s), mode, channel, recipient]);
}
export type Actor = {
  id: string;
  name: string;
  role:
    | 'customer'
    | 'agent'
    | 'assistant'
    | 'autonomous'
    | 'bot'
    | 'system'
    | 'custom';
  label?: string;
  presence?: 'online' | 'away' | 'busy' | 'offline';
};
export type ChannelFeature =
  | 'text'
  | 'rich'
  | 'attachments'
  | 'audio'
  | 'video'
  | 'reactions'
  | 'typing'
  | 'read'
  | 'edit'
  | 'references'
  | 'templates'
  | 'actions'
  | 'receipts'
  | 'initiate'
  | 'mentions'
  | 'subject'
  | 'schedule'
  | 'translate'
  | 'assist';
export type Channel = {
  id: string;
  name: string;
  features: ReadonlyArray<ChannelFeature>;
  maxLength?: number;
  maxBytes?: number;
  accept?: Array<string>;
  unavailable?: string;
};
export type TicketState =
  | 'waiting_for_team'
  | 'waiting_for_customer'
  | 'closed';
export type Ticket = {
  conversationId: string;
  state: TicketState;
  assigneeId: string | null;
  revision: number;
  lastActivityAt: string;
  waitingSince: string | null;
  firstResponseAt: string | null;
  pendingReview: boolean;
  automationPaused: boolean;
};
export type Delivery = {
  status:
    | 'pending'
    | 'queued'
    | 'sent'
    | 'delivered'
    | 'read'
    | 'failed'
    | 'unknown'
    | 'retrying'
    | 'cancelled';
  revision: number;
  attempt?: number;
  retryable?: boolean;
};
export function recovery(d: Delivery) {
  if (d.status === 'unknown') {
    return 'reconcile';
  }

  if (d.status === 'failed' && d.retryable) {
    return 'retry';
  }

  return null;
}
export type FileReference = {
  id: string;
  name: string;
  kind: 'file' | 'image' | 'audio' | 'video' | 'voice';
  size?: number;
};
export type Part<T = never> =
  | { type: 'text'; text: string }
  | { type: 'attachment'; file: FileReference }
  | { type: 'link' | 'article'; title: string; href: string }
  | { type: 'choices'; options: ReadonlyArray<{ id: string; label: string }> }
  | { type: 'custom'; value: T; fallback: string };
export type Message<T = never> = {
  id: string;
  author: Actor;
  visibility: 'staff' | 'shared';
  at: string;
  parts: ReadonlyArray<Part<T>>;
  channel?: string;
  replyTo?: string | null;
  requestId?: string;
  revision?: number;
  delivery?: Delivery;
};
export type Review = {
  id: string;
  body: string;
  authorId: string;
  conversationRevision: number;
};
export type PageAction = {
  cursor: string;
  pending?: boolean;
  load: (cursor: string) => void;
};
export function canReply(mode: Mode, parent: Pick<Message, 'visibility'>) {
  return mode === 'note' || parent.visibility === 'shared';
}
export function groupable(
  a: Message<unknown> | undefined,
  b: Message<unknown>,
) {
  return (
    !!a &&
    a.author.id === b.author.id &&
    a.author.role === b.author.role &&
    a.visibility === b.visibility &&
    a.channel === b.channel &&
    !b.replyTo &&
    Math.abs(Date.parse(b.at) - Date.parse(a.at)) < 300000
  );
}
// Call with a single authorized scope. Earlier items keep their server position.
export function mergePage<T extends { id: string; revision?: number }>(
  current: ReadonlyArray<T>,
  incoming: ReadonlyArray<T>,
) {
  return ordered(current, incoming, newer);
}
function newer<T extends { revision?: number }>(previous: T, incoming: T) {
  return (previous.revision ?? 0) > (incoming.revision ?? 0)
    ? previous
    : incoming;
}

function ordered<T extends { id: string }>(
  current: ReadonlyArray<T>,
  incoming: ReadonlyArray<T>,
  combine: (previous: T, incoming: T) => T,
) {
  const rows = new Map<string, T>();

  for (const page of [current, incoming]) {
    for (const item of page) {
      const previous = rows.get(item.id);
      rows.set(item.id, previous ? combine(previous, item) : item);
    }
  }

  return [...rows.values()];
}
// Receipt revisions advance independently of edits to the message body.
export function mergeMessages<T>(
  current: ReadonlyArray<Message<T>>,
  incoming: ReadonlyArray<Message<T>>,
) {
  return ordered(current, incoming, (previous, item) => {
    const message = newer(previous, item);

    if (previous.visibility !== item.visibility) {
      return message;
    }

    const delivery =
      previous.delivery && item.delivery
        ? newer(previous.delivery, item.delivery)
        : (previous.delivery ?? item.delivery);

    return delivery && delivery !== message.delivery
      ? { ...message, delivery }
      : message;
  });
}
export type Projection<T> = {
  scope: string;
  id: string;
  kind: 'stream' | 'optimistic';
  message: Message<T>;
  confirmedId?: string;
};
export function project<T>(
  scope: string,
  canonical: ReadonlyArray<Message<T>>,
  temporary: ReadonlyArray<Projection<T>>,
) {
  const ids = new Set(canonical.map((m) => m.id)),
    requests = new Set(canonical.map((m) => m.requestId).filter(Boolean));

  const pending = new Map<string, Projection<T>>();

  for (const p of temporary) {
    if (p.scope !== scope) {
      continue;
    }

    const previous = pending.get(p.id);

    if (
      !previous ||
      (p.message.revision ?? 0) >= (previous.message.revision ?? 0)
    ) {
      pending.set(p.id, p);
    }
  }

  const visible = new Map<string, Message<T>>();

  for (const p of pending.values()) {
    const m = p.message;

    if (
      (p.confirmedId && ids.has(p.confirmedId)) ||
      ids.has(m.id) ||
      (m.requestId && requests.has(m.requestId))
    ) {
      continue;
    }

    const key = m.requestId
      ? 'request/' + m.requestId
      : 'message/' + (p.confirmedId ?? m.id);

    const previous = visible.get(key);
    visible.set(key, previous ? newer(previous, m) : m);
  }

  return mergeMessages(canonical, [...visible.values()]);
}
export type RealtimeEvent = {
  id: string;
  sequence: number;
  scope: string;
  kind:
    | 'received'
    | 'confirmed'
    | 'delivery'
    | 'ticket'
    | 'assignment'
    | 'typing'
    | 'stopped'
    | 'presence'
    | 'generating'
    | 'generated'
    | 'call'
    | 'transcript';
};
export function subscribeScoped(
  scope: string,
  after: number,
  ...[subscribe, receive, refetch]: [
    subscribe: (receive: (event: RealtimeEvent) => void) => () => void,
    receive: (event: RealtimeEvent) => void,
    refetch: () => void,
  ]
) {
  let live = true,
    sequence = after;

  const stop = subscribe((e) => {
    if (!live || scope !== e.scope || e.sequence <= sequence) {
      return;
    }

    if (e.sequence !== sequence + 1) {
      live = false;
      refetch();
      return;
    }

    sequence = e.sequence;
    receive(e);
  });

  return () => {
    live = false;
    stop();
  };
}
export function template(
  text: string,
  fields: Readonly<Record<string, string>>,
) {
  const missing = new Set<string>();

  const body = text.replace(
    /\{\{([^{}]+)\}\}/g,
    (token: string, field: string) => {
      if (Object.hasOwn(fields, field)) {
        return fields[field]!;
      }

      missing.add(field);
      return token;
    },
  );

  return { body, missing: [...missing] };
}
export function safeLink(value: string) {
  if (/^\/(?![\\/])/.test(value) && !/[\s\\]/.test(value)) {
    return value;
  }

  try {
    const url = new URL(value);

    if (url.protocol === 'https:' && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return;
  }
}
