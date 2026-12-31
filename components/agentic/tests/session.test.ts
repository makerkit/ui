import { expect, it } from 'vite-plus/test';

import {
  createSession,
  emitSession,
  isAgentEvent,
  reduceSession,
  type AgentEvent,
  type AgentSession,
  type AgentUpdate,
} from '../src/session';
import { consumeAgentStream } from '../src/transport';

type Data = { file: string; lines?: number };

const initial = createSession<Data>({
  id: 'revision-7',
  scopeKey: 'team:actor:access-3',
});

const start = { type: 'start', prompt: 'Review this change' } as const;
const text = { type: 'delta', id: 'paragraph', text: 'Hello' } as const;

const request = {
  type: 'request',
  id: 'access',
  title: 'Write changes?',
  data: { file: 'ui.ts' },
} as const;

const tool = {
  type: 'tool',
  id: 'lint',
  title: 'Check types',
  status: 'running',
  data: { file: 'ui.ts' },
} as const;

function event(
  sequence: number,
  update: AgentUpdate<Data>,
  turnId = 'turn-1',
): AgentEvent<Data> {
  return {
    sessionId: initial.id,
    scopeKey: initial.scopeKey,
    turnId,
    sequence,
    ...update,
  };
}

function simulate(...updates: Array<AgentUpdate<Data>>) {
  return updates.reduce(
    (session, update) => emitSession(session, 'turn-1', update),
    initial,
  );
}

it('keeps interleaved parts in first-seen order and snapshots immutable', () => {
  const first = simulate(start, text, tool);
  const stream = emitSession(first, 'turn-1', { ...text, text: ' 🟢' });

  const next = emitSession(stream, 'turn-1', {
    ...tool,
    status: 'succeeded',
    data: { file: 'app.ts', lines: 400 },
  });

  const last = emitSession(next, 'turn-1', { type: 'finish' });

  expect(first.turns[0]?.parts).toEqual([
    { type: 'text', id: text.id, text: text.text },
    tool,
  ]);

  expect(last.turns).toEqual([
    {
      id: 'turn-1',
      prompt: start.prompt,
      status: 'completed',
      parts: [
        { type: 'text', id: 'paragraph', text: 'Hello 🟢' },
        { ...tool, status: 'succeeded', data: { file: 'app.ts', lines: 400 } },
      ],
    },
  ]);

  expect(last.cursor).toBe(6);
  expect(initial.turns).toEqual([]);
});

it('requires decisions on the exact pending request and keeps concurrent operations isolated', () => {
  const pending = simulate(start, tool, request, { ...request, id: 'second' });
  const blocked = emitSession(pending, 'turn-1', { type: 'finish' });

  const wrong = emitSession(blocked, 'other', {
    type: 'decision',
    id: 'access',
    decision: 'approved',
  });

  const unknown = emitSession(wrong, 'turn-1', {
    type: 'decision',
    id: 'missing',
    decision: 'approved',
  });

  const ignored = emitSession(unknown, 'turn-1', text);

  const additional = emitSession(ignored, 'turn-1', {
    ...tool,
    id: 'new-task',
  });

  expect(additional.turns).toBe(pending.turns);
  expect(additional.turns[0]?.status).toBe('waiting');

  const settled = emitSession(additional, 'turn-1', {
    ...tool,
    status: 'failed',
  });

  const first = emitSession(settled, 'turn-1', {
    type: 'decision',
    id: 'access',
    decision: 'denied',
  });

  expect(first.turns[0]?.status).toBe('waiting');

  const duplicate = emitSession(first, 'turn-1', {
    type: 'decision',
    id: 'access',
    decision: 'approved',
  });

  expect(duplicate.turns).toBe(first.turns);

  const second = emitSession(duplicate, 'turn-1', {
    type: 'decision',
    id: 'second',
    decision: 'approved',
  });

  expect(second.turns[0]?.status).toBe('running');

  expect(second.turns[0]?.parts).toMatchObject([
    { status: 'failed' },
    { status: 'denied' },
    { status: 'approved' },
  ]);

  expect(
    emitSession(second, 'turn-1', { type: 'finish' }).turns[0]?.status,
  ).toBe('completed');
});

