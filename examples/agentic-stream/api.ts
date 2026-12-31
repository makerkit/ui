import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';

import type {
  AgentDecision,
  AgentEvent,
  AgentUpdate,
} from '@kit/agentic/model';

export type Payload = { revision: number };

interface Receipt {
  id: string;
  decision: AgentDecision;
  revision: number;
  checklist: string | null;
}

function checklist(notes: string) {
  const lines = notes
    .split(/\r?\n/u)
    .map((line) =>
      line
        .trim()
        .replace(/^(?:[-*•]|\d+[.)])\s+/u, '')
        .replace(/\s+/gu, ' '),
    )
    .filter(Boolean);

  return [...new Set(lines)].map((line) =>
    /^\[[ xX]\] /u.test(line) ? '- ' + line : '- [ ] ' + line,
  );
}

function send(res: ServerResponse, result: unknown, code = 200) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(result));
}

function reject(res: ServerResponse, code: number, error: string) {
  send(res, { error }, code);
}

async function body(req: IncomingMessage) {
  if (req.headers['content-type'] !== 'application/json') {
    throw Error('Expected JSON');
  }

  const bytes: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > 24000) throw Error('Body too large');
    bytes.push(chunk);
  }

  const value: unknown = JSON.parse(Buffer.concat(bytes).toString('utf8'));

  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Expected object');

  return value as Record<string, unknown>;
}

// The event log and receipt belong to the run, never to a connection.
function createRun(owner: string, notes: string, lines: string[]) {
  const identity = {
    id: randomUUID(),
    scopeKey: 'local:' + randomUUID() + ':editor:1',
  };

  const requestId = randomUUID();
  const events: AgentEvent<Payload>[] = [];
  const readers = new Set<ServerResponse>();
  const base = { revision: 0 };
  let receipt: Receipt | undefined;
  let waiting = false;

  function append(update: AgentUpdate<Payload>) {
    const event = {
      ...update,
      sequence: events.length + 1,
      sessionId: identity.id,
      scopeKey: identity.scopeKey,
      turnId: 'prepare',
    };

    events.push(event);

    for (const reader of readers) {
      reader.write(JSON.stringify(event) + '\n');

      if (event.type === 'finish' || event.type === 'request') {
        readers.delete(reader);
        reader.end();
      }
    }
  }

  async function prepare() {
    append({ type: 'start', prompt: notes });
    const tool = { type: 'tool', id: 'normalize', data: base } as const;
    append({ ...tool, status: 'running', title: 'Finding duplicate lines' });
    await wait(500);

    append({
      ...tool,
      status: 'succeeded',
      title:
        lines.length === 1
          ? '1 distinct task'
          : String(lines.length) + ' distinct tasks',
    });

    for (const line of lines) {
      await wait(350);
      append({ type: 'delta', id: 'checklist', text: line + '\n' });
    }

    waiting = true;

    append({
      type: 'request',
      id: requestId,
      title: 'Save this checklist on the local server?',
      data: base,
    });
  }

  function subscribe(res: ServerResponse, after: number) {
    if (!Number.isSafeInteger(after) || after < 0 || after > events.length) {
      reject(res, 400, 'Invalid cursor');
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
    });

    for (const event of events.slice(after))
      res.write(JSON.stringify(event) + '\n');

    if (waiting || receipt) {
      res.end();
      return;
    }

    readers.add(res);
    res.once('close', () => readers.delete(res));
  }

  function decide(res: ServerResponse, input: Record<string, unknown>) {
    const { decision, id, revision } = input;

    if (
      id !== requestId ||
      revision !== base.revision ||
      (decision !== 'approved' && decision !== 'denied')
    ) {
      reject(res, 409, 'Request or revision mismatch');
      return;
    }

    if (receipt) {
      if (receipt.decision !== decision)
        reject(res, 409, 'Decision already recorded');
      else send(res, receipt);

      return;
    }

    if (!waiting) {
      reject(res, 409, 'Proposal not ready');
      return;
    }

    // One synchronous commit. A persistent service would lock and transact here.
    waiting = false;

    receipt = {
      id,
      decision,
      revision: decision === 'approved' ? revision + 1 : revision,
      checklist: decision === 'approved' ? lines.join('\n') + '\n' : null,
    };

    append({ type: 'decision', id, decision });
    append({ type: 'finish' });

    if (input.dropReply === true) {
      // Send the first bytes so a pooled connection cannot silently retry the request.
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.write('{"id":', () => res.destroy());
    } else send(res, receipt);
  }

  void prepare();

  return {
    owner,
    identity,
    subscribe,
    decide,
    expires: Date.now() + 15 * 60_000,
    read(res: ServerResponse, id: string) {
      if (id !== requestId) reject(res, 404, 'Unknown request');
      else send(res, receipt ?? null);
    },
  };
}

export function createApi() {
  const runs = new Map<string, ReturnType<typeof createRun>>();

  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    const host = '127.0.0.1:' + String(req.socket.localPort);
    const origin = 'http://' + host;

    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== origin)
    ) {
      reject(res, 403, 'Local requests only');
      return;
    }

    const url = new URL(req.url ?? '/', origin);
    const cookie = 'checklist_' + String(req.socket.localPort) + '=';

    const owner = req.headers.cookie
      ?.split('; ')
      .find((part) => part.startsWith(cookie))
      ?.slice(cookie.length);

    const input = req.method === 'POST' ? await body(req) : {};

    for (const [id, run] of runs) {
      if (run.expires <= Date.now()) runs.delete(id);
    }

    if (req.method === 'POST' && url.pathname === '/api/runs') {
      const notes = input.notes;
      const lines = typeof notes === 'string' ? checklist(notes) : [];

      if (
        typeof notes !== 'string' ||
        notes.length > 3000 ||
        !lines.length ||
        lines.length > 30
      ) {
        reject(
          res,
          400,
          'Use 1 to 30 distinct lines and at most 3,000 characters.',
        );

        return;
      }

      if (runs.size >= 128) {
        reject(res, 429, 'Local server full. Restart to clear saved runs.');
        return;
      }

      const known =
        owner && [...runs.values()].some((run) => run.owner === owner);

      const run = createRun(known ? owner : randomUUID(), notes, lines);
      runs.set(run.identity.id, run);

      res.setHeader(
        'Set-Cookie',
        cookie + run.owner + '; HttpOnly; Path=/api; SameSite=Strict',
      );

      send(res, run.identity, 201);
      return;
    }

    const match =
      /^\/api\/runs\/([\da-f-]+)(?:\/(events|decision|receipt))?$/u.exec(
        url.pathname,
      );

    const run = match?.[1] && runs.get(match[1]);

    if (!run || run.owner !== owner) {
      reject(res, 404, 'Run unavailable or expired.');
      return;
    }

    if (req.method === 'GET' && !match[2]) send(res, run.identity);
    else if (req.method === 'GET' && match[2] === 'events')
      run.subscribe(res, Number(url.searchParams.get('after')));
    else if (req.method === 'GET' && match[2] === 'receipt')
      run.read(res, url.searchParams.get('id') ?? '');
    else if (req.method === 'POST' && match[2] === 'decision')
      run.decide(res, input);
    else reject(res, 405, 'Unsupported method');
  };
}
