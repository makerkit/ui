import {
  consumeAgentStream,
  isAgentEvent,
  reduceSession,
  type AgentSession,
  type AgentSessionIdentity,
} from '@kit/agentic/model';

import type { Payload } from './api';

export type Session = AgentSession<Payload>;

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function payload(value: unknown): value is Payload {
  return object(value) && Number.isSafeInteger(value.revision);
}

export async function read(path: string, data?: unknown): Promise<unknown> {
  const response = await fetch(
    '/api/runs' + path,
    data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        },
  );

  const result: unknown = await response.json();

  if (!response.ok) {
    throw Error(
      object(result) && typeof result.error === 'string'
        ? result.error
        : 'Request failed',
    );
  }

  return result;
}

export async function openRun(
  id: string | null,
  notes: string,
): Promise<AgentSessionIdentity> {
  const run = id
    ? await read('/' + encodeURIComponent(id))
    : await read('', { notes });

  if (
    !object(run) ||
    typeof run.id !== 'string' ||
    typeof run.scopeKey !== 'string' ||
    (id && run.id !== id)
  ) {
    throw Error('Invalid session');
  }

  return { id: run.id, scopeKey: run.scopeKey };
}

export async function receipt(run: string, id: string) {
  const value = await read('/' + run + '/receipt?id=' + encodeURIComponent(id));
  if (value === null) return null;

  if (
    !object(value) ||
    value.id !== id ||
    !Number.isSafeInteger(value.revision)
  ) {
    throw Error('Invalid receipt');
  }

  if (value.decision === 'approved' && typeof value.checklist === 'string')
    return value.checklist;

  if (value.decision === 'denied' && value.checklist === null) return '';
  throw Error('Invalid checklist');
}

// Network chunks do not align with either Unicode characters or event boundaries.
async function* events(session: Session, signal: AbortSignal) {
  const response = await fetch(
    '/api/runs/' + session.id + '/events?after=' + String(session.cursor),
    { signal },
  );

  if (!response.ok || !response.body) throw Error('Stream unavailable');

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';

  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += chunk.value;
      let end = buffer.indexOf('\n');

      while (end !== -1) {
        const event: unknown = JSON.parse(buffer.slice(0, end));

        if (
          !isAgentEvent(event, payload) ||
          event.sessionId !== session.id ||
          event.scopeKey !== session.scopeKey
        ) {
          throw Error('Invalid event');
        }

        yield event;
        buffer = buffer.slice(end + 1);
        end = buffer.indexOf('\n');
      }
    }

    if (buffer) throw Error('Incomplete event');
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function subscribe(
  initial: Session,
  signal: AbortSignal,
  update: (session: Session) => void,
) {
  let session = initial;

  await consumeAgentStream({
    source: events(initial, signal),
    signal,
    dispatch(event) {
      session = reduceSession(session, event);
      update(session);
    },
  });

  const turn = session.turns.at(-1);

  if (
    !signal.aborted &&
    (!turn || turn.status === 'running' || session.gap !== null)
  ) {
    throw Error('Connection interrupted');
  }

  return turn;
}
