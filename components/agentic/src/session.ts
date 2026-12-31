/** Presentation data only. Validate and authorize every event at the transport boundary. */
export type AgentToolStatus =
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'denied'
  | 'cancelled';

export type AgentDecision = 'approved' | 'denied';
export type AgentRequestStatus = 'pending' | AgentDecision | 'cancelled';
export type AgentTurnStatus =
  | 'running'
  | 'waiting'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface AgentTextPart {
  readonly type: 'text';
  readonly id: string;
  readonly text: string;
}

export interface AgentToolPart<T> {
  readonly type: 'tool';
  readonly id: string;
  readonly title: string;
  readonly status: AgentToolStatus;
  readonly data: T;
}

export interface AgentRequestPart<T> {
  readonly type: 'request';
  readonly id: string;
  readonly title: string;
  readonly status: AgentRequestStatus;
  readonly data: T;
}

export type AgentPart<T> =
  | AgentTextPart
  | AgentToolPart<T>
  | AgentRequestPart<T>;

export interface AgentTurn<T> {
  readonly id: string;
  readonly prompt: string;
  readonly parts: ReadonlyArray<AgentPart<T>>;
  readonly status: AgentTurnStatus;
  readonly error?: string;
}

/** Each tool update replaces its complete projection. Part IDs are unique within a turn. */
export type AgentUpdate<T> =
  | { type: 'start'; prompt: string }
  | { type: 'delta'; id: string; text: string }
  | AgentToolPart<T>
  | Omit<AgentRequestPart<T>, 'status'>
  | { type: 'decision'; id: string; decision: AgentDecision }
  | { type: 'finish' }
  | { type: 'cancel' }
  | { type: 'failure'; error: string };

/** A session has one contiguous sequence across all turns, starting at one. */
export type AgentEvent<T> = AgentUpdate<T> & {
  readonly sessionId: string;
  readonly scopeKey: string;
  readonly turnId: string;
  readonly sequence: number;
};

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Check the wire shape. The optional payload guard verifies app-defined request and tool data. */
export function isAgentEvent(value: unknown): value is AgentEvent<unknown>;
export function isAgentEvent<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
): value is AgentEvent<T>;
export function isAgentEvent(
  value: unknown,
  isData?: (data: unknown) => boolean,
): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const event = value as Record<string, unknown>;

  if (
    !nonempty(event.sessionId) ||
    !nonempty(event.scopeKey) ||
    !nonempty(event.turnId) ||
    typeof event.sequence !== 'number' ||
    !Number.isSafeInteger(event.sequence) ||
    event.sequence < 1
  ) {
    return false;
  }

  switch (event.type) {
    case 'start':
      return typeof event.prompt === 'string';
    case 'delta':
      return nonempty(event.id) && typeof event.text === 'string';
    case 'tool':
    case 'request': {
      const validStatus =
        event.type === 'request' ||
        event.status === 'running' ||
        event.status === 'succeeded' ||
        event.status === 'failed' ||
        event.status === 'denied' ||
        event.status === 'cancelled';

      return (
        validStatus &&
        nonempty(event.id) &&
        nonempty(event.title) &&
        Object.hasOwn(event, 'data') &&
        (!isData || isData(event.data))
      );
    }
    case 'decision':
      return (
        nonempty(event.id) &&
        (event.decision === 'approved' || event.decision === 'denied')
      );
    case 'failure':
      return typeof event.error === 'string';
    case 'finish':
    case 'cancel':
      return true;
    default:
      return false;
  }
}

export interface AgentSessionIdentity {
  readonly id: string;
  /** Include the actor, tenant and access revision. Recreate the session if this changes. */
  readonly scopeKey: string;
}

export interface AgentSession<T> extends AgentSessionIdentity {
  readonly turns: ReadonlyArray<AgentTurn<T>>;
  /** Last contiguous event applied to this session. Resume a subscription after this cursor. */
  readonly cursor: number;
  /** First missing sequence. Replay after cursor when non-null. */
  readonly gap: number | null;
  readonly buffered: ReadonlyArray<AgentEvent<T>>;
  readonly highWatermark: number;
}

export function createSession<T>({
  id,
  scopeKey,
}: AgentSessionIdentity): AgentSession<T> {
  if (!nonempty(id) || !nonempty(scopeKey)) {
    throw new Error('Agent sessions require a nonempty ID and access scope.');
  }

  return {
    id,
    scopeKey,
    cursor: 0,
    turns: [],
    gap: null,
    buffered: [],
    highWatermark: 0,
  };
}

function active<T>(turn: AgentTurn<T>) {
  return turn.status === 'running' || turn.status === 'waiting';
}

function closePart<T>(part: AgentPart<T>): AgentPart<T> {
  if (
    (part.type === 'tool' && part.status === 'running') ||
    (part.type === 'request' && part.status === 'pending')
  ) {
    return { ...part, status: 'cancelled' };
  }

  return part;
}

function replace<T>(
  turn: AgentTurn<T>,
  index: number,
  part: AgentPart<T>,
): AgentTurn<T> {
  const parts = turn.parts.slice();
  parts[index < 0 ? parts.length : index] = part;

  return { ...turn, parts };
}

