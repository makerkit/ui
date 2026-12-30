// Synthetic data for a disposable preview route. Each browser creates an
// isolated example. No application credentials or tenant data are used.
export interface Assignment {
  owner: string | null;
  revision: number;
}
type Command = { requestId: string; owner: string | null; revision: number };

interface Case {
  row: Assignment;
  last?: Command;
}

const cases = new Map<string, Case>();
const eligible = new Set(['p1', 'p2']);

function response(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function isCommand(body: unknown): body is Command {
  return (
    typeof body === 'object' &&
    body !== null &&
    'requestId' in body &&
    typeof body.requestId === 'string' &&
    body.requestId.length === 36 &&
    'owner' in body &&
    (body.owner === null || typeof body.owner === 'string') &&
    'revision' in body &&
    Number.isSafeInteger(body.revision)
  );
}
export async function handleAssignment(request: Request) {
  const key = new URL(request.url).searchParams.get('case');

  if (!key || !/^[a-f0-9-]{36}$/.test(key))
    return response({ error: 'Invalid example' }, 400);

  if (request.method === 'GET') {
    if (!cases.has(key)) {
      if (cases.size >= 100) cases.delete(cases.keys().next().value!);
      cases.set(key, { row: { owner: 'p1', revision: 1 } });
    }

    return response(cases.get(key)!.row);
  }

  const body: unknown = await request.json().catch(() => null);
  if (!isCommand(body)) return response({ error: 'Invalid assignment' }, 400);
  // No awaits between the policy, revision check and replacement in this
  // single-process fixture. A real service must use a database transaction.
  const entry = cases.get(key);
  if (!entry) return response({ error: 'Example expired' }, 404);

  if (body.owner !== null && !eligible.has(body.owner))
    return response({ error: 'Outside the project' }, 403);

  if (entry.last?.requestId === body.requestId) {
    if (
      entry.last.owner !== body.owner ||
      entry.last.revision !== body.revision
    )
      return response({ error: 'Request already used' }, 409);

    return response(entry.row);
  }

  if (entry.row.revision !== body.revision) return response(entry.row, 409);
  const row = { owner: body.owner, revision: entry.row.revision + 1 };
  cases.set(key, { row, last: body });
  return response(row);
}