it('cancels pending work and drops late events without reviving a turn', () => {
  const cancelled = simulate(start, text, tool, request, { type: 'cancel' });
  expect(cancelled.turns[0]?.status).toBe('cancelled');

  expect(cancelled.turns[0]?.parts).toMatchObject([
    { text: 'Hello' },
    { status: 'cancelled' },
    { status: 'cancelled' },
  ]);

  const second = emitSession(cancelled, 'turn-2', start);
  const again = emitSession(second, 'turn-1', text);
  expect(again.turns).toBe(second.turns);
  expect(again.cursor).toBe(second.cursor + 1);

  const failed = emitSession(again, 'turn-2', {
    type: 'failure',
    error: 'Worker stopped',
  });

  expect(failed.turns[1]).toMatchObject({
    status: 'failed',
    error: 'Worker stopped',
  });

  expect(emitSession(failed, 'turn-2', start).turns).toBe(failed.turns);
  expect(emitSession(failed, 'turn-1', start).turns).toBe(failed.turns);
  expect(emitSession(failed, 'turn-2', text).turns).toBe(failed.turns);
});

it('rejects concurrent starts, type collisions, reopening terminal tools and premature completion', () => {
  const active = simulate(start, tool);
  const finish = emitSession(active, 'turn-1', { type: 'finish' });
  expect(finish.turns).toBe(active.turns);
  expect(emitSession(finish, 'turn-2', start).turns).toBe(active.turns);

  expect(emitSession(finish, 'turn-1', { ...text, id: 'lint' }).turns).toBe(
    active.turns,
  );

  expect(emitSession(finish, 'turn-1', { ...request, id: 'lint' }).turns).toBe(
    active.turns,
  );

  const denied = emitSession(finish, 'turn-1', { ...tool, status: 'denied' });

  expect(emitSession(denied, 'turn-1', tool).turns).toBe(denied.turns);

  expect(
    emitSession(denied, 'turn-1', { type: 'finish' }).turns[0]?.status,
  ).toBe('completed');
});

it('buffers gaps across turns and ignores cross-access updates and replays', () => {
  const pending = reduceSession(initial, event(4, start, 'turn-2'));
  expect(pending.gap).toBe(1);
  expect(reduceSession(pending, event(4, start, 'turn-2'))).toBe(pending);
  expect(emitSession(pending, 'turn-1', start)).toBe(pending);

  for (const invalid of [
    { scopeKey: 'team:other' },
    { sessionId: 'different' },
    { sequence: 0 },
    { sequence: NaN },
    { sequence: 1.5 },
  ]) {
    expect(reduceSession(pending, { ...event(1, start), ...invalid })).toBe(
      pending,
    );
  }

  const started = reduceSession(pending, event(1, start));
  const waiting = reduceSession(started, event(3, { type: 'finish' }));
  const complete = reduceSession(waiting, event(2, text));

  expect(waiting.gap).toBe(2);
  expect(complete.gap).toBeNull();
  expect(complete.buffered).toEqual([]);
  expect(complete.cursor).toBe(4);

  expect(complete.turns.map((turn) => turn.status)).toEqual([
    'completed',
    'running',
  ]);

  expect(reduceSession(complete, event(2, text))).toBe(complete);
});

it('bounds out-of-order retention without losing the missing cursor', () => {
  let feed = initial;

  for (let sequence = 200; sequence >= 2; sequence--) {
    feed = reduceSession(feed, event(sequence, text));
  }

  expect(feed.buffered.length).toBe(128);
  feed = reduceSession(feed, event(1, start));
  expect(feed.gap).toBe(130);
  expect(feed.highWatermark).toBe(200);

  for (let sequence = 130; sequence <= 200; sequence++) {
    feed = reduceSession(feed, event(sequence, text));
  }

  expect(feed.gap).toBeNull();
  expect(feed.turns[0]?.parts[0]).toMatchObject({ text: 'Hello'.repeat(199) });
});

it('pauses a stream at a client checkpoint and resumes from the confirmed cursor', async () => {
  const entries = [
    event(1, start),
    event(2, request),
    event(3, { type: 'decision', id: 'access', decision: 'approved' }),
    event(4, { type: 'finish' }),
  ];

  const released: Array<number> = [];
  let feed: AgentSession<Data> = initial;

  async function* source(after: number) {
    try {
      for (const item of entries.slice(after)) {
        yield item;
      }
    } finally {
      released.push(after);
    }
  }

  const dispatch = async (entry: AgentEvent<Data>) => {
    await Promise.resolve();
    feed = reduceSession(feed, entry);
  };

  const result = await consumeAgentStream({
    source: source(0),
    dispatch,
    pauseWhen: (item) => item.type === 'request',
  });

  expect(result).toBe('paused');
  expect(feed.cursor).toBe(2);
  expect(feed.turns[0]?.status).toBe('waiting');

  expect(
    await consumeAgentStream({ source: source(feed.cursor), dispatch }),
  ).toBe('closed');

  expect(feed.turns[0]?.status).toBe('completed');
  expect(released).toEqual([0, 2]);
});

