import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

import { createTestBooking } from '@makerkit/booking-postgres/testing';
import { createTestChangeHistory } from '@makerkit/change-history/testing';
import { createTestDataExports } from '@makerkit/data-exports/testing';
import { createTestEntitlements } from '@makerkit/entitlements/testing';
import { windows } from '@makerkit/limits';
import { createTestLimits } from '@makerkit/limits/testing';
import { createTestNotifications } from '@makerkit/notifications/testing';
import { toJsonSafe, createUsageMeter } from '@makerkit/usage-metering';
import { createTestUsageMeter } from '@makerkit/usage-metering/testing';

import { coordinate, ratio } from '../../components/metrics/src/model.ts';
const tenantId = 'studio';
const actorId = 'manager';
const clock = { now: () => new Date('2026-01-14T12:00:00Z') };

async function history() {
  const db = await createTestUsageMeter();

  try {
    const usage = createUsageMeter({
      store: db.store,
      clock: db.clock,
    }).forTenant(tenantId);

    const meter = 'api';

    const range = {
      meter,
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-15T00:00:00Z',
    };

    await usage.record({
      meter,
      key: 'prior',
      occurredAt: '2025-12-24T12:00:00Z',
      quantity: 6700n,
    });

    const previous = await usage.total({
      meter,
      from: '2025-12-18T00:00:00Z',
      to: range.from,
    });

    assert.equal(previous.quantity, 6700n);

    const counts = [
      380, 556, 280, 610, 700, 590, 450, 620, 720, 830, 790, 621, 505, 598,
    ];

    for (const [i, n] of counts.entries())
      await usage.record({
        meter,
        key: 'seed-' + String(i),
        quantity: BigInt(n),
        occurredAt: '2026-01-' + String(i + 1).padStart(2, '0') + 'T12:00:00Z',
      });

    const event = {
      meter,
      key: 'batch',
      quantity: 250n,
      occurredAt: '2026-01-13T12:00:00Z',
    };

    async function snapshot() {
      const total = await usage.total(range);
      const daily = await usage.totals({ ...range, groupBy: 'day' });
      assert.equal(daily.length, 14);

      assert.equal(
        daily.reduce((n, d) => n + d.quantity, 0n),
        total.quantity,
      );

      return {
        total: toJsonSafe(total),
        daily: daily.map((r) => ({
          ...toJsonSafe(r),
          y: coordinate(r.quantity),
        })),
      };
    }

    const initial = await snapshot();
    const record = await usage.record(event);
    assert.equal(record.status, 'recorded');
    const added = await snapshot();
    const replay = await usage.record(event);
    assert.equal(replay.status, 'duplicate');
    assert.deepEqual(await snapshot(), added);

    const correction = await usage.record({
      meter,
      key: 'correct',
      adjustmentOf: event.key,
      quantity: -50n,
    });

    assert.equal(correction.status, 'recorded');
    const corrected = await snapshot();
    assert.equal(corrected.daily[12]!.y, 705);

    assert.equal(
      BigInt(corrected.total.quantity),
      BigInt(initial.total.quantity) + 200n,
    );

    assert.equal(coordinate(9007199254740993n), null);
    assert.equal((await db.meter.forTenant('other').total(range)).quantity, 0n);

    return {
      previous: toJsonSafe(previous),
      initial,
      added,
      corrected,
      record,
      replay,
      correction,
    };
  } finally {
    await db.close();
  }
}

async function policy() {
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

  const subscription = {
    tenantId,
    planId: 'pro',
    revision: '1',
    status: 'active',
  } as const;

  let cap = 10000;

  const features = () =>
    entitlements.forTenant(tenantId).listFeatures({
      subscription,
      overrides:
        cap === 10000
          ? []
          : [{ feature: 'api', tenantId, effect: 'grant', cap }],
    });

  const db = await createTestLimits({
    clock,
    allowances: async ({ tenantId: id }) =>
      id === tenantId
        ? features().map((f) => ({
            source: f.reason,
            limits: { [f.feature]: f.status === 'allowed' ? f.cap : 0 },
          }))
        : [],
    meters: {
      api: { window: windows.calendarMonth('UTC') },
      ai: { window: windows.calendarMonth('UTC') },
    },
  });

  try {
    const client = db.limits.forTenant(tenantId);
    assert.equal((await client.allowance('api')).cap, 10000);
    const api = client.meter('api');
    const ai = client.meter('ai');

    assert.equal(
      (await api.reserve({ key: 'calls', quantity: 9000, holdMs: 60000 }))
        .status,
      'held',
    );

    assert.equal(
      (await api.settle({ key: 'calls', quantity: 8250 })).status,
      'settled',
    );

    await ai.record({ key: 'credits', quantity: 1000 });
    const base = await api.availability();
    const credits = await ai.availability();
    const seats = await client.allowance('seats');
    assert.equal(seats.cap, null);
    assert.equal(base.left, 1750);

    await assert.rejects(
      api.reserve({ key: 'burst', quantity: 2000, holdMs: 60000 }),
      { code: 'LIMIT_REACHED' },
    );

    assert.deepEqual(base, await api.availability());
    cap = 15000;
    const override = await api.availability();
    assert.equal(override.source, 'override_grant');
    assert.equal(override.left, 6750);
    return { base, credits, seats, override, refusal: 'LIMIT_REACHED' };
  } finally {
    await db.close();
  }
}