function updateTurn<T>(
  turn: AgentTurn<T>,
  update: AgentUpdate<T>,
): AgentTurn<T> {
  if (update.type === 'cancel' || update.type === 'failure') {
    const parts = turn.parts.map(closePart);

    if (update.type === 'failure') {
      return { ...turn, status: 'failed', parts, error: update.error };
    }

    return { ...turn, status: 'cancelled', parts };
  }

  if (update.type === 'finish') {
    const busy = turn.parts.some(
      (part) => part.type === 'tool' && part.status === 'running',
    );

    return turn.status === 'waiting' || busy
      ? turn
      : { ...turn, status: 'completed' };
  }

  if (update.type === 'start') {
    return turn;
  }

  const index = turn.parts.findIndex((part) => part.id === update.id);
  const prior = turn.parts[index];
  const { id } = update;

  switch (update.type) {
    case 'delta': {
      if (
        !update.text ||
        turn.status === 'waiting' ||
        (prior && prior.type !== 'text')
      ) {
        return turn;
      }

      return replace(turn, index, {
        type: 'text',
        id,
        text: (prior?.text ?? '') + update.text,
      });
    }
    case 'tool': {
      if (prior && (prior.type !== 'tool' || prior.status !== 'running')) {
        return turn;
      }

      // Allow already-running parallel work to settle while the user is deciding.
      if (!prior && turn.status === 'waiting') {
        return turn;
      }

      return replace(turn, index, {
        type: 'tool',
        id,
        title: update.title,
        status: update.status,
        data: update.data,
      });
    }
    case 'request': {
      if (prior) {
        return turn;
      }

      const next = replace(turn, index, {
        type: 'request',
        id,
        title: update.title,
        status: 'pending',
        data: update.data,
      });

      return { ...next, status: 'waiting' };
    }
    case 'decision': {
      if (
        prior?.type !== 'request' ||
        prior.status !== 'pending' ||
        (update.decision !== 'approved' && update.decision !== 'denied')
      ) {
        return turn;
      }

      const next = replace(turn, index, { ...prior, status: update.decision });

      const waiting = next.parts.some(
        (part) => part.type === 'request' && part.status === 'pending',
      );

      return { ...next, status: waiting ? 'waiting' : 'running' };
    }
  }
}

function applyEvent<T>(
  turns: ReadonlyArray<AgentTurn<T>>,
  event: AgentEvent<T>,
): ReadonlyArray<AgentTurn<T>> {
  const last = turns.at(-1);

  if (event.type === 'start') {
    // An empty text prompt is legitimate for an attachment-only or command-driven caller.
    if (
      (last && active(last)) ||
      turns.some((turn) => turn.id === event.turnId)
    ) {
      return turns;
    }

    return [
      ...turns,
      { id: event.turnId, prompt: event.prompt, status: 'running', parts: [] },
    ];
  }

  if (!last || last.id !== event.turnId || !active(last)) {
    return turns;
  }

  const next = updateTurn(last, event);

  if (last === next) {
    return turns;
  }

  const result = turns.slice();
  result[result.length - 1] = next;

  return result;
}

// Bound retained provider payloads. A dropped tail remains visible via highWatermark
// so replay is requested until the entire observed prefix has been reconciled.
const maxBufferedEvents = 128;

/**
 * Apply a server-confirmed event, preserving the order of first appearance of parts.
 * Out-of-scope and replayed events are ignored. Late but newly sequenced events
 * consume their sequence without reviving closed turns or resolved requests.
 */
export function reduceSession<T>(
  session: AgentSession<T>,
  event: AgentEvent<NoInfer<T>>,
): AgentSession<T> {
  if (
    !isAgentEvent(event) ||
    event.sessionId !== session.id ||
    event.scopeKey !== session.scopeKey ||
    event.sequence <= session.cursor
  ) {
    return session;
  }

  const highWatermark = Math.max(session.highWatermark, event.sequence);

  if (event.sequence > session.cursor + 1) {
    if (session.buffered.some((item) => item.sequence === event.sequence)) {
      return session;
    }

    const buffered = [...session.buffered, event]
      .sort((a, b) => a.sequence - b.sequence)
      .slice(0, maxBufferedEvents);

    return { ...session, buffered, highWatermark, gap: session.cursor + 1 };
  }

  let turns = applyEvent(session.turns, event);
  let cursor = event.sequence;
  let consumed = 0;

  for (const queued of session.buffered) {
    if (queued.sequence !== cursor + 1) {
      break;
    }

    turns = applyEvent(turns, queued);
    cursor = queued.sequence;
    consumed++;
  }

  const buffered = consumed
    ? session.buffered.slice(consumed)
    : session.buffered;

  return {
    ...session,
    turns,
    cursor,
    highWatermark,
    buffered,
    gap: cursor < highWatermark ? cursor + 1 : null,
  };
}

/** Local simulations only. For a connected session, dispatch the server's sequenced events. */
export function emitSession<T>(
  session: AgentSession<T>,
  turnId: string,
  update: AgentUpdate<NoInfer<T>>,
): AgentSession<T> {
  if (session.gap !== null) {
    return session;
  }

  return reduceSession(session, {
    ...update,
    turnId,
    sessionId: session.id,
    scopeKey: session.scopeKey,
    sequence: session.cursor + 1,
  });
}
