import { createTestDataExports } from '@makerkit/data-exports/testing';
import { createTestEntitlements } from '@makerkit/entitlements/testing';
import { windows, isLimitsError } from '@makerkit/limits';
import { createTestLimits } from '@makerkit/limits/testing';
import { toJsonSafe } from '@makerkit/usage-metering';
import { createTestUsageMeter } from '@makerkit/usage-metering/testing';

import { coordinate } from '../../components/metrics/src/model.ts';

const meter = 'api';

const range = {
  meter,
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-15T00:00:00Z',
};

const event = {
  meter,
  key: 'batch',
  quantity: 250n,
  occurredAt: '2026-01-13T12:00:00Z',
};

const sessions = new Map<
  string,
  { override: boolean; files: Map<string, string[][]> }
>();

async function database() {
  const usage = await createTestUsageMeter();

  const { entitlements, clock } = createTestEntitlements({
    plans: [
      {
        id: 'pro',
        revision: '1',
        allowances: { api: 10000, ai: 1000 },
        features: ['seats'],
      },
    ],
  });

  clock.set('2026-01-14T12:00:00Z');

  const limits = await createTestLimits({
    clock,
    meters: {
      api: { window: windows.calendarMonth('UTC') },
      ai: { window: windows.calendarMonth('UTC') },
    },
    allowances: async ({ tenantId }) =>
      entitlements
        .forTenant(tenantId)
        .listFeatures({
          subscription: {
            tenantId,
            planId: 'pro',
            revision: '1',
            status: 'active',
          },
          overrides: sessions.get(tenantId)?.override
            ? [{ tenantId, effect: 'grant', feature: 'api', cap: 15000 }]
            : [],
        })
        .map((f) => ({
          source: f.reason,
          limits: { [f.feature]: f.status === 'allowed' ? f.cap : 0 },
        })),
  });

  const exports = await createTestDataExports({
    authorize: async (i) => sessions.has(i.tenantId) && i.actor === 'viewer',
    readPage: async ({ tenantId, snapshot, after, limit }) => {
      const data = sessions.get(tenantId)?.files.get(snapshot);
      if (!data) throw Error('Snapshot expired');
      const i = Number(after ?? 0);

      return {
        rows: data.slice(i, i + limit),
        next: i + limit < data.length ? String(i + limit) : null,
      };
    },
  });

  return { usage, limits, exports };
}

let pool: ReturnType<typeof database> | undefined;
let timeout: NodeJS.Timeout | undefined;
let tail = Promise.resolve();

async function close() {
  const db = await pool;
  pool = undefined;
  sessions.clear();

  if (db)
    await Promise.all([
      db.usage.close(),
      db.limits.close(),
      db.exports.close(),
    ]);
}

async function handle({
  op,
  token,
  id,
  columns,
}: {
  op: string;
  token: string;
  id: string;
  columns: string[];
}) {
  if (op === 'open') {
    if (sessions.size >= 32) await close();
    token = crypto.randomUUID();
    sessions.set(token, { override: false, files: new Map() });
  }

  const session = sessions.get(token);
  if (!session) return new Response(null, { status: 403 });
  const db = await (pool ??= database());
  const usage = db.usage.meter.forTenant(token);
  const client = db.limits.limits.forTenant(token);
  const api = client.meter('api');
  const ai = client.meter('ai');
  const files = db.exports.service.forTenant(token);
  const access = { id, actorId: 'viewer' };
  let status = 'Ready';

  if (op === 'open') {
    await usage.record({
      meter,
      key: 'prior',
      occurredAt: '2025-12-24T12:00:00Z',
      quantity: 6700n,
    });

    for (const [i, quantity] of [
      380, 556, 280, 610, 700, 590, 450, 620, 720, 830, 790, 621, 505, 598,
    ].entries())
      await usage.record({
        meter,
        key: 'seed-' + String(i),
        quantity: BigInt(quantity),
        occurredAt: '2026-01-' + String(i + 1).padStart(2, '0') + 'T12:00:00Z',
      });

    await api.reserve({ key: 'initial', quantity: 9000, holdMs: 60000 });
    await api.settle({ key: 'initial', quantity: 8250 });
    await ai.record({ key: 'credits', quantity: 1000 });
  }

  if (op === 'record' || op === 'duplicate') {
    const result = await usage.record(event);

    if (result.status === 'recorded')
      await api.record({ key: event.key, quantity: 250 });

    status = result.status;
  }

  if (op === 'correct')
    status =
      (
        await usage.record({
          meter,
          key: 'adjust',
          adjustmentOf: event.key,
          quantity: -50n,
        })
      ).status + ' · correction';

  if (op === 'override') {
    session.override = !session.override;
    status = session.override ? 'Plan override' : 'Plan restored';
  }

  if (op === 'refuse') {
    try {
      await api.reserve({ key: 'burst', quantity: 16000, holdMs: 60000 });
    } catch (e) {
      if (!isLimitsError(e, 'LIMIT_REACHED')) throw e;
      status = 'LIMIT_REACHED';
    }
  }

  if (op === 'advance' || op === 'download') {
    if (!session.files.has(id)) return new Response(null, { status: 404 });

    if (op === 'download')
      return new Response(await files.downloadStream(access), {
        headers: { 'Content-Type': 'text/csv', 'Cache-Control': 'no-store' },
      });

    const result = await files.advance({ id, limit: 5 });

    return Response.json({
      id,
      status:
        result.status === 'done' || result.status === 'idle'
          ? 'ready'
          : 'processing',
      rows: (await files.status(access)).rows,
    });
  }

  const daily = await usage.totals({ ...range, groupBy: 'day' });

  if (op === 'export') {
    if (
      !Array.isArray(columns) ||
      !columns.length ||
      columns.length > 3 ||
      !columns.every((c) => ['day', 'quantity', 'events'].includes(c)) ||
      session.files.size >= 10
    )
      return new Response(null, { status: 400 });

    if (!session.files.has(id))
      session.files.set(
        id,
        daily.map((r) => columns.map((c) => String(r[c as keyof typeof r]))),
      );

    await files.request({
      ...access,
      snapshot: id,
      columns,
      expiresAt: new Date(Date.now() + 600000),
    });

    return Response.json({ id, status: 'queued', total: daily.length });
  }

  return Response.json(
    {
      token,
      status,
      total: toJsonSafe(await usage.total(range)),
      previous: toJsonSafe(
        await usage.total({
          meter,
          from: '2025-12-18T00:00:00Z',
          to: range.from,
        }),
      ),
      daily: daily.map((r) => ({
        ...toJsonSafe(r),
        y: coordinate(r.quantity),
      })),
      api: await api.availability(),
      ai: await ai.availability(),
      seats: await client.allowance('seats'),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
export async function demo(request: Request) {
  const body = await request.json();

  const task = tail.then(async () => {
    clearTimeout(timeout);

    try {
      return await handle(body);
    } finally {
      timeout = setTimeout(() => {
        tail = tail.then(close);
      }, 300000);

      timeout.unref();
    }
  });

  tail = task.then(
    () => {},
    () => {},
  );

  return task;
}