async function exportReport(
  rows: readonly { day: string; quantity: string }[],
) {
  const frozen = rows.map((r) => [r.day, r.quantity]);
  const access = { id: 'api-report', actorId };
  let allowed = true;

  const db = await createTestDataExports({
    clock,
    authorize: async (i) =>
      allowed && i.tenantId === tenantId && i.actor === actorId,
    readPage: async ({ tenantId: id, snapshot, after, limit }) => {
      assert.equal(id, tenantId);
      assert.equal(snapshot, 'january-v1');
      const offset = Number(after ?? 0);

      return {
        rows: frozen.slice(offset, offset + limit),
        next: offset + limit < frozen.length ? String(offset + limit) : null,
      };
    },
  });

  try {
    const client = db.service.forTenant(tenantId);

    const job = {
      ...access,
      columns: ['UTC day', 'Requests'],
      snapshot: 'january-v1',
      expiresAt: new Date(+clock.now() + 60000),
    };

    assert.equal((await client.request(job)).status, 'created');
    assert.equal((await client.request(job)).status, 'duplicate');

    for (let n = 0; n < 5; n++)
      assert.equal(
        (await client.advance({ id: access.id, limit: 3 })).status,
        n === 4 ? 'done' : 'more',
      );

    const csv = await new Response(await client.downloadStream(access)).text();

    assert.equal(
      csv,
      [job.columns, ...frozen]
        .map((r) => '"' + r.join('","') + '"\r\n')
        .join(''),
    );

    allowed = false;
    await assert.rejects(client.download(access));
  } finally {
    await db.close();
  }

  const inbox = await createTestNotifications({ clock });

  try {
    const notify = () =>
      inbox.notifications.forTenant(tenantId).publish({
        recipientId: actorId,
        key: 'ready/' + access.id,
        topic: 'reports',
        title: 'Usage export ready',
        body: 'Open Reports to download.',
        defaults: { inbox: true, email: false },
      });

    assert.equal((await notify()).id, (await notify()).id);
  } finally {
    await inbox.close();
  }
}

async function studio() {
  const db = await createTestBooking({ clock });

  try {
    const studio = db.forTenant(tenantId);

    const room = await studio.resources.create({
      kind: 'room',
      name: 'Studio A',
    });

    await studio.schedules.create({
      resourceId: room.id,
      name: 'Monday',
      isDefault: true,
      timeZone: 'UTC',
      rules: [{ weekday: 1, start: '09:00', end: '17:00' }],
    });

    const type = await studio.bookingTypes.create({
      name: 'Portrait',
      durationMinutes: 60,
      assignments: [{ resourceId: room.id }],
    });

    const { slots } = await studio.availability.list({
      bookingTypeId: type.id,
      range: { from: '2026-01-19T00:00:00Z', to: '2026-01-20T00:00:00Z' },
    });

    const booked = await studio.bookings.create({
      bookingTypeId: type.id,
      startsAt: slots[0]!.startsAt,
    });

    assert.equal(booked.status, 'confirmed');

    assert.equal(
      ratio(
        Date.parse(booked.endsAt) - Date.parse(booked.startsAt),
        8 * 3600000,
      ),
      0.125,
    );
  } finally {
    await db.close();
  }
}

async function transitions() {
  const db = await createTestChangeHistory({
    kinds: { deal: { fields: ['stage'], text: [] } },
  });

  try {
    const tenant = db.history.forTenant(tenantId),
      actor = { type: 'user', id: actorId },
      target = { kind: 'deal', id: 'renewal' } as const;

    for (const [version, stage] of ['Lead', 'Qualified', 'Won'].entries()) {
      const result = await db.executor.transaction((tx) =>
        tenant.inTransaction(tx).record(
          {
            actor,
            target: { ...target, expectedVersion: version },
            operation: 'transition',
            key: 'entry' + String(version),
            request: { stage },
            changes: { stage },
          },
          async () => ({ id: target.id }),
        ),
      );

      assert.equal(result.status, 'recorded');
    }

    const page = await tenant.history({ actor, target });

    assert.deepEqual(page?.items.map((r) => r.values.stage).reverse(), [
      'Lead',
      'Qualified',
      'Won',
    ]);
  } finally {
    await db.close();
  }
}

const usage = await history();
const plan = await policy();
await exportReport(usage.corrected.daily);
await studio();
await transitions();
const file = 'examples/metrics/snapshots.ts';

const source =
  '// Generated by tools/metrics-stack.mjs --refresh\nexport const snapshots = ' +
  JSON.stringify({ usage, plan }) +
  ' as const;\n';

if (process.argv.includes('--refresh')) writeFileSync(file, source);
else
  assert.deepEqual((await import('./snapshots.ts')).snapshots, { usage, plan });

console.log(
  'Verified UTC daily history, replay, correction, plan override, reservation, refusal, CSV, revocation, notification, studio booking and stage history.',
);
