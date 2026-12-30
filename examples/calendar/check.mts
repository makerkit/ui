import assert from 'node:assert/strict';

import {
  createBooking,
  isBookingError,
  type AnyBookingClient,
} from '@makerkit/booking';
import { createTestBooking } from '@makerkit/booking-postgres/testing';
import { memoryAdapter } from '@makerkit/booking/memory';
import { fakeClock } from '@makerkit/stack-kit/testing';

import type { Command, MutationResult } from '@kit/calendar/booking';

import { demo, demoBusy, epoch, setup, today } from './server.mts';

function success(result: MutationResult) {
  assert.ok(result.ok, result.ok ? '' : result.message);
  return result.booking;
}

async function verify(
  client: AnyBookingClient,
  clock: ReturnType<typeof fakeClock>,
) {
  let unavailable = false;

  const api = await setup(client, clock, async (ids) =>
    unavailable ? (undefined as never) : demoBusy(ids),
  );

  const guest = api.adapter(),
    staff = api.adapter(true);

  assert.equal((await client.resources.list()).items.length, 14);
  assert.equal((await client.schedules.list()).items.length, 14);
  const id = api.schedule.id;
  await client.schedules.update({ id, name: 'Revised' });

  await client.schedules.setOverrides({
    id,
    overrides: [{ date: today, intervals: [] }],
  });

  const query = (service: string, seats = 1) => ({
    service,
    timeZone: 'UTC',
    from: today,
    to: today,
    seats,
  });

  const list = (service: string, seats = 1) =>
    guest.list(query(service, seats), new AbortController().signal);

  assert.equal((await list('settings')).slots.length, 0);
  await client.schedules.removeOverrides({ id, dates: [today] });
  assert.equal((await client.schedules.get({ id })).overrides.length, 1);
  const times = (await list('settings')).slots;
  const first = times[0]!;
  const hostBusy = today + 'T11:00:00.000Z';

  assert.equal(
    times.some((s) => s.startsAt === hostBusy),
    false,
  );

  assert.equal((await list('class')).slots[0]?.remaining, 2);
  assert.equal((await list('class')).slots[1]?.remaining, 4);
  assert.equal((await list('class', 3)).slots[0]?.remaining, 4);

  const request = {
    key: 'first',
    action: 'create',
    name: 'Alex',
    email: 'alex@example.org',
    service: 'settings',
    seats: 1,
    slot: first,
    timeZone: 'UTC',
  } as const;

  unavailable = true;
  await assert.rejects(list('settings'), /calendar coverage/i);

  await assert.rejects(
    guest.write({ ...request, key: 'offline' }),
    /calendar coverage/i,
  );

  unavailable = false;

  const blocked = await guest.write({
    ...request,
    key: 'host-conflict',
    slot: { ...first, startsAt: hostBusy },
  });

  assert.ok(!blocked.ok && blocked.conflict);
  const booking = success(await guest.write(request));
  assert.equal(success(await guest.write(request)).id, booking.id);

  for (const malformed of [
    { action: 'cancel', key: 'noversion', id: booking.id },
    {
      ...request,
      key: 'smuggled',
      action: 'cancel',
      id: booking.id,
      version: booking.version,
    },
    { ...request, key: '   ' },
    { ...request, key: 'missing-seats', seats: undefined },
  ]) {
    await assert.rejects(
      guest.write(malformed as unknown as Command),
      /invalid booking command/i,
    );
  }

  assert.equal(
    (await client.bookings.get({ id: booking.id })).version,
    booking.version,
  );

  for (const changed of [
    { ...request, slot: times[1]! },
    { ...request, seats: 2 },
    { ...request, email: 'different@example.org' },
  ]) {
    assert.equal(await guest.reconcile(changed), 'unknown');
    await assert.rejects(guest.write(changed), /different request/i);
  }

  const reconciled = await api.adapter().reconcile(request);

  assert.ok(
    typeof reconciled !== 'string' &&
      reconciled.ok &&
      reconciled.booking.id === booking.id,
  );

  assert.equal(
    await guest.reconcile({ ...request, key: 'unresolved' }),
    'unknown',
  );

  assert.equal(
    await guest.reconcile({ ...request, action: 'hold' }),
    'unknown',
  );

  const conflict = await guest.write({ ...request, key: 'other' });
  assert.equal(conflict.ok, false);

  const preview = await guest.list(
    { ...query('settings'), bookingId: booking.id },
    new AbortController().signal,
  );

  assert.equal(preview.bookingVersion, booking.version);
  assert.equal(preview.slots[0]?.startsAt, first.startsAt);

  const move: Command = {
    action: 'reschedule',
    id: booking.id,
    slot: preview.slots[1]!,
    version: preview.bookingVersion!,
    key: 'move',
  };

  const moved = success(await guest.write(move));
  assert.equal(moved.startsAt, preview.slots[1]?.startsAt);

  const stale = await guest.write({
    ...move,
    key: 'stale',
    slot: preview.slots[2]!,
  });

  assert.ok(!stale.ok && stale.message.includes('changed'));
  assert.equal(stale.booking?.version, moved.version);

  const cancelled = success(
    await guest.write({
      action: 'cancel',
      id: moved.id,
      version: moved.version,
      key: 'cancel',
    }),
  );

  assert.equal(cancelled.history, undefined);

  const reviewed = await api.present(
    await client.bookings.get({ id: cancelled.id }),
    true,
  );

  assert.deepEqual(
    reviewed.history?.map((h) => h.type),
    ['created', 'rescheduled', 'cancelled'],
  );

  assert.ok(
    (await list('settings')).slots.some((s) => s.startsAt === moved.startsAt),
  );

  const hold = {
    ...request,
    service: 'class',
    action: 'hold',
    slot: (await list('class', 2)).slots[0]!,
    seats: 2,
    key: 'hold',
    answers: { gear: 'Compact' },
  } as const;

  await assert.rejects(
    guest.write({ ...hold, answers: { gear: 'Unknown' } }),
    /Invalid workshop answers/,
  );

  await assert.rejects(
    guest.write({
      ...hold,
      answers: { gear: 'Compact', calendarId: 'private' },
    }),
    /Invalid workshop answers/,
  );

  const held = success(await guest.write(hold));
  assert.equal(held.status, 'held');

  assert.equal(
    (await client.bookings.get({ id: held.id })).metadata.gear,
    'Compact',
  );

  await assert.rejects(
    guest.write({ ...hold, answers: { gear: 'Standard' } }),
    /different request/,
  );

  assert.equal(
    await guest.reconcile({ ...hold, answers: { gear: 'Standard' } }),
    'unknown',
  );

  const check = () =>
    client.availability.check({
      bookingTypeId: 'class',
      startsAt: hold.slot.startsAt,
      seats: 1,
    });

  assert.equal((await check()).available, false);

  assert.equal(
    (await guest.write({ ...hold, key: 'full', seats: 1 })).ok,
    false,
  );

  clock.advance(301000);
  assert.equal((await check()).available, true);
  assert.equal((await client.maintenance.expireHolds()).expired, 1);
  assert.equal((await client.bookings.get({ id: held.id })).status, 'expired');
  const next = success(await guest.write({ ...hold, key: 'next' }));

  const confirmed = success(
    await guest.write({
      action: 'confirm',
      id: next.id,
      key: 'confirm',
      version: next.version,
    }),
  );

  assert.equal(confirmed.status, 'confirmed');

  assert.equal(
    (await client.bookings.get({ id: confirmed.id })).metadata.gear,
    'Compact',
  );

  assert.equal(confirmed.seats, 2);

  for (const action of ['approve', 'reject'] as const) {
    const pending = success(
      await guest.write({
        ...request,
        service: 'clinic',
        slot: (await list('clinic')).slots[0]!,
        key: 'visit' + action,
      }),
    );

    assert.equal(pending.status, 'pending');
    assert.equal(pending.resources.length, 2);

    const decision = {
      action,
      id: pending.id,
      version: pending.version,
      key: action,
    };

    assert.equal((await guest.write(decision)).ok, false);

    if (action === 'approve') {
      // A transient receipt failure after commit must never become a rejected write.
      const history = client.bookings.history.bind(client.bookings);
      let once = true;

      client.bookings.history = async (query, options) => {
        if (once) {
          once = false;
          await client.bookings.get({ id: 'missing-history' });
        }

        return history(query, options);
      };

      try {
        await assert.rejects(
          staff.write(decision),
          (e) => isBookingError(e) && e.code === 'NOT_FOUND',
        );
      } finally {
        client.bookings.history = history;
      }

      const recovered = await staff.reconcile(decision);
      assert.ok(typeof recovered !== 'string' && recovered.ok);
      assert.equal(recovered.booking.status, 'confirmed');
    }

    assert.equal(
      success(await staff.write(decision)).status,
      action === 'approve' ? 'confirmed' : 'rejected',
    );
  }

  const a = success(
    await guest.write({ ...request, service: 'sales', key: 'rotate1' }),
  );

  const b = success(
    await guest.write({ ...request, service: 'sales', key: 'rotate2' }),
  );

  assert.notDeepEqual(a.resources, b.resources);

  const studio = success(
    await guest.write({ ...request, service: 'studio', key: 'crew1' }),
  );

  assert.equal(studio.resources.length, 3);

  const staffDay = await api.staffCalendar({
    resourceIds: ['r4', 'r6'],
    from: today + 'T00:00Z',
    to: '2027-01-12T00:00Z',
  });

  assert.deepEqual(
    staffDay.map((b) => b.id),
    [studio.id],
  );

  const filtered = await client.bookings.list({
    resourceIds: ['r4', 'r5', 'r6', 'r4'],
    limit: 1,
  });

  assert.ok(filtered.nextCursor);

  const nextPage = await client.bookings.list({
    resourceIds: ['r6', 'r5', 'r4'],
    cursor: filtered.nextCursor,
  });

  assert.equal(nextPage.items.length, 1);
  assert.notEqual(filtered.items[0]?.id, nextPage.items[0]?.id);

  await assert.rejects(
    client.bookings.list({ resourceIds: ['r4'], cursor: filtered.nextCursor }),
    (e) => isBookingError(e) && e.code === 'VALIDATION_FAILED',
  );

  await assert.rejects(
    client.bookings.list({ resourceIds: [] }),
    (e) => isBookingError(e) && e.code === 'VALIDATION_FAILED',
  );

  await assert.rejects(
    client.bookings.list({ resourceId: 'r4', resourceIds: ['r4'] }),
    (e) => isBookingError(e) && e.code === 'VALIDATION_FAILED',
  );

  assert.equal(
    (
      await api.staffCalendar({
        resourceIds: ['r4', 'r6'],
        from: '2027-01-12T00:00Z',
        to: '2027-01-13T00:00Z',
      })
    ).length,
    0,
  );

  assert.equal(
    (await guest.write({ ...request, service: 'crew', key: 'crew2' })).ok,
    false,
  );

  assert.equal(
    (await client.bookings.list({ bookingTypeId: 'crew' })).items.length,
    0,
  );

  assert.equal(
    (
      await client.availability.check({
        bookingTypeId: 'second',
        startsAt: first.startsAt,
      })
    ).available,
    true,
  );

  assert.equal(
    (
      await client.blocks.list({
        resourceId: 'r7',
        range: { from: today + 'T00:00:00Z', to: '2027-01-12T00:00:00Z' },
      })
    ).items.length,
    1,
  );

  const repeat = {
    bookingTypeId: 'series',
    startsAt: first.startsAt,
    recurrence: { frequency: 'weekly', timeZone: 'UTC', count: 3 },
  } as const;

  const blocker = await client.bookings.create({
    bookingTypeId: 'series',
    startsAt: '2027-01-18T09:00:00Z',
  });

  await assert.rejects(
    client.bookings.createRecurring({ ...repeat, idempotencyKey: 'rejected' }),
    (e) => isBookingError(e),
  );

  assert.equal(
    (await client.bookings.list({ bookingTypeId: 'series' })).items.length,
    1,
  );

  await client.bookings.cancel(
    { id: blocker.id },
    { expectedVersion: blocker.version },
  );

  const series = await client.bookings.createRecurring({
    ...repeat,
    idempotencyKey: 'series',
  });

  assert.equal(series.bookings.length, 3);

  assert.deepEqual(
    await client.bookings.reconcile({
      operation: 'createRecurring',
      idempotencyKey: 'series',
    }),
    {
      status: 'committed',
      bookingId: series.seriesId,
      seriesBookingIds: series.bookings.map((b) => b.id),
    },
  );

  assert.deepEqual(
    await client.bookings.reconcile({
      operation: 'createRecurring',
      idempotencyKey: 'rejected',
    }),
    { status: 'unknown' },
  );

  await assert.rejects(
    client.bookings.create({
      bookingTypeId: 'series',
      startsAt: today + 'T11:00:00Z',
    }),
    (e) => isBookingError(e) && e.details.reason === 'booking_limit_reached',
  );

  await client.bookings.cancel({ id: series.bookings[1]!.id });

  assert.equal(
    (await client.bookings.get({ id: series.bookings[0]!.id })).status,
    'confirmed',
  );

  const unused = await client.resources.create({
    kind: 'room',
    name: 'Old room',
  });

  await client.resources.archive({ id: unused.id });
  assert.ok((await client.resources.get({ id: unused.id })).archivedAt);
  const page = await client.bookings.list({ limit: 3 });
  assert.ok(page.nextCursor);

  assert.equal(
    (await client.bookings.list({ cursor: page.nextCursor, limit: 3 })).items
      .length,
    3,
  );

  const current = await client.schedules.get({ id });

  const service = {
    name: 'Production planning',
    description: 'Planning call',
    durationMinutes: 30,
    slotIntervalMinutes: 30,
    minNoticeMinutes: 0,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 30,
    windowDays: 365,
    perDay: 1,
    perWeek: 0,
    assignmentStrategy: 'collective',
    requiresConfirmation: false,
  } as const;

  const base = await api.readSettings();

  const simulated = await api.previewSettings(
    current,
    { ...service, minNoticeMinutes: 60 * 48 },
    today,
  );

  assert.equal(simulated.slots.length, 0);
  const draft = await api.previewSettings(current, service, today);
  assert.deepEqual(await api.readSettings(), base);

  const changed = await api.settings(
    current,
    service,
    current.version,
    base.serviceVersion,
  );

  const isStale = (e: unknown) =>
    isBookingError(e) && e.code === 'VERSION_CONFLICT';

  await assert.rejects(
    api.settings(current, service, current.version, changed.serviceVersion),
    isStale,
  );

  await assert.rejects(
    api.settings(
      { ...current, overrides: [] },
      service,
      changed.schedule.version,
      base.serviceVersion,
    ),
    isStale,
  );

  const snapshot = await api.readSettings();
  assert.deepEqual(snapshot, changed);
  assert.deepEqual((await list('settings')).slots, draft.slots);
  assert.deepEqual(snapshot.service, service);
  const candidate = (await list('settings')).slots[0]!;

  const capped = success(
    await guest.write({ ...request, slot: candidate, key: 'cap' }),
  );

  assert.equal((await list('settings')).slots.length, 0);

  assert.equal(
    (await api.previewSettings(current, { ...service, perDay: 0 }, today)).slots
      .length > 0,
    true,
  );

  await api.settings(
    changed.schedule,
    { ...service, perDay: 0 },
    changed.schedule.version,
    changed.serviceVersion,
  );

  const open = (await list('settings')).slots;

  assert.equal(
    Date.parse(open[0]!.startsAt),
    Date.parse(capped.endsAt) + 30 * 60000,
  );
}