it('aborts a stalled provider without forwarding delayed events', async () => {
  const controller = new AbortController();
  let closeCount = 0;
  const delivered: Array<AgentEvent<Data>> = [];
  let sendLate: ((value: IteratorResult<AgentEvent<Data>>) => void) | undefined;

  const source: AsyncIterable<AgentEvent<Data>> = {
    [Symbol.asyncIterator]() {
      return {
        next: () =>
          new Promise<IteratorResult<AgentEvent<Data>>>((resolve) => {
            sendLate = resolve;
          }),
        async return() {
          closeCount++;
          return { done: true, value: undefined };
        },
      };
    },
  };

  const result = consumeAgentStream({
    source,
    signal: controller.signal,
    dispatch: (item) => {
      delivered.push(item);
    },
  });

  controller.abort();
  expect(await result).toBe('aborted');
  sendLate?.({ done: false, value: event(1, start) });
  await Promise.resolve();
  expect(delivered).toEqual([]);
  expect(closeCount).toBe(1);
});

it('propagates dispatch failures and releases the provider', async () => {
  let closed = false;

  async function* source() {
    try {
      yield event(1, start);
    } finally {
      closed = true;
    }
  }

  await expect(
    consumeAgentStream({
      source: source(),
      dispatch: () => {
        throw new Error('Connection lost');
      },
    }),
  ).rejects.toThrow('Connection lost');

  expect(closed).toBe(true);
});

it('checks event envelopes and application payloads before buffering them', () => {
  const isFile = (value: unknown): value is Data =>
    !!value &&
    typeof value === 'object' &&
    'file' in value &&
    typeof value.file === 'string';

  const raw: unknown = event(1, tool);

  expect(isAgentEvent(raw, isFile)).toBe(true);

  expect(isAgentEvent({ ...event(2, request), data: null }, isFile)).toBe(
    false,
  );

  for (const bad of [
    null,
    [],
    {},
    event(0, start),
    event(1, text, ' '),
    event(3, { ...request, id: '' }),
    { ...event(2, tool), status: 'broken' },
    { ...event(2, tool), type: 'unknown' },
    { ...event(2, text), text: 27 },
    { ...event(1, start), type: 'decision', id: 'p', decision: 'skip' },
  ]) {
    expect(isAgentEvent(bad)).toBe(false);
  }

  const invalid = event(3, { ...tool, id: ' ' });
  expect(reduceSession(initial, invalid)).toBe(initial);
  expect(() => createSession({ scopeKey: '', id: 'x' })).toThrow();
});

it('never opens a pre-aborted source and cancels in-flight backpressure without reading ahead', async () => {
  const controller = new AbortController();
  let reads = 0;
  let dispatches = 0;
  let startDispatch: () => void = () => {};

  const started = new Promise<void>((resolve) => {
    startDispatch = resolve;
  });

  async function* source() {
    reads++;
    yield event(1, start);
    reads++;
    yield event(2, text);
  }

  const dispatch = () => {
    dispatches++;
    startDispatch();
    return new Promise<void>(() => {});
  };

  const result = consumeAgentStream({
    source: source(),
    dispatch,
    signal: controller.signal,
  });

  await started;
  controller.abort();
  expect(await result).toBe('aborted');

  expect(
    await consumeAgentStream({
      source: source(),
      dispatch,
      signal: controller.signal,
    }),
  ).toBe('aborted');

  expect(reads).toBe(1);
  expect(dispatches).toBe(1);
});

it('preserves a provider failure when closing its iterator also throws', async () => {
  const source: AsyncIterable<AgentEvent<Data>> = {
    [Symbol.asyncIterator]() {
      return {
        async next() {
          throw new Error('Provider disconnected');
        },
        async return() {
          throw new Error('Cleanup failed');
        },
      };
    },
  };

  await expect(
    consumeAgentStream({
      source,
      dispatch: () => {},
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow('Provider disconnected');
});