async function verifySeriesRecovery() {
  async function send(op: string, token?: string, data?: unknown) {
    const response = await demo(
      new Request('http://localhost/api/calendar-demo', {
        method: 'POST',
        body: JSON.stringify({ op, token, data }),
      }),
    );

    return response.json();
  }

  const { token } = await send('init');

  const intent = {
    start: today + 'T10:00:00Z',
    recurrence: { frequency: 'weekly', timeZone: 'UTC', count: 3 },
  };

  assert.ok((await send('series', token, intent)).error);
  const request = { ...intent, key: 'three' };
  const series = await send('series', token, request);
  assert.equal(series.length, 3);

  assert.ok(
    (
      await send('check-series', token, {
        ...request,
        recurrence: { ...intent.recurrence, count: 4 },
      })
    ).error,
  );

  const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

  assert.deepEqual(
    ids(await send('check-series', token, request)),
    ids(series),
  );
}

await verifySeriesRecovery();
const clock = fakeClock(epoch);

await verify(
  createBooking({ clock, adapter: memoryAdapter({ clock }) }).forTenant(
    'memory',
  ),
  clock,
);

console.log('Memory lifecycle passed');
clock.set(epoch);
const pg = await createTestBooking({ clock });

try {
  await verify(pg.forTenant('pglite'), clock);
  console.log('PGlite lifecycle passed');
} finally {
  await pg.close();
}
